//! Field checks for request bodies, with DRF's messages so the frontend sees the
//! same errors it did with Django.
//!
//! Request structs use `Option` fields so a missing field becomes a field error
//! instead of a body rejection. Each check records an error exactly when it returns
//! `None`, so a handler can destructure all results and fall back to the collected
//! errors when any of them is missing.

use crate::error::FieldErrors;

const REQUIRED: &str = "This field is required.";

pub fn required<T>(errors: &mut FieldErrors, field: &'static str, value: Option<T>) -> Option<T> {
    if value.is_none() {
        add_error(errors, field, REQUIRED.to_string());
    }
    value
}

/// A required, non-blank string of at most `max_chars` characters.
pub fn required_text(
    errors: &mut FieldErrors,
    field: &'static str,
    value: Option<String>,
    max_chars: usize,
) -> Option<String> {
    let value = required(errors, field, value)?;

    if value.trim().is_empty() {
        add_error(errors, field, "This field may not be blank.".to_string());
        return None;
    }
    if value.chars().count() > max_chars {
        add_error(errors, field, too_long_message(max_chars));
        return None;
    }
    Some(value)
}

/// An optional string of at most `max_chars` characters; blank is allowed.
pub fn optional_text(
    errors: &mut FieldErrors,
    field: &'static str,
    value: Option<String>,
    max_chars: usize,
) -> Option<Option<String>> {
    match value {
        Some(text) if text.chars().count() > max_chars => {
            add_error(errors, field, too_long_message(max_chars));
            None
        }
        value => Some(value),
    }
}

pub fn add_error(errors: &mut FieldErrors, field: &'static str, message: String) {
    errors.entry(field).or_default().push(message);
}

fn too_long_message(max_chars: usize) -> String {
    format!("Ensure this field has no more than {max_chars} characters.")
}
