//! Drives the real router against the per-test database that `#[sqlx::test]` creates
//! (with the migrations applied), so tests exercise the same SQL as production.

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::PgPool;
use tower::ServiceExt;

use crate::auth::jwt::{JwtKeys, TokenType, issue_token};
use crate::config::Config;
use crate::{AppState, app};

pub fn test_jwt_keys() -> JwtKeys {
    JwtKeys::from_secret("test-secret").unwrap()
}

pub struct TestApp {
    router: Router,
    pool: PgPool,
}

pub struct TestUser {
    pub id: i64,
    pub access_token: String,
}

impl TestApp {
    pub fn new(pool: PgPool) -> Self {
        let state = AppState {
            db: pool.clone(),
            config: Arc::new(Config {
                port: 0,
                database_url: String::new(),
                jwt_keys: test_jwt_keys(),
                google_client_id: "test-client".to_string(),
            }),
            http: reqwest::Client::new(),
        };
        Self {
            router: app(state),
            pool,
        }
    }

    /// Inserts a user the way the Google login does; `is_admin` sets the admin user type.
    pub async fn create_user(&self, username: &str, is_admin: bool) -> TestUser {
        let user_type = if is_admin { "A" } else { "D" };
        let id: i64 = sqlx::query_scalar(
            "INSERT INTO authentication_defaultuser
                 (password, is_superuser, username, first_name, last_name, email,
                  is_staff, is_active, date_joined, type, is_verified, picture)
             VALUES ('!', false, $1, '', '', $1 || '@example.com', false, true, now(), $2, true, NULL)
             RETURNING id",
        )
        .bind(username)
        .bind(user_type)
        .fetch_one(&self.pool)
        .await
        .unwrap();

        TestUser {
            id,
            access_token: issue_token(id, TokenType::Access, &test_jwt_keys()).unwrap(),
        }
    }

    pub async fn create_category(&self, name: &str) -> i64 {
        sqlx::query_scalar("INSERT INTO category (name) VALUES ($1) RETURNING id")
            .bind(name)
            .fetch_one(&self.pool)
            .await
            .unwrap()
    }

    pub async fn create_api(&self, name: &str, category_id: i64) -> i64 {
        sqlx::query_scalar(
            "INSERT INTO vault_api
                 (name, auth, category_id, cors, description, https, url, view_count, likes_count)
             VALUES ($1, '', $2, true, 'An API', true, 'https://example.com', 0, 0)
             RETURNING id",
        )
        .bind(name)
        .bind(category_id)
        .fetch_one(&self.pool)
        .await
        .unwrap()
    }

    pub async fn get(&self, path: &str, access_token: Option<&str>) -> (StatusCode, Value) {
        self.send(Method::GET, path, access_token, Value::Null)
            .await
    }

    pub async fn post(
        &self,
        path: &str,
        access_token: Option<&str>,
        body: Value,
    ) -> (StatusCode, Value) {
        self.send(Method::POST, path, access_token, body).await
    }

    pub async fn delete(&self, path: &str, access_token: Option<&str>) -> (StatusCode, Value) {
        self.send(Method::DELETE, path, access_token, Value::Null)
            .await
    }

    /// Returns the status and the JSON body, or `Value::Null` for an empty body.
    async fn send(
        &self,
        method: Method,
        path: &str,
        access_token: Option<&str>,
        body: Value,
    ) -> (StatusCode, Value) {
        let mut request = Request::builder()
            .method(method)
            .uri(path)
            .header(header::CONTENT_TYPE, "application/json");
        if let Some(token) = access_token {
            request = request.header(header::AUTHORIZATION, format!("Bearer {token}"));
        }
        let request_body = if body.is_null() {
            Body::empty()
        } else {
            Body::from(body.to_string())
        };

        let response = self
            .router
            .clone()
            .oneshot(request.body(request_body).unwrap())
            .await
            .unwrap();

        let status = response.status();
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        let json = if bytes.is_empty() {
            Value::Null
        } else {
            serde_json::from_slice(&bytes).unwrap()
        };
        (status, json)
    }
}
