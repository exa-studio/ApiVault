//! Verification of the Google ID token the frontend receives from Google Sign-In.

use jsonwebtoken::jwk::JwkSet;
use jsonwebtoken::{Algorithm, DecodingKey, Validation};
use serde::Deserialize;

use crate::error::AppError;

const GOOGLE_CERTS_URL: &str = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS: [&str; 2] = ["accounts.google.com", "https://accounts.google.com"];
const INVALID_GOOGLE_TOKEN: &str = "The token is invalid or expired. Please login again.";

/// The identity Google vouches for. `name` and `email` are required because the
/// account is looked up by email and the username is derived from the name.
pub struct GoogleProfile {
    pub email: String,
    pub name: String,
    pub picture: Option<String>,
}

#[derive(Deserialize)]
struct GoogleIdClaims {
    email: Option<String>,
    email_verified: Option<bool>,
    name: Option<String>,
    picture: Option<String>,
}

/// Checks signature, expiry, issuer and audience of a Google ID token.
///
/// Google rotates its signing keys, so the current set is fetched on every login:
/// logins are rare enough that caching would only add an invalidation problem.
pub async fn verify_id_token(
    http: &reqwest::Client,
    id_token: &str,
    client_id: &str,
) -> Result<GoogleProfile, AppError> {
    let header = jsonwebtoken::decode_header(id_token)
        .map_err(|_| AppError::BadRequest(INVALID_GOOGLE_TOKEN))?;
    let Some(key_id) = header.kid else {
        return Err(AppError::BadRequest(INVALID_GOOGLE_TOKEN));
    };

    let google_keys: JwkSet = http
        .get(GOOGLE_CERTS_URL)
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    let Some(signing_key) = google_keys.find(&key_id) else {
        return Err(AppError::BadRequest(INVALID_GOOGLE_TOKEN));
    };
    let decoding_key = DecodingKey::from_jwk(signing_key)
        .map_err(|_| AppError::BadRequest(INVALID_GOOGLE_TOKEN))?;

    let mut validation = Validation::new(Algorithm::RS256);
    validation.set_audience(&[client_id]);
    validation.set_issuer(&GOOGLE_ISSUERS);
    let claims = jsonwebtoken::decode::<GoogleIdClaims>(id_token, &decoding_key, &validation)
        .map_err(|_| AppError::BadRequest(INVALID_GOOGLE_TOKEN))?
        .claims;

    // Accounts are matched by email, so an unverified address would let anyone claim
    // the account of whoever owns that address.
    if claims.email_verified != Some(true) {
        return Err(AppError::BadRequest(
            "The Google account email is not verified.",
        ));
    }
    let (Some(email), Some(name)) = (claims.email, claims.name) else {
        return Err(AppError::BadRequest(
            "The Google token has no email or name.",
        ));
    };

    Ok(GoogleProfile {
        email,
        name,
        picture: claims.picture,
    })
}
