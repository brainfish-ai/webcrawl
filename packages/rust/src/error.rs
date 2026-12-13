//! Typed errors for the Webcrawl Rust SDK.

use thiserror::Error;

/// Error kinds that mirror the TypeScript and Python SDKs.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WebcrawlErrorKind {
    /// Missing or invalid API key (HTTP 401/403).
    Auth,
    /// Out of credits (HTTP 402).
    Credits,
    /// Rate limited (HTTP 429).
    RateLimit,
    /// Invalid request (HTTP 4xx other than auth/credits/rate-limit/not-found).
    BadRequest,
    /// Resource not found (HTTP 404).
    NotFound,
    /// Upstream server failure (HTTP 5xx).
    Server,
    /// Transport failure before an HTTP response.
    Network,
    /// Request timed out.
    Timeout,
    /// Local configuration / validation failure (missing API key, empty input).
    Config,
    /// Response body could not be deserialized.
    Deserialize,
}

impl WebcrawlErrorKind {
    /// Map an HTTP status code to a [`WebcrawlErrorKind`].
    pub fn for_status(status: u16) -> Self {
        match status {
            401 | 403 => Self::Auth,
            402 => Self::Credits,
            429 => Self::RateLimit,
            404 => Self::NotFound,
            s if s >= 500 => Self::Server,
            _ => Self::BadRequest,
        }
    }
}

/// All failures raised by the Webcrawl SDK.
#[derive(Debug, Error)]
pub enum WebcrawlError {
    /// `WEBCRAWL_API_KEY` was required but missing or empty.
    #[error("missing API key: set WEBCRAWL_API_KEY or pass an api_key to WebcrawlClient::new")]
    MissingApiKey,

    /// A request parameter failed local validation.
    #[error("{0}")]
    BadRequest(String),

    /// The HTTP transport failed before a response was received.
    #[error("network error: {0}")]
    Network(String),

    /// The request timed out.
    #[error("{0}")]
    Timeout(String),

    /// The API returned a non-success HTTP status.
    #[error("API error (HTTP {status}): {message}")]
    Api {
        /// HTTP status code.
        status: u16,
        /// Error message from the response body or a fallback.
        message: String,
        /// Error kind derived from the status code.
        kind: WebcrawlErrorKind,
        /// Seconds to wait before retrying, from `Retry-After` on 429.
        retry_after: Option<u64>,
        /// Parsed response body when available.
        body: Option<serde_json::Value>,
    },

    /// The response body could not be deserialized as JSON.
    #[error("failed to deserialize response: {0}")]
    Deserialize(String),

    /// Building the request URL failed.
    #[error("invalid URL: {0}")]
    InvalidUrl(String),
}

impl WebcrawlError {
    /// Error kind for matching and messaging.
    pub fn kind(&self) -> WebcrawlErrorKind {
        match self {
            Self::MissingApiKey => WebcrawlErrorKind::Config,
            Self::BadRequest(_) => WebcrawlErrorKind::BadRequest,
            Self::Network(_) => WebcrawlErrorKind::Network,
            Self::Timeout(_) => WebcrawlErrorKind::Timeout,
            Self::Api { kind, .. } => *kind,
            Self::Deserialize(_) => WebcrawlErrorKind::Deserialize,
            Self::InvalidUrl(_) => WebcrawlErrorKind::BadRequest,
        }
    }

    /// HTTP status when this error came from an API response.
    pub fn status(&self) -> Option<u16> {
        match self {
            Self::Api { status, .. } => Some(*status),
            _ => None,
        }
    }

    /// `Retry-After` seconds when present (typically on 429).
    pub fn retry_after(&self) -> Option<u64> {
        match self {
            Self::Api { retry_after, .. } => *retry_after,
            _ => None,
        }
    }

    /// Build an API error from an HTTP status and optional JSON body.
    pub fn from_status(
        status: u16,
        message: impl Into<String>,
        retry_after: Option<u64>,
        body: Option<serde_json::Value>,
    ) -> Self {
        Self::Api {
            status,
            message: message.into(),
            kind: WebcrawlErrorKind::for_status(status),
            retry_after,
            body,
        }
    }
}

/// One actionable sentence for people reading the error.
pub fn describe_error(err: &WebcrawlError, base_url: &str) -> String {
    match err.kind() {
        WebcrawlErrorKind::Auth | WebcrawlErrorKind::Config
            if matches!(err, WebcrawlError::MissingApiKey) =>
        {
            "Your API key is missing or invalid. Set WEBCRAWL_API_KEY.".to_string()
        }
        WebcrawlErrorKind::Auth => {
            "Your API key is missing or invalid. Set WEBCRAWL_API_KEY.".to_string()
        }
        WebcrawlErrorKind::Credits => {
            format!("You are out of credits. Add more at {base_url}/account.")
        }
        WebcrawlErrorKind::RateLimit => match err.retry_after() {
            Some(s) => format!("Rate limited. Retry in {s}s."),
            None => "Rate limited. Wait a moment and retry.".to_string(),
        },
        WebcrawlErrorKind::Timeout => {
            "The request timed out. Try again, or narrow the request.".to_string()
        }
        WebcrawlErrorKind::Network => {
            format!("Could not reach {base_url}. Check your connection or WEBCRAWL_BASE_URL.")
        }
        _ => err.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kind_for_status_matches_other_sdks() {
        assert_eq!(WebcrawlErrorKind::for_status(401), WebcrawlErrorKind::Auth);
        assert_eq!(WebcrawlErrorKind::for_status(403), WebcrawlErrorKind::Auth);
        assert_eq!(
            WebcrawlErrorKind::for_status(402),
            WebcrawlErrorKind::Credits
        );
        assert_eq!(
            WebcrawlErrorKind::for_status(429),
            WebcrawlErrorKind::RateLimit
        );
        assert_eq!(
            WebcrawlErrorKind::for_status(404),
            WebcrawlErrorKind::NotFound
        );
        assert_eq!(
            WebcrawlErrorKind::for_status(500),
            WebcrawlErrorKind::Server
        );
        assert_eq!(
            WebcrawlErrorKind::for_status(400),
            WebcrawlErrorKind::BadRequest
        );
    }

    #[test]
    fn describe_error_rate_limit_includes_retry() {
        let err = WebcrawlError::from_status(429, "slow down", Some(3), None);
        assert!(describe_error(&err, "https://webcrawl.app").contains("3s"));
    }
}
