//! APIs proposed by users. They wait in `vault_apipending` until an admin approves
//! them (see `moderation`), and only then appear in the public catalog.

use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};

use super::{API_ITEM_SELECT, ApiItem};
use crate::AppState;
use crate::auth::AuthUser;
use crate::error::{AppError, FieldErrors};
use crate::validation::{add_error, required, required_text};

/// The values Django accepted for `auth`; the empty string means "no auth".
const AUTH_CHOICES: [&str; 3] = ["apiKey", "OAuth", ""];
const NAME_MAX_CHARS: usize = 100;
/// Django's `URLField` default length.
const URL_MAX_CHARS: usize = 200;
/// Django's `TextField` had no limit; this bounds what one request can store.
const DESCRIPTION_MAX_CHARS: usize = 10_000;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/create", post(create_submission))
        .route("/api/my_api", get(my_published_apis))
        .route("/api/pending/my_api", get(my_pending_submissions))
}

/// A submission waiting for moderation. It has no counters or likes: those exist
/// only once it is published.
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PendingSubmission {
    pub id: i64,
    pub name: String,
    pub auth: String,
    /// The category name, like in `ApiItem`.
    pub category: String,
    pub cors: bool,
    pub description: String,
    pub https: bool,
    pub url: String,
}

#[derive(Deserialize)]
struct SubmissionRequest {
    name: Option<String>,
    auth: Option<String>,
    category: Option<i64>,
    cors: Option<bool>,
    description: Option<String>,
    https: Option<bool>,
    url: Option<String>,
}

/// The created submission, echoed in the shape DRF's create view returned.
#[derive(Serialize)]
struct SubmissionResponse {
    name: String,
    auth: String,
    category: i64,
    cors: bool,
    description: String,
    https: bool,
    url: String,
}

async fn create_submission(
    State(state): State<AppState>,
    user: AuthUser,
    Json(request): Json<SubmissionRequest>,
) -> Result<(StatusCode, Json<SubmissionResponse>), AppError> {
    let mut errors = FieldErrors::new();

    let name = required_text(&mut errors, "name", request.name, NAME_MAX_CHARS);
    let mut auth = required(&mut errors, "auth", request.auth);
    if let Some(value) = &auth
        && !AUTH_CHOICES.contains(&value.as_str())
    {
        add_error(
            &mut errors,
            "auth",
            format!("\"{value}\" is not a valid choice."),
        );
        auth = None;
    }
    let category_id = required(&mut errors, "category", request.category);
    let cors = required(&mut errors, "cors", request.cors);
    let description = required_text(
        &mut errors,
        "description",
        request.description,
        DESCRIPTION_MAX_CHARS,
    );
    let https = required(&mut errors, "https", request.https);
    let mut url = required_text(&mut errors, "url", request.url, URL_MAX_CHARS);
    if let Some(value) = &url
        && !url::Url::parse(value).is_ok_and(|parsed| matches!(parsed.scheme(), "http" | "https"))
    {
        add_error(&mut errors, "url", "Enter a valid URL.".to_string());
        url = None;
    }

    if let Some(category_id) = category_id {
        let category_exists: bool =
            sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM category WHERE id = $1)")
                .bind(category_id)
                .fetch_one(&state.db)
                .await?;
        if !category_exists {
            add_error(
                &mut errors,
                "category",
                format!("Invalid pk \"{category_id}\" - object does not exist."),
            );
        }
    }

    let (
        Some(name),
        Some(auth),
        Some(category_id),
        Some(cors),
        Some(description),
        Some(https),
        Some(url),
    ) = (name, auth, category_id, cors, description, https, url)
    else {
        return Err(AppError::Validation(errors));
    };
    // A missing category is recorded without clearing `category_id`.
    if !errors.is_empty() {
        return Err(AppError::Validation(errors));
    }

    sqlx::query(
        "INSERT INTO vault_apipending (name, auth, category_id, cors, description, https, url, owner_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    )
    .bind(&name)
    .bind(&auth)
    .bind(category_id)
    .bind(cors)
    .bind(&description)
    .bind(https)
    .bind(&url)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    let submission = SubmissionResponse {
        name,
        auth,
        category: category_id,
        cors,
        description,
        https,
        url,
    };
    Ok((StatusCode::CREATED, Json(submission)))
}

async fn my_published_apis(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<Vec<ApiItem>>, AppError> {
    let apis = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{API_ITEM_SELECT} WHERE a.owner_id = $2 ORDER BY a.id"
    )))
    .bind(user.id)
    .bind(user.id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(apis))
}

async fn my_pending_submissions(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<Vec<PendingSubmission>>, AppError> {
    let submissions = sqlx::query_as(
        "SELECT p.id, p.name, p.auth, c.name AS category, p.cors, p.description, p.https, p.url
         FROM vault_apipending p
         JOIN category c ON c.id = p.category_id
         WHERE p.owner_id = $1
         ORDER BY p.id",
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(submissions))
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use serde_json::json;
    use sqlx::PgPool;

    use crate::test_support::TestApp;

    #[sqlx::test]
    async fn submitting_requires_login_and_lands_in_the_owners_pending_list(pool: PgPool) {
        let app = TestApp::new(pool);
        let category_id = app.create_category("Weather").await;
        let owner = app.create_user("ada", false).await;
        let other = app.create_user("bob", false).await;
        let submission = json!({
            "name": "OpenMeteo",
            "auth": "",
            "category": category_id,
            "cors": true,
            "description": "Free weather forecasts",
            "https": true,
            "url": "https://open-meteo.com",
        });

        let (anonymous_status, _) = app.post("/api/create", None, submission.clone()).await;
        let (status, body) = app
            .post("/api/create", Some(&owner.access_token), submission.clone())
            .await;
        let (_, owner_pending) = app
            .get("/api/pending/my_api", Some(&owner.access_token))
            .await;
        let (_, other_pending) = app
            .get("/api/pending/my_api", Some(&other.access_token))
            .await;
        let (_, published) = app.get("/api/all", None).await;

        assert_eq!(anonymous_status, StatusCode::UNAUTHORIZED);
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(body, submission);
        assert_eq!(owner_pending[0]["name"], "OpenMeteo");
        assert_eq!(owner_pending[0]["category"], "Weather");
        assert_eq!(other_pending, json!([]));
        assert_eq!(published, json!([]));
    }

    #[sqlx::test]
    async fn invalid_submissions_return_field_errors(pool: PgPool) {
        let app = TestApp::new(pool);
        let owner = app.create_user("ada", false).await;

        let (status, body) = app
            .post(
                "/api/create",
                Some(&owner.access_token),
                json!({
                    "name": "  ",
                    "auth": "Basic",
                    "category": 999,
                    "cors": true,
                    "https": true,
                    "url": "javascript:alert(1)",
                }),
            )
            .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(
            body,
            json!({
                "name": ["This field may not be blank."],
                "auth": ["\"Basic\" is not a valid choice."],
                "category": ["Invalid pk \"999\" - object does not exist."],
                "description": ["This field is required."],
                "url": ["Enter a valid URL."],
            })
        );
    }
}
