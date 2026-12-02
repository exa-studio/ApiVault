mod auth;
mod config;
mod error;
mod interaction;
#[cfg(test)]
mod test_support;
mod validation;
mod vault;

use std::sync::Arc;
use std::time::Duration;

use axum::Router;
use axum::http::StatusCode;
use sqlx::PgPool;
use sqlx::postgres::PgPoolOptions;
use tokio::net::TcpListener;
use tower_http::cors::CorsLayer;
use tower_http::timeout::TimeoutLayer;
use tower_http::trace::TraceLayer;
use tracing_subscriber::EnvFilter;

use config::Config;

/// Also bounds how long graceful shutdown waits for in-flight requests.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
    /// Shared so outbound requests to Google reuse connections.
    pub http: reqwest::Client,
}

pub fn app(state: AppState) -> Router {
    Router::new()
        .merge(vault::router())
        .merge(auth::router())
        .merge(interaction::router())
        .layer(TraceLayer::new_for_http())
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            REQUEST_TIMEOUT,
        ))
        // Authentication travels in the `Authorization` header, never in cookies, so
        // any origin may call the API, as it could with the Django backend.
        .layer(CorsLayer::permissive())
        .with_state(state)
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("apivault_server=info,tower_http=info")),
        )
        .init();

    let config = Config::from_env().expect("invalid configuration");
    let db = PgPoolOptions::new()
        .connect(&config.database_url)
        .await
        .expect("cannot connect to Postgres");
    sqlx::migrate!()
        .run(&db)
        .await
        .expect("cannot apply database migrations");
    let catalog_seeded = vault::seed_catalog_if_empty(&db)
        .await
        .expect("cannot seed the API catalog");
    if catalog_seeded {
        tracing::info!("empty catalog seeded from seeds/catalog.sql");
    }

    let listener = TcpListener::bind(("0.0.0.0", config.port))
        .await
        .expect("cannot bind the server port");
    tracing::info!("listening on port {}", config.port);

    let state = AppState {
        db,
        config: Arc::new(config),
        http: reqwest::Client::new(),
    };

    axum::serve(listener, app(state))
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("server error");
}

/// Resolves on Ctrl+C or SIGTERM (what `docker stop` sends).
async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("cannot listen for Ctrl+C");
    };
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("cannot listen for SIGTERM")
            .recv()
            .await;
    };

    tokio::select! {
        () = ctrl_c => {},
        () = terminate => {},
    }
}
