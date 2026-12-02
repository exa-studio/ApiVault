//! JWTs in the exact format `djangorestframework-simplejwt` 5.2 issued, so the tokens
//! already stored by browsers keep working after the switch from Django.

use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};

use crate::error::AppError;

const ACCESS_TOKEN_LIFETIME_SECS: u64 = 15 * 24 * 60 * 60;
const REFRESH_TOKEN_LIFETIME_SECS: u64 = 16 * 24 * 60 * 60;

pub const INVALID_TOKEN: &str = "Token is invalid or expired";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TokenType {
    Access,
    Refresh,
}

/// The simplejwt claim set. `user_id` is a JSON number because simplejwt 5.2 kept
/// integer primary keys as integers.
#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub token_type: TokenType,
    pub exp: u64,
    pub iat: u64,
    pub jti: String,
    pub user_id: i64,
}

/// Signing and verification keys derived from `JWT_SECRET`, built once at startup.
pub struct JwtKeys {
    encoding: EncodingKey,
    decoding: DecodingKey,
}

impl JwtKeys {
    pub fn from_secret(secret: &str) -> Result<Self, String> {
        let invalid_secret = |error| format!("invalid JWT_SECRET: {error}");
        Ok(Self {
            encoding: EncodingKey::from_secret(secret.as_bytes()).map_err(invalid_secret)?,
            decoding: DecodingKey::from_secret(secret.as_bytes()).map_err(invalid_secret)?,
        })
    }
}

#[derive(Debug, Serialize)]
pub struct TokenPair {
    pub refresh: String,
    pub access: String,
}

pub fn issue_token_pair(user_id: i64, keys: &JwtKeys) -> Result<TokenPair, AppError> {
    Ok(TokenPair {
        refresh: issue_token(user_id, TokenType::Refresh, keys)?,
        access: issue_token(user_id, TokenType::Access, keys)?,
    })
}

pub fn issue_token(
    user_id: i64,
    token_type: TokenType,
    keys: &JwtKeys,
) -> Result<String, AppError> {
    let lifetime_secs = match token_type {
        TokenType::Access => ACCESS_TOKEN_LIFETIME_SECS,
        TokenType::Refresh => REFRESH_TOKEN_LIFETIME_SECS,
    };
    let now_secs = jsonwebtoken::get_current_timestamp();

    let claims = Claims {
        token_type,
        exp: now_secs + lifetime_secs,
        iat: now_secs,
        jti: format!("{:032x}", rand::random::<u128>()),
        user_id,
    };

    jsonwebtoken::encode(&Header::new(Algorithm::HS256), &claims, &keys.encoding)
        .map_err(AppError::TokenSigning)
}

/// Checks the signature and the expiry. The caller decides which `token_type` it accepts.
pub fn decode_token(token: &str, keys: &JwtKeys) -> Result<Claims, AppError> {
    let mut validation = Validation::new(Algorithm::HS256);
    // simplejwt was configured with LEEWAY = 0.
    validation.leeway = 0;

    jsonwebtoken::decode::<Claims>(token, &keys.decoding, &validation)
        .map(|token_data| token_data.claims)
        .map_err(|_| AppError::Unauthorized(INVALID_TOKEN))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Generated with djangorestframework-simplejwt 5.2.2 (`RefreshToken.for_user(user).access_token`,
    /// signing key "django-test-secret", user 42, expiry moved to 2100).
    /// If this stops decoding, every user logged in through Django gets logged out.
    const DJANGO_ACCESS_TOKEN: &str = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjo0MTAyNDQ0ODAwLCJpYXQiOjE3OTYyMTg5MjQsImp0aSI6ImJlMjhiY2YwMDJmMDQyYmNiZTM4Y2Q1MTAyNTdlNDI3IiwidXNlcl9pZCI6NDJ9.NrMMLE8NVWyh9Os8lEIw62QNi3mh2M7WNUVcU4OZWeI";

    #[test]
    fn decodes_tokens_issued_by_django() {
        let django_keys = JwtKeys::from_secret("django-test-secret").unwrap();

        let claims = decode_token(DJANGO_ACCESS_TOKEN, &django_keys).unwrap();

        assert_eq!(claims.user_id, 42);
        assert_eq!(claims.token_type, TokenType::Access);
    }

    #[test]
    fn rejects_tokens_signed_with_another_secret() {
        let keys_a = JwtKeys::from_secret("secret-a").unwrap();
        let keys_b = JwtKeys::from_secret("secret-b").unwrap();

        let token = issue_token(1, TokenType::Access, &keys_a).unwrap();

        assert!(decode_token(&token, &keys_b).is_err());
    }

    #[test]
    fn rejects_expired_tokens() {
        let expired = Claims {
            token_type: TokenType::Access,
            exp: jsonwebtoken::get_current_timestamp() - 1,
            iat: 0,
            jti: "x".into(),
            user_id: 1,
        };
        let keys = JwtKeys::from_secret("secret").unwrap();

        let token =
            jsonwebtoken::encode(&Header::new(Algorithm::HS256), &expired, &keys.encoding).unwrap();

        assert!(decode_token(&token, &keys).is_err());
    }
}
