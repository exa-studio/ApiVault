//! What users do with the catalog: liking APIs and sending feedback.

use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::routing::post;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};

use crate::AppState;
use crate::auth::AuthUser;
use crate::error::{AppError, FieldErrors};
use crate::validation::{add_error, optional_text, required_text};

const FEEDBACK_NAME_MAX_CHARS: usize = 30;
const FEEDBACK_EMAIL_MAX_CHARS: usize = 254;
const FEEDBACK_MESSAGE_MAX_CHARS: usize = 150;

pub fn router() -> Router<AppState> {
    Router::new()
        .route(
            "/api/interaction/like/{api_id}",
            post(like_api).delete(unlike_api),
        )
        .route("/api/interaction/feedback", post(send_feedback))
}

// `vault_api.likes_count` mirrors the number of `interaction_like` rows. Both handlers
// change the like and the counter in one transaction so they cannot drift apart.

async fn like_api(
    State(state): State<AppState>,
    user: AuthUser,
    Path(api_id): Path<i64>,
) -> Result<StatusCode, AppError> {
    let mut transaction = state.db.begin().await?;

    let api_exists: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM vault_api WHERE id = $1)")
            .bind(api_id)
            .fetch_one(&mut *transaction)
            .await?;
    if !api_exists {
        return Err(AppError::NotFound);
    }

    let inserted = sqlx::query(
        "INSERT INTO interaction_like (created, api_id, user_id) VALUES (now(), $1, $2)
         ON CONFLICT (user_id, api_id) DO NOTHING",
    )
    .bind(api_id)
    .bind(user.id)
    .execute(&mut *transaction)
    .await?;
    if inserted.rows_affected() == 0 {
        return Err(AppError::BadRequest("You have already liked this API."));
    }

    sqlx::query("UPDATE vault_api SET likes_count = likes_count + 1 WHERE id = $1")
        .bind(api_id)
        .execute(&mut *transaction)
        .await?;

    transaction.commit().await?;
    Ok(StatusCode::CREATED)
}

async fn unlike_api(
    State(state): State<AppState>,
    user: AuthUser,
    Path(api_id): Path<i64>,
) -> Result<StatusCode, AppError> {
    let mut transaction = state.db.begin().await?;

    let api_exists: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM vault_api WHERE id = $1)")
            .bind(api_id)
            .fetch_one(&mut *transaction)
            .await?;
    if !api_exists {
        return Err(AppError::NotFound);
    }

    let deleted = sqlx::query("DELETE FROM interaction_like WHERE api_id = $1 AND user_id = $2")
        .bind(api_id)
        .bind(user.id)
        .execute(&mut *transaction)
        .await?;
    if deleted.rows_affected() == 0 {
        return Err(AppError::BadRequest("You have not liked this API yet."));
    }

    sqlx::query("UPDATE vault_api SET likes_count = likes_count - 1 WHERE id = $1")
        .bind(api_id)
        .execute(&mut *transaction)
        .await?;

    transaction.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
struct FeedbackRequest {
    name: Option<String>,
    email: Option<String>,
    message: Option<String>,
}

#[derive(Serialize)]
struct FeedbackResponse {
    name: Option<String>,
    email: Option<String>,
    message: String,
}

async fn send_feedback(
    State(state): State<AppState>,
    user: AuthUser,
    Json(request): Json<FeedbackRequest>,
) -> Result<(StatusCode, Json<FeedbackResponse>), AppError> {
    let mut errors = FieldErrors::new();

    let name = optional_text(&mut errors, "name", request.name, FEEDBACK_NAME_MAX_CHARS);
    let mut email = optional_text(
        &mut errors,
        "email",
        request.email,
        FEEDBACK_EMAIL_MAX_CHARS,
    );
    // The frontend sends an empty string when the field is left blank, which Django accepted.
    if let Some(Some(address)) = &email
        && !address.is_empty()
        && !looks_like_email(address)
    {
        add_error(
            &mut errors,
            "email",
            "Enter a valid email address.".to_string(),
        );
        email = None;
    }
    let message = required_text(
        &mut errors,
        "message",
        request.message,
        FEEDBACK_MESSAGE_MAX_CHARS,
    );

    let (Some(name), Some(email), Some(message)) = (name, email, message) else {
        return Err(AppError::Validation(errors));
    };

    sqlx::query(
        "INSERT INTO interaction_feedback (name, email, message, user_id) VALUES ($1, $2, $3, $4)",
    )
    .bind(&name)
    .bind(&email)
    .bind(&message)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(FeedbackResponse {
            name,
            email,
            message,
        }),
    ))
}

/// A deliberately loose check: one `@` with a non-empty local part and a dotted domain.
/// The address is only read by the team, never used to send mail.
fn looks_like_email(address: &str) -> bool {
    let Some((local_part, domain)) = address.split_once('@') else {
        return false;
    };
    !local_part.is_empty()
        && !domain.contains('@')
        && domain.contains('.')
        && !domain.starts_with('.')
        && !domain.ends_with('.')
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use serde_json::{Value, json};
    use sqlx::PgPool;

    use crate::test_support::TestApp;

    async fn likes_count(pool: &PgPool, api_id: i64) -> i32 {
        sqlx::query_scalar("SELECT likes_count FROM vault_api WHERE id = $1")
            .bind(api_id)
            .fetch_one(pool)
            .await
            .unwrap()
    }

    #[sqlx::test]
    async fn likes_keep_the_counter_in_sync(pool: PgPool) {
        let app = TestApp::new(pool.clone());
        let category_id = app.create_category("Weather").await;
        let api_id = app.create_api("OpenMeteo", category_id).await;
        let user = app.create_user("ada", false).await;
        let like_path = format!("/api/interaction/like/{api_id}");
        let token = Some(user.access_token.as_str());

        let (first_like, _) = app.post(&like_path, token, Value::Null).await;
        let (second_like, second_body) = app.post(&like_path, token, Value::Null).await;
        let count_after_likes = likes_count(&pool, api_id).await;
        let (first_unlike, _) = app.delete(&like_path, token).await;
        let (second_unlike, _) = app.delete(&like_path, token).await;
        let count_after_unlikes = likes_count(&pool, api_id).await;

        assert_eq!(first_like, StatusCode::CREATED);
        assert_eq!(second_like, StatusCode::BAD_REQUEST);
        assert_eq!(
            second_body,
            json!({ "detail": "You have already liked this API." })
        );
        assert_eq!(count_after_likes, 1);
        assert_eq!(first_unlike, StatusCode::NO_CONTENT);
        assert_eq!(second_unlike, StatusCode::BAD_REQUEST);
        assert_eq!(count_after_unlikes, 0);
    }

    #[sqlx::test]
    async fn liking_requires_login_and_an_existing_api(pool: PgPool) {
        let app = TestApp::new(pool);
        let user = app.create_user("ada", false).await;

        let (anonymous_status, _) = app.post("/api/interaction/like/1", None, Value::Null).await;
        let (missing_status, _) = app
            .post(
                "/api/interaction/like/999999",
                Some(&user.access_token),
                Value::Null,
            )
            .await;

        assert_eq!(anonymous_status, StatusCode::UNAUTHORIZED);
        assert_eq!(missing_status, StatusCode::NOT_FOUND);
    }

    #[sqlx::test]
    async fn feedback_is_stored_and_validated(pool: PgPool) {
        let app = TestApp::new(pool);
        let user = app.create_user("ada", false).await;
        let token = Some(user.access_token.as_str());

        let (status, body) = app
            .post(
                "/api/interaction/feedback",
                token,
                json!({ "name": "", "email": "", "message": "Great catalog" }),
            )
            .await;
        let (invalid_status, invalid_body) = app
            .post(
                "/api/interaction/feedback",
                token,
                json!({ "email": "nope", "message": "x".repeat(151) }),
            )
            .await;

        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(
            body,
            json!({ "name": "", "email": "", "message": "Great catalog" })
        );
        assert_eq!(invalid_status, StatusCode::BAD_REQUEST);
        assert_eq!(
            invalid_body,
            json!({
                "email": ["Enter a valid email address."],
                "message": ["Ensure this field has no more than 150 characters."],
            })
        );
    }
}
