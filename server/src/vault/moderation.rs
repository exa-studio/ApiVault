//! The internal moderation panel's API: admins review pending submissions and
//! publish or reject them. It replaces the Django admin, which did this before.

use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use serde::Serialize;

use super::submissions::PendingSubmission;
use super::{API_ITEM_SELECT, ApiItem};
use crate::AppState;
use crate::auth::AdminUser;
use crate::error::AppError;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/admin/pending", get(pending_queue))
        .route(
            "/api/admin/pending/{pending_id}/approve",
            post(approve_submission),
        )
        .route("/api/admin/pending/{pending_id}", delete(reject_submission))
}

/// A pending submission with who proposed it. The owner can be missing: Django
/// allowed submissions without an owner and kept them when a user was removed.
#[derive(Serialize, sqlx::FromRow)]
struct QueuedSubmission {
    #[serde(flatten)]
    #[sqlx(flatten)]
    submission: PendingSubmission,
    owner_username: Option<String>,
    owner_email: Option<String>,
}

/// Oldest first, so submissions are reviewed in the order they arrived.
async fn pending_queue(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<Vec<QueuedSubmission>>, AppError> {
    let queue = sqlx::query_as(
        "SELECT p.id, p.name, p.auth, c.name AS category, p.cors, p.description, p.https,
                p.url, u.username AS owner_username, u.email AS owner_email
         FROM vault_apipending p
         JOIN category c ON c.id = p.category_id
         LEFT JOIN authentication_defaultuser u ON u.id = p.owner_id
         ORDER BY p.id",
    )
    .fetch_all(&state.db)
    .await?;

    Ok(Json(queue))
}

/// Publishes a submission: it leaves the pending table and becomes a catalog API
/// owned by the same user, with zeroed counters.
async fn approve_submission(
    State(state): State<AppState>,
    admin: AdminUser,
    Path(pending_id): Path<i64>,
) -> Result<(StatusCode, Json<ApiItem>), AppError> {
    // One statement, so the submission can never be both published and still pending,
    // and two admins approving at once publish it only once.
    let published_api_id: Option<i64> = sqlx::query_scalar(
        "WITH approved AS (
             DELETE FROM vault_apipending WHERE id = $1
             RETURNING name, auth, category_id, cors, description, https, url, owner_id
         )
         INSERT INTO vault_api
             (name, auth, category_id, cors, description, https, url, owner_id,
              view_count, likes_count)
         SELECT name, auth, category_id, cors, description, https, url, owner_id, 0, 0
         FROM approved
         RETURNING id",
    )
    .bind(pending_id)
    .fetch_optional(&state.db)
    .await?;

    let Some(api_id) = published_api_id else {
        return Err(AppError::NotFound);
    };
    tracing::info!(
        admin_id = admin.id,
        pending_id,
        api_id,
        "submission approved"
    );

    let api = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{API_ITEM_SELECT} WHERE a.id = $2"
    )))
    .bind(admin.id)
    .bind(api_id)
    .fetch_one(&state.db)
    .await?;

    Ok((StatusCode::CREATED, Json(api)))
}

async fn reject_submission(
    State(state): State<AppState>,
    admin: AdminUser,
    Path(pending_id): Path<i64>,
) -> Result<StatusCode, AppError> {
    let deleted = sqlx::query("DELETE FROM vault_apipending WHERE id = $1")
        .bind(pending_id)
        .execute(&state.db)
        .await?;
    if deleted.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, pending_id, "submission rejected");

    Ok(StatusCode::NO_CONTENT)
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use serde_json::{Value, json};
    use sqlx::PgPool;

    use crate::test_support::TestApp;

    async fn submit(app: &TestApp, access_token: &str, category_id: i64) {
        let (status, _) = app
            .post(
                "/api/create",
                Some(access_token),
                json!({
                    "name": "OpenMeteo",
                    "auth": "",
                    "category": category_id,
                    "cors": true,
                    "description": "Free weather forecasts",
                    "https": true,
                    "url": "https://open-meteo.com",
                }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
    }

    #[sqlx::test]
    async fn only_admins_can_moderate(pool: PgPool) {
        let app = TestApp::new(pool);
        let developer = app.create_user("ada", false).await;

        let (anonymous_status, _) = app.get("/api/admin/pending", None).await;
        let (developer_status, _) = app
            .get("/api/admin/pending", Some(&developer.access_token))
            .await;

        assert_eq!(anonymous_status, StatusCode::UNAUTHORIZED);
        assert_eq!(developer_status, StatusCode::FORBIDDEN);
    }

    #[sqlx::test]
    async fn approving_publishes_the_submission_for_its_owner(pool: PgPool) {
        let app = TestApp::new(pool);
        let category_id = app.create_category("Weather").await;
        let owner = app.create_user("ada", false).await;
        let admin = app.create_user("root", true).await;
        submit(&app, &owner.access_token, category_id).await;

        let (_, queue) = app
            .get("/api/admin/pending", Some(&admin.access_token))
            .await;
        let pending_id = queue[0]["id"].as_i64().unwrap();
        let approve_path = format!("/api/admin/pending/{pending_id}/approve");
        let (status, published) = app
            .post(&approve_path, Some(&admin.access_token), Value::Null)
            .await;
        let (second_status, _) = app
            .post(&approve_path, Some(&admin.access_token), Value::Null)
            .await;
        let (_, owner_apis) = app.get("/api/my_api", Some(&owner.access_token)).await;
        let (_, owner_pending) = app
            .get("/api/pending/my_api", Some(&owner.access_token))
            .await;

        assert_eq!(queue[0]["owner_email"], "ada@example.com");
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(published["name"], "OpenMeteo");
        assert_eq!(published["likes_count"], 0);
        assert_eq!(second_status, StatusCode::NOT_FOUND);
        assert_eq!(owner_apis[0]["id"], published["id"]);
        assert_eq!(owner_pending, json!([]));
    }

    #[sqlx::test]
    async fn rejecting_removes_the_submission_without_publishing_it(pool: PgPool) {
        let app = TestApp::new(pool);
        let category_id = app.create_category("Weather").await;
        let owner = app.create_user("ada", false).await;
        let admin = app.create_user("root", true).await;
        submit(&app, &owner.access_token, category_id).await;
        let (_, queue) = app
            .get("/api/admin/pending", Some(&admin.access_token))
            .await;
        let pending_id = queue[0]["id"].as_i64().unwrap();

        let (status, _) = app
            .delete(
                &format!("/api/admin/pending/{pending_id}"),
                Some(&admin.access_token),
            )
            .await;
        let (_, queue_after) = app
            .get("/api/admin/pending", Some(&admin.access_token))
            .await;
        let (_, published) = app.get("/api/all", None).await;

        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(queue_after, json!([]));
        assert_eq!(published, json!([]));
    }
}
