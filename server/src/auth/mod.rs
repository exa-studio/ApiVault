//! Google login, JWT sessions, and the extractors that identify the caller.

mod google;
pub mod jwt;

use axum::extract::{FromRequestParts, OptionalFromRequestParts, State};
use axum::http::header::AUTHORIZATION;
use axum::http::request::Parts;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::AppState;
use crate::error::AppError;
use jwt::{INVALID_TOKEN, TokenPair, TokenType};

/// Django `DefaultUser.Type.ADMIN`: the only users allowed to moderate submissions.
const ADMIN_USER_TYPE: &str = "A";
const USERNAME_ATTEMPTS: usize = 5;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/auth/google/", post(google_login))
        .route("/api/auth/user/", get(current_user))
        .route("/api/auth/token/refresh/", post(refresh_access_token))
        .route("/api/auth/token/verify/", post(verify_token))
}

/// A caller with a valid access token for an active user.
///
/// As a plain argument it rejects anonymous requests with 401. As `Option<AuthUser>`
/// a missing `Authorization` header yields `None`, but a header with a bad token is
/// still a 401, as it was with DRF.
pub struct AuthUser {
    pub id: i64,
    pub is_admin: bool,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, AppError> {
        let Some(header) = parts.headers.get(AUTHORIZATION) else {
            return Err(AppError::Unauthorized(
                "Authentication credentials were not provided.",
            ));
        };
        authenticate(header.to_str().ok(), state).await
    }
}

impl OptionalFromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Option<Self>, AppError> {
        let Some(header) = parts.headers.get(AUTHORIZATION) else {
            return Ok(None);
        };
        authenticate(header.to_str().ok(), state).await.map(Some)
    }
}

async fn authenticate(authorization: Option<&str>, state: &AppState) -> Result<AuthUser, AppError> {
    let Some(token) = authorization.and_then(|value| value.strip_prefix("Bearer ")) else {
        return Err(AppError::Unauthorized(
            "Authorization header must be 'Bearer <token>'.",
        ));
    };

    let claims = jwt::decode_token(token, &state.config.jwt_keys)?;
    if claims.token_type != TokenType::Access {
        return Err(AppError::Unauthorized(INVALID_TOKEN));
    }

    let user: Option<(bool, String)> =
        sqlx::query_as("SELECT is_active, type FROM authentication_defaultuser WHERE id = $1")
            .bind(claims.user_id)
            .fetch_optional(&state.db)
            .await?;
    let Some((is_active, user_type)) = user else {
        return Err(AppError::Unauthorized("User not found."));
    };
    if !is_active {
        return Err(AppError::Unauthorized("User is inactive."));
    }

    Ok(AuthUser {
        id: claims.user_id,
        is_admin: user_type == ADMIN_USER_TYPE,
    })
}

/// An authenticated caller with the admin user type; anyone else gets 403.
pub struct AdminUser {
    pub id: i64,
}

impl FromRequestParts<AppState> for AdminUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, AppError> {
        let user =
            <AuthUser as FromRequestParts<AppState>>::from_request_parts(parts, state).await?;
        if !user.is_admin {
            return Err(AppError::Forbidden);
        }
        Ok(AdminUser { id: user.id })
    }
}

#[derive(Deserialize)]
struct GoogleLoginRequest {
    auth_token: String,
}

#[derive(Serialize)]
struct GoogleLoginResponse {
    username: String,
    email: String,
    picture: Option<String>,
    tokens: TokenPair,
}

/// Signs in with a Google ID token, creating the account on first login.
async fn google_login(
    State(state): State<AppState>,
    Json(request): Json<GoogleLoginRequest>,
) -> Result<Json<GoogleLoginResponse>, AppError> {
    let profile = google::verify_id_token(
        &state.http,
        &request.auth_token,
        &state.config.google_client_id,
    )
    .await?;

    // Django never made `email` unique; the oldest account wins, as `.first()` did.
    let existing_user: Option<(i64, String)> = sqlx::query_as(
        "SELECT id, username FROM authentication_defaultuser WHERE email = $1 ORDER BY id LIMIT 1",
    )
    .bind(&profile.email)
    .fetch_optional(&state.db)
    .await?;

    let (user_id, username) = match existing_user {
        Some(user) => user,
        None => create_google_user(&state, &profile).await?,
    };

    Ok(Json(GoogleLoginResponse {
        username,
        email: profile.email,
        picture: profile.picture,
        tokens: jwt::issue_token_pair(user_id, &state.config.jwt_keys)?,
    }))
}

/// Inserts the user with every column Django declared NOT NULL. The password is
/// Django's "unusable password" marker: these accounts only sign in through Google.
async fn create_google_user(
    state: &AppState,
    profile: &google::GoogleProfile,
) -> Result<(i64, String), AppError> {
    // Same rule as the Django backend: the name without spaces, lowercased, plus a
    // random suffix. Truncated so the suffix still fits in the 150-char column.
    let base_username: String = profile
        .name
        .replace(' ', "")
        .to_lowercase()
        .chars()
        .take(140)
        .collect();

    // A common name can collide with an existing username; retry with another suffix.
    for _ in 0..USERNAME_ATTEMPTS {
        let username = format!("{base_username}{}", rand::random_range(0..=1000));

        let created_user_id: Option<i64> = sqlx::query_scalar(
            "INSERT INTO authentication_defaultuser
                 (password, is_superuser, username, first_name, last_name, email,
                  is_staff, is_active, date_joined, type, is_verified, picture)
             VALUES ('!', false, $1, '', '', $2, false, true, now(), 'D', true, $3)
             ON CONFLICT (username) DO NOTHING
             RETURNING id",
        )
        .bind(&username)
        .bind(&profile.email)
        .bind(&profile.picture)
        .fetch_optional(&state.db)
        .await?;

        if let Some(user_id) = created_user_id {
            return Ok((user_id, username));
        }
    }

    Err(AppError::Internal("could not find a free username"))
}

#[derive(Serialize, sqlx::FromRow)]
struct CurrentUserResponse {
    username: String,
    email: String,
    picture: Option<String>,
}

async fn current_user(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<CurrentUserResponse>, AppError> {
    let current_user = sqlx::query_as(
        "SELECT username, email, picture FROM authentication_defaultuser WHERE id = $1",
    )
    .bind(user.id)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(current_user))
}

#[derive(Deserialize)]
struct RefreshRequest {
    refresh: String,
}

async fn refresh_access_token(
    State(state): State<AppState>,
    Json(request): Json<RefreshRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    let claims = jwt::decode_token(&request.refresh, &state.config.jwt_keys)?;
    if claims.token_type != TokenType::Refresh {
        return Err(AppError::Unauthorized(INVALID_TOKEN));
    }

    let access = jwt::issue_token(claims.user_id, TokenType::Access, &state.config.jwt_keys)?;
    Ok(Json(json!({ "access": access })))
}

#[derive(Deserialize)]
struct VerifyRequest {
    token: String,
}

/// Like simplejwt's verify view: any token type is accepted if signed and not expired.
async fn verify_token(
    State(state): State<AppState>,
    Json(request): Json<VerifyRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    jwt::decode_token(&request.token, &state.config.jwt_keys)?;
    Ok(Json(json!({})))
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use serde_json::json;
    use sqlx::PgPool;

    use super::jwt::{TokenType, issue_token};
    use crate::test_support::{TestApp, test_jwt_keys};

    #[sqlx::test]
    async fn current_user_requires_an_access_token(pool: PgPool) {
        let app = TestApp::new(pool);
        let user = app.create_user("ada", false).await;
        let refresh = issue_token(user.id, TokenType::Refresh, &test_jwt_keys()).unwrap();

        let (anonymous_status, _) = app.get("/api/auth/user/", None).await;
        let (refresh_status, _) = app.get("/api/auth/user/", Some(&refresh)).await;
        let (access_status, body) = app.get("/api/auth/user/", Some(&user.access_token)).await;

        assert_eq!(anonymous_status, StatusCode::UNAUTHORIZED);
        assert_eq!(refresh_status, StatusCode::UNAUTHORIZED);
        assert_eq!(access_status, StatusCode::OK);
        assert_eq!(
            body,
            json!({ "username": "ada", "email": "ada@example.com", "picture": null })
        );
    }

    #[sqlx::test]
    async fn inactive_users_are_rejected(pool: PgPool) {
        let app = TestApp::new(pool.clone());
        let user = app.create_user("ada", false).await;
        sqlx::query("UPDATE authentication_defaultuser SET is_active = false WHERE id = $1")
            .bind(user.id)
            .execute(&pool)
            .await
            .unwrap();

        let (status, _) = app.get("/api/auth/user/", Some(&user.access_token)).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[sqlx::test]
    async fn refresh_issues_a_working_access_token_only_from_a_refresh_token(pool: PgPool) {
        let app = TestApp::new(pool);
        let user = app.create_user("ada", false).await;
        let refresh = issue_token(user.id, TokenType::Refresh, &test_jwt_keys()).unwrap();

        let (status, body) = app
            .post(
                "/api/auth/token/refresh/",
                None,
                json!({ "refresh": refresh }),
            )
            .await;
        let new_access = body["access"].as_str().unwrap();
        let (user_status, _) = app.get("/api/auth/user/", Some(new_access)).await;
        let (access_as_refresh_status, _) = app
            .post(
                "/api/auth/token/refresh/",
                None,
                json!({ "refresh": user.access_token }),
            )
            .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(user_status, StatusCode::OK);
        assert_eq!(access_as_refresh_status, StatusCode::UNAUTHORIZED);
    }

    #[sqlx::test]
    async fn verify_accepts_valid_tokens_and_rejects_garbage(pool: PgPool) {
        let app = TestApp::new(pool);
        let user = app.create_user("ada", false).await;

        let (valid_status, valid_body) = app
            .post(
                "/api/auth/token/verify/",
                None,
                json!({ "token": user.access_token }),
            )
            .await;
        let (invalid_status, _) = app
            .post(
                "/api/auth/token/verify/",
                None,
                json!({ "token": "garbage" }),
            )
            .await;

        assert_eq!(valid_status, StatusCode::OK);
        assert_eq!(valid_body, json!({}));
        assert_eq!(invalid_status, StatusCode::UNAUTHORIZED);
    }
}
