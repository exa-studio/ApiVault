use std::collections::BTreeMap;

use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde_json::json;

/// Field name → messages, the shape DRF used for validation errors (`{"url": ["..."]}`).
pub type FieldErrors = BTreeMap<&'static str, Vec<String>>;

/// Every error a handler can return. Client errors are rendered as `{"detail": "..."}`
/// (or the field map for validation), like DRF did, because the frontend reads that shape.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0}")]
    BadRequest(&'static str),

    #[error("invalid fields: {0:?}")]
    Validation(FieldErrors),

    #[error("{0}")]
    Unauthorized(&'static str),

    #[error("You do not have permission to perform this action.")]
    Forbidden,

    #[error("Not found.")]
    NotFound,

    #[error("database error")]
    Database(#[from] sqlx::Error),

    #[error("google certificates unavailable: {0}")]
    GoogleUnavailable(#[from] reqwest::Error),

    #[error("token signing failed: {0}")]
    TokenSigning(jsonwebtoken::errors::Error),

    #[error("{0}")]
    Internal(&'static str),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let status = match &self {
            AppError::BadRequest(_) | AppError::Validation(_) => StatusCode::BAD_REQUEST,
            AppError::Unauthorized(_) => StatusCode::UNAUTHORIZED,
            AppError::Forbidden => StatusCode::FORBIDDEN,
            AppError::NotFound => StatusCode::NOT_FOUND,
            AppError::GoogleUnavailable(_) => StatusCode::BAD_GATEWAY,
            AppError::Database(_) | AppError::TokenSigning(_) | AppError::Internal(_) => {
                StatusCode::INTERNAL_SERVER_ERROR
            }
        };

        if let AppError::Validation(field_errors) = self {
            return (status, Json(field_errors)).into_response();
        }

        // Server-side failures are logged with their cause and hidden from the client.
        if status.is_server_error() {
            tracing::error!(error = ?self, "request failed");
            let detail = "Internal server error.";
            return (status, Json(json!({ "detail": detail }))).into_response();
        }

        (status, Json(json!({ "detail": self.to_string() }))).into_response()
    }
}
