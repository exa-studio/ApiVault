use std::env;

use crate::auth::jwt::JwtKeys;

/// Settings read from the environment once at startup. Missing values stop the
/// process before it binds the port, instead of failing on the first request.
pub struct Config {
    /// `PORT`, 9001 when unset: the port the frontend and docker-compose expect.
    pub port: u16,
    pub database_url: String,
    /// From `JWT_SECRET`. It must equal Django's `SECRET_KEY` while tokens issued by
    /// the Django backend are still in circulation.
    pub jwt_keys: JwtKeys,
    /// The OAuth client the frontend signs in with; Google ID tokens must carry it as `aud`.
    pub google_client_id: String,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let port = match env::var("PORT") {
            Ok(value) => value
                .parse()
                .map_err(|_| format!("PORT must be a port number, got {value:?}"))?,
            Err(_) => 9001,
        };

        Ok(Self {
            port,
            database_url: required_var("DATABASE_URL")?,
            jwt_keys: JwtKeys::from_secret(&required_var("JWT_SECRET")?)?,
            google_client_id: required_var("GOOGLE_CLIENT_ID")?,
        })
    }
}

fn required_var(name: &str) -> Result<String, String> {
    match env::var(name) {
        Ok(value) if !value.is_empty() => Ok(value),
        _ => Err(format!("environment variable {name} is required")),
    }
}
