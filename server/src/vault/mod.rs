//! The API catalog: categories, published APIs, user submissions and their moderation.

mod catalog;
mod moderation;
mod submissions;

use axum::Router;
use serde::Serialize;
use sqlx::PgPool;

use crate::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .merge(catalog::router())
        .merge(submissions::router())
        .merge(moderation::router())
}

/// A published API as every list and detail endpoint returns it.
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct ApiItem {
    pub id: i64,
    pub name: String,
    pub auth: String,
    /// The category name, not its id: the frontend displays and links by name.
    pub category: String,
    pub cors: bool,
    pub description: String,
    pub https: bool,
    pub url: String,
    pub likes_count: i32,
    pub liked_by_user: bool,
}

/// Selects `ApiItem` rows from `vault_api a` joined to `category c`.
/// Bind the viewer's user id as `$1` (NULL for anonymous requests, which makes
/// `liked_by_user` false); filters appended by the caller start at `$2`.
const API_ITEM_SELECT: &str = "
    SELECT a.id, a.name, a.auth, c.name AS category, a.cors, a.description, a.https,
           a.url, a.likes_count,
           EXISTS (
               SELECT 1 FROM interaction_like l WHERE l.api_id = a.id AND l.user_id = $1
           ) AS liked_by_user
    FROM vault_api a
    JOIN category c ON c.id = a.category_id";

/// Fills an empty catalog with the production snapshot in `seeds/catalog.sql`, so a
/// fresh database (local development, a new deployment) starts with every public API.
/// A database that already has categories, like production, is left untouched.
/// Returns whether the seed was loaded.
pub async fn seed_catalog_if_empty(db: &PgPool) -> Result<bool, sqlx::Error> {
    let mut transaction = db.begin().await?;

    let has_categories: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM category)")
        .fetch_one(&mut *transaction)
        .await?;
    if has_categories {
        return Ok(false);
    }

    sqlx::raw_sql(include_str!("../../seeds/catalog.sql"))
        .execute(&mut *transaction)
        .await?;

    transaction.commit().await?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use sqlx::PgPool;

    use crate::test_support::TestApp;

    #[sqlx::test]
    async fn seeding_loads_the_snapshot_once_and_keeps_new_ids_free(pool: PgPool) {
        let first_run = super::seed_catalog_if_empty(&pool).await.unwrap();
        let second_run = super::seed_catalog_if_empty(&pool).await.unwrap();
        let api_count: i64 = sqlx::query_scalar("SELECT count(*) FROM vault_api")
            .fetch_one(&pool)
            .await
            .unwrap();

        // An API created after the seed must not collide with a seeded id.
        let app = TestApp::new(pool);
        let category_id = app.create_category("New category").await;
        let new_api_id = app.create_api("New API", category_id).await;

        assert!(first_run);
        assert!(!second_run);
        assert_eq!(api_count, 1454);
        assert!(category_id > 51);
        assert!(new_api_id > 1456);
    }
}
