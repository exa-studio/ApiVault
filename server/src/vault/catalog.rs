//! Public, read-only views of the published APIs and their categories.

use axum::extract::{Path, Query, State};
use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::json;

use super::{API_ITEM_SELECT, ApiItem};
use crate::AppState;
use crate::auth::AuthUser;
use crate::error::AppError;

const RANDOM_API_COUNT: i64 = 9;
const TRENDING_CATEGORY_COUNT: i64 = 10;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/all", get(all_apis))
        .route("/api/random", get(random_apis))
        .route("/api/search", get(search_apis))
        .route("/api/detail/{api_id}", get(api_detail))
        .route("/api/count", get(api_count))
        .route("/api/categories", get(all_categories))
        .route("/api/categories/trending", get(trending_categories))
        .route("/api/category/{category_name}", get(category_apis))
}

fn viewer_id(viewer: &Option<AuthUser>) -> Option<i64> {
    viewer.as_ref().map(|user| user.id)
}

async fn all_apis(
    State(state): State<AppState>,
    viewer: Option<AuthUser>,
) -> Result<Json<Vec<ApiItem>>, AppError> {
    let apis = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{API_ITEM_SELECT} ORDER BY a.id"
    )))
    .bind(viewer_id(&viewer))
    .fetch_all(&state.db)
    .await?;

    Ok(Json(apis))
}

async fn random_apis(
    State(state): State<AppState>,
    viewer: Option<AuthUser>,
) -> Result<Json<Vec<ApiItem>>, AppError> {
    let apis = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{API_ITEM_SELECT} ORDER BY random() LIMIT $2"
    )))
    .bind(viewer_id(&viewer))
    .bind(RANDOM_API_COUNT)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(apis))
}

#[derive(Deserialize)]
struct SearchParams {
    #[serde(default)]
    query: String,
}

/// Case-insensitive substring match on name, description, and category name.
/// An empty query matches everything, as Django's `icontains` did.
async fn search_apis(
    State(state): State<AppState>,
    viewer: Option<AuthUser>,
    Query(params): Query<SearchParams>,
) -> Result<Json<Vec<ApiItem>>, AppError> {
    // `%` and `_` typed by the user are literal characters, not LIKE wildcards.
    let escaped_query = params
        .query
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_");
    let pattern = format!("%{escaped_query}%");

    let apis = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{API_ITEM_SELECT}
         WHERE a.name ILIKE $2 OR a.description ILIKE $2 OR c.name ILIKE $2
         ORDER BY a.id"
    )))
    .bind(viewer_id(&viewer))
    .bind(pattern)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(apis))
}

/// Returns one API and counts the visit.
async fn api_detail(
    State(state): State<AppState>,
    viewer: Option<AuthUser>,
    Path(api_id): Path<i64>,
) -> Result<Json<ApiItem>, AppError> {
    let updated = sqlx::query("UPDATE vault_api SET view_count = view_count + 1 WHERE id = $1")
        .bind(api_id)
        .execute(&state.db)
        .await?;
    if updated.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }

    let api = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{API_ITEM_SELECT} WHERE a.id = $2"
    )))
    .bind(viewer_id(&viewer))
    .bind(api_id)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(api))
}

async fn api_count(State(state): State<AppState>) -> Result<Json<serde_json::Value>, AppError> {
    let api_count: i64 = sqlx::query_scalar("SELECT count(*) FROM vault_api")
        .fetch_one(&state.db)
        .await?;

    Ok(Json(json!({ "api_count": api_count })))
}

#[derive(Serialize, sqlx::FromRow)]
struct Category {
    id: i64,
    name: String,
}

async fn all_categories(State(state): State<AppState>) -> Result<Json<Vec<Category>>, AppError> {
    let categories = sqlx::query_as("SELECT id, name FROM category ORDER BY id")
        .fetch_all(&state.db)
        .await?;

    Ok(Json(categories))
}

#[derive(Serialize, sqlx::FromRow)]
struct TrendingCategory {
    name: String,
    api_count: i64,
}

async fn trending_categories(
    State(state): State<AppState>,
) -> Result<Json<Vec<TrendingCategory>>, AppError> {
    let categories = sqlx::query_as(
        "SELECT c.name, count(a.id) AS api_count
         FROM category c
         LEFT JOIN vault_api a ON a.category_id = c.id
         GROUP BY c.id, c.name
         ORDER BY api_count DESC, c.id
         LIMIT $1",
    )
    .bind(TRENDING_CATEGORY_COUNT)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(categories))
}

#[derive(Deserialize)]
struct CategoryParams {
    order: Option<String>,
}

async fn category_apis(
    State(state): State<AppState>,
    viewer: Option<AuthUser>,
    Path(category_name): Path<String>,
    Query(params): Query<CategoryParams>,
) -> Result<Json<Vec<ApiItem>>, AppError> {
    let category_exists: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM category WHERE name = $1)")
            .bind(&category_name)
            .fetch_one(&state.db)
            .await?;
    if !category_exists {
        return Err(AppError::NotFound);
    }

    // Django accepted `name` and `likes_count`, each optionally prefixed by `-`, and
    // ignored anything else. The SQL fragment comes from this fixed list, never from input.
    let order_by = match params.order.as_deref() {
        Some("name") => "a.name, a.id",
        Some("-name") => "a.name DESC, a.id",
        Some("likes_count") => "a.likes_count, a.id",
        Some("-likes_count") => "a.likes_count DESC, a.id",
        _ => "a.id",
    };

    let apis = sqlx::query_as(sqlx::AssertSqlSafe(format!(
        "{API_ITEM_SELECT} WHERE c.name = $2 ORDER BY {order_by}"
    )))
    .bind(viewer_id(&viewer))
    .bind(&category_name)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(apis))
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use serde_json::Value;
    use sqlx::PgPool;

    use crate::test_support::TestApp;

    fn names(body: &Value) -> Vec<&str> {
        body.as_array()
            .unwrap()
            .iter()
            .map(|api| api["name"].as_str().unwrap())
            .collect()
    }

    #[sqlx::test]
    async fn detail_counts_views_and_returns_404_for_missing_apis(pool: PgPool) {
        let app = TestApp::new(pool.clone());
        let category_id = app.create_category("Weather").await;
        let api_id = app.create_api("OpenMeteo", category_id).await;

        let (status, body) = app.get(&format!("/api/detail/{api_id}"), None).await;
        app.get(&format!("/api/detail/{api_id}"), None).await;
        let (missing_status, _) = app.get("/api/detail/999999", None).await;

        let view_count: i32 = sqlx::query_scalar("SELECT view_count FROM vault_api WHERE id = $1")
            .bind(api_id)
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["category"], "Weather");
        assert_eq!(body["liked_by_user"], false);
        assert_eq!(view_count, 2);
        assert_eq!(missing_status, StatusCode::NOT_FOUND);
    }

    #[sqlx::test]
    async fn liked_by_user_is_true_only_for_the_user_who_liked(pool: PgPool) {
        let app = TestApp::new(pool);
        let category_id = app.create_category("Weather").await;
        let api_id = app.create_api("OpenMeteo", category_id).await;
        let liker = app.create_user("ada", false).await;
        let other = app.create_user("bob", false).await;
        app.post(
            &format!("/api/interaction/like/{api_id}"),
            Some(&liker.access_token),
            Value::Null,
        )
        .await;

        let (_, liker_view) = app.get("/api/all", Some(&liker.access_token)).await;
        let (_, other_view) = app.get("/api/all", Some(&other.access_token)).await;
        let (_, anonymous_view) = app.get("/api/all", None).await;

        assert_eq!(liker_view[0]["liked_by_user"], true);
        assert_eq!(other_view[0]["liked_by_user"], false);
        assert_eq!(anonymous_view[0]["liked_by_user"], false);
    }

    #[sqlx::test]
    async fn an_invalid_token_is_rejected_even_on_public_endpoints(pool: PgPool) {
        let app = TestApp::new(pool);

        let (status, _) = app.get("/api/all", Some("not-a-token")).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[sqlx::test]
    async fn search_matches_category_names_and_treats_wildcards_literally(pool: PgPool) {
        let app = TestApp::new(pool);
        let weather = app.create_category("Weather").await;
        let finance = app.create_category("Finance").await;
        app.create_api("OpenMeteo", weather).await;
        app.create_api("100%Rates", finance).await;

        let (_, by_category) = app.get("/api/search?query=weath", None).await;
        let (_, by_percent) = app.get("/api/search?query=%25", None).await;

        assert_eq!(names(&by_category), ["OpenMeteo"]);
        assert_eq!(names(&by_percent), ["100%Rates"]);
    }

    #[sqlx::test]
    async fn random_returns_what_exists_when_fewer_than_nine_apis(pool: PgPool) {
        let app = TestApp::new(pool);
        let category_id = app.create_category("Weather").await;
        app.create_api("OpenMeteo", category_id).await;
        app.create_api("WeatherAPI", category_id).await;

        let (status, body) = app.get("/api/random", None).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body.as_array().unwrap().len(), 2);
    }

    #[sqlx::test]
    async fn category_list_orders_by_allowed_fields_and_404s_unknown_categories(pool: PgPool) {
        let app = TestApp::new(pool.clone());
        let category_id = app.create_category("Weather").await;
        app.create_api("Beta", category_id).await;
        let popular = app.create_api("Alpha", category_id).await;
        sqlx::query("UPDATE vault_api SET likes_count = 5 WHERE id = $1")
            .bind(popular)
            .execute(&pool)
            .await
            .unwrap();

        let (_, by_name) = app.get("/api/category/Weather?order=name", None).await;
        let (_, by_likes) = app
            .get("/api/category/Weather?order=-likes_count", None)
            .await;
        let (_, unknown_order) = app
            .get("/api/category/Weather?order=view_count", None)
            .await;
        let (unknown_status, _) = app.get("/api/category/Nope", None).await;

        assert_eq!(names(&by_name), ["Alpha", "Beta"]);
        assert_eq!(names(&by_likes), ["Alpha", "Beta"]);
        assert_eq!(names(&unknown_order), ["Beta", "Alpha"]);
        assert_eq!(unknown_status, StatusCode::NOT_FOUND);
    }

    #[sqlx::test]
    async fn trending_counts_apis_per_category(pool: PgPool) {
        let app = TestApp::new(pool);
        let weather = app.create_category("Weather").await;
        app.create_category("Empty").await;
        app.create_api("OpenMeteo", weather).await;
        app.create_api("WeatherAPI", weather).await;

        let (_, body) = app.get("/api/categories/trending", None).await;

        assert_eq!(body[0]["name"], "Weather");
        assert_eq!(body[0]["api_count"], 2);
        assert_eq!(body[1]["name"], "Empty");
        assert_eq!(body[1]["api_count"], 0);
    }
}
