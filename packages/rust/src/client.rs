//! HTTP client for the Webcrawl API.

use crate::error::WebcrawlError;
use crate::types::{
    build_search_body, builtin_targets, clamp_max_pages, ApiResponse, CrawlParams, ExtractParams,
    MapParams, MonitorParams, MonitorResponse, MonitorUpdateParams, ParseParams, ParseResponse,
    RerankParams, ScrapeParams, SearchParams, SearchResponse,
};
use reqwest::{Client, Method};
use serde::de::DeserializeOwned;
use serde_json::Value;
use std::time::Duration;
use url::Url;

/// Default API origin (matches TypeScript and Python SDKs).
pub const DEFAULT_BASE_URL: &str = "https://webcrawl.app";

/// Default per-request timeout in seconds.
pub const DEFAULT_TIMEOUT_SECS: u64 = 60;

/// Default `User-Agent` header value.
pub const DEFAULT_USER_AGENT: &str = "webcrawl-rust/0.1.0";

/// Official Webcrawl HTTP client.
///
/// # Examples
///
/// ```no_run
/// use webcrawl::{ScrapeFormat, ScrapeParams, WebcrawlClient};
///
/// # async fn example() -> Result<(), webcrawl::WebcrawlError> {
/// let client = WebcrawlClient::new("wc_live_...")?;
/// let page = client
///     .scrape(ScrapeParams::new("https://example.com").formats(vec![ScrapeFormat::Markdown]))
///     .await?;
/// println!("{:?}", page.markdown);
/// # Ok(())
/// # }
/// ```
#[derive(Debug, Clone)]
pub struct WebcrawlClient {
    http: Client,
    api_key: Option<String>,
    base_url: String,
    timeout: Duration,
    user_agent: String,
    timezone: Option<String>,
}

impl WebcrawlClient {
    /// Create a client with the given API key and default settings.
    ///
    /// # Errors
    ///
    /// Returns [`WebcrawlError::MissingApiKey`] when `api_key` is empty after trim.
    pub fn new(api_key: impl Into<String>) -> Result<Self, WebcrawlError> {
        let key = api_key.into();
        let trimmed = key.trim();
        if trimmed.is_empty() {
            return Err(WebcrawlError::MissingApiKey);
        }
        Self::builder().api_key(trimmed).build()
    }

    /// Create a client from environment variables.
    ///
    /// Reads `WEBCRAWL_API_KEY` (required) and optional `WEBCRAWL_BASE_URL`
    /// (falls back to `WEBCRAWL_URL`, then [`DEFAULT_BASE_URL`]).
    ///
    /// # Errors
    ///
    /// Returns [`WebcrawlError::MissingApiKey`] when the key env var is unset or empty.
    ///
    /// # Examples
    ///
    /// ```no_run
    /// use webcrawl::WebcrawlClient;
    ///
    /// # fn example() -> Result<(), webcrawl::WebcrawlError> {
    /// let client = WebcrawlClient::from_env()?;
    /// # let _ = client;
    /// # Ok(())
    /// # }
    /// ```
    pub fn from_env() -> Result<Self, WebcrawlError> {
        let api_key = std::env::var("WEBCRAWL_API_KEY")
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .ok_or(WebcrawlError::MissingApiKey)?;

        let base_url = std::env::var("WEBCRAWL_BASE_URL")
            .ok()
            .or_else(|| std::env::var("WEBCRAWL_URL").ok())
            .map(|s| s.trim().trim_end_matches('/').to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| DEFAULT_BASE_URL.to_string());

        Self::builder().api_key(api_key).base_url(base_url).build()
    }

    /// Start a [`WebcrawlClientBuilder`].
    pub fn builder() -> WebcrawlClientBuilder {
        WebcrawlClientBuilder::default()
    }

    /// Resolved base URL (no trailing slash).
    pub fn base_url(&self) -> &str {
        &self.base_url
    }

    /// API key when configured.
    pub fn api_key(&self) -> Option<&str> {
        self.api_key.as_deref()
    }

    /// Low-level JSON request helper.
    pub async fn request<T: DeserializeOwned>(
        &self,
        method: Method,
        path: &str,
        body: Option<&Value>,
    ) -> Result<T, WebcrawlError> {
        let url = format!("{}{}", self.base_url, path);
        Url::parse(&url).map_err(|e| WebcrawlError::InvalidUrl(e.to_string()))?;

        let mut req = self
            .http
            .request(method, &url)
            .header("accept", "application/json")
            .header("user-agent", &self.user_agent)
            .timeout(self.timeout);

        if let Some(ref key) = self.api_key {
            req = req.header("authorization", format!("Bearer {key}"));
        }
        if let Some(ref tz) = self.timezone {
            req = req.header("x-user-timezone", tz);
        }
        if let Some(body) = body {
            req = req.header("content-type", "application/json").json(body);
        }

        let response = req
            .send()
            .await
            .map_err(|e| map_reqwest_error(e, path, self.timeout))?;

        let status = response.status();
        let retry_after = parse_retry_after(response.headers().get("retry-after"));
        let text = response
            .text()
            .await
            .map_err(|e| WebcrawlError::Network(e.to_string()))?;

        let json: Value = if text.is_empty() {
            Value::Object(Default::default())
        } else {
            match serde_json::from_str(&text) {
                Ok(v) => v,
                Err(_) => {
                    serde_json::json!({ "error": text.chars().take(300).collect::<String>() })
                }
            }
        };

        if !status.is_success() {
            let message = json
                .get("error")
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));
            return Err(WebcrawlError::from_status(
                status.as_u16(),
                message,
                retry_after,
                Some(json),
            ));
        }

        serde_json::from_value(json).map_err(|e| WebcrawlError::Deserialize(e.to_string()))
    }

    /// `POST /v1/search`
    pub async fn search(&self, params: SearchParams) -> Result<SearchResponse, WebcrawlError> {
        let body = build_search_body(&params);
        self.request(Method::POST, "/v1/search", Some(&body)).await
    }

    /// `POST /v1/scrape`
    pub async fn scrape(&self, params: ScrapeParams) -> Result<ApiResponse, WebcrawlError> {
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        self.request(Method::POST, "/v1/scrape", Some(&body)).await
    }

    /// `POST /v1/parse`
    ///
    /// Requires at least one of `url` or `base64` (use [`ParseParams::from_bytes`] for raw bytes).
    pub async fn parse(&self, params: ParseParams) -> Result<ParseResponse, WebcrawlError> {
        if params.url.is_none() && params.base64.is_none() {
            return Err(WebcrawlError::BadRequest(
                "parse needs `url`, `bytes` or `base64`".into(),
            ));
        }
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        self.request(Method::POST, "/v1/parse", Some(&body)).await
    }

    /// `GET /v1/runs/:id`
    pub async fn run(&self, run_id: &str) -> Result<ApiResponse, WebcrawlError> {
        let path = format!("/v1/runs/{}", encode_path_segment(run_id));
        self.request(Method::GET, &path, None).await
    }

    /// Poll `GET /v1/runs/:id` until the job finishes or `timeout` elapses.
    pub async fn wait_for_run(
        &self,
        run_id: &str,
        poll_interval: Duration,
        timeout: Duration,
    ) -> Result<ApiResponse, WebcrawlError> {
        let deadline = std::time::Instant::now() + timeout;
        let terminal = ["completed", "succeeded", "failed", "error", "cancelled"];
        loop {
            let result = self.run(run_id).await?;
            let status = result.status.as_deref().unwrap_or("").to_ascii_lowercase();
            if terminal.iter().any(|t| *t == status) || result.result.is_some() {
                return Ok(result);
            }
            if std::time::Instant::now() >= deadline {
                return Err(WebcrawlError::Timeout(format!(
                    "Timed out waiting for run {run_id} after {}s",
                    timeout.as_secs()
                )));
            }
            // Short poll sleeps; std sleep keeps tokio out of the published crate deps.
            std::thread::sleep(poll_interval);
        }
    }

    /// `POST /v1/map`
    pub async fn map(&self, params: MapParams) -> Result<ApiResponse, WebcrawlError> {
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        self.request(Method::POST, "/v1/map", Some(&body)).await
    }

    /// `POST /v1/crawl` (`maxPages` clamped to 1..=25).
    pub async fn crawl(&self, mut params: CrawlParams) -> Result<ApiResponse, WebcrawlError> {
        params.max_pages = clamp_max_pages(params.max_pages);
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        self.request(Method::POST, "/v1/crawl", Some(&body)).await
    }

    /// `POST /v1/extract`
    pub async fn extract(&self, params: ExtractParams) -> Result<ApiResponse, WebcrawlError> {
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        self.request(Method::POST, "/v1/extract", Some(&body)).await
    }

    /// `POST /v1/rerank`
    pub async fn rerank(&self, params: RerankParams) -> Result<ApiResponse, WebcrawlError> {
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        self.request(Method::POST, "/v1/rerank", Some(&body)).await
    }

    /// `GET /v1/search/categories`
    pub async fn categories(&self) -> Result<ApiResponse, WebcrawlError> {
        self.request(Method::GET, "/v1/search/categories", None)
            .await
    }

    /// `GET /v1/targets`, falling back to built-in descriptors on 404/405.
    pub async fn targets(&self) -> Result<ApiResponse, WebcrawlError> {
        match self
            .request::<ApiResponse>(Method::GET, "/v1/targets", None)
            .await
        {
            Ok(res) => Ok(res),
            Err(WebcrawlError::Api { status, .. }) if status == 404 || status == 405 => {
                let targets = builtin_targets();
                let count = targets.len();
                Ok(ApiResponse {
                    success: Some(true),
                    extra: [
                        ("count".into(), Value::from(count)),
                        ("targets".into(), Value::Array(targets)),
                    ]
                    .into_iter()
                    .collect(),
                    ..Default::default()
                })
            }
            Err(e) => Err(e),
        }
    }

    /// `GET /v1/account/usage`
    pub async fn usage(&self) -> Result<ApiResponse, WebcrawlError> {
        self.request(Method::GET, "/v1/account/usage", None).await
    }

    /// `GET /v1/monitors`
    pub async fn monitors(&self) -> Result<MonitorResponse, WebcrawlError> {
        self.request(Method::GET, "/v1/monitors", None).await
    }

    /// `GET /v1/monitors/:id`
    pub async fn get_monitor(&self, id: &str) -> Result<MonitorResponse, WebcrawlError> {
        let path = format!("/v1/monitors/{}", encode_path_segment(id));
        self.request(Method::GET, &path, None).await
    }

    /// `POST /v1/monitors`
    pub async fn create_monitor(
        &self,
        mut params: MonitorParams,
    ) -> Result<MonitorResponse, WebcrawlError> {
        let primary = params
            .url
            .clone()
            .or_else(|| params.urls.as_ref().and_then(|u| u.first().cloned()));
        let Some(primary) = primary else {
            return Err(WebcrawlError::BadRequest(
                "create_monitor requires `url` or non-empty `urls`".into(),
            ));
        };
        params.url = Some(primary);
        params.max_pages = clamp_max_pages(params.max_pages);
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        self.request(Method::POST, "/v1/monitors", Some(&body))
            .await
    }

    /// `POST /v1/monitors/:id/check`
    pub async fn check_monitor(&self, id: &str) -> Result<MonitorResponse, WebcrawlError> {
        let path = format!("/v1/monitors/{}/check", encode_path_segment(id));
        let body = Value::Object(Default::default());
        self.request(Method::POST, &path, Some(&body)).await
    }

    /// `PATCH /v1/monitors/:id`
    pub async fn update_monitor(
        &self,
        mut params: MonitorUpdateParams,
    ) -> Result<MonitorResponse, WebcrawlError> {
        if params.id.trim().is_empty() {
            return Err(WebcrawlError::BadRequest(
                "update_monitor requires `id`".into(),
            ));
        }
        params.max_pages = clamp_max_pages(params.max_pages);
        let id = params.id.clone();
        let body =
            serde_json::to_value(&params).map_err(|e| WebcrawlError::Deserialize(e.to_string()))?;
        let path = format!("/v1/monitors/{}", encode_path_segment(&id));
        self.request(Method::PATCH, &path, Some(&body)).await
    }

    /// `DELETE /v1/monitors/:id`
    pub async fn delete_monitor(&self, id: &str) -> Result<MonitorResponse, WebcrawlError> {
        if id.trim().is_empty() {
            return Err(WebcrawlError::BadRequest(
                "delete_monitor requires `id`".into(),
            ));
        }
        let path = format!("/v1/monitors/{}", encode_path_segment(id));
        self.request(Method::DELETE, &path, None).await
    }

    /// `POST /v1/auth/otp/send`
    pub async fn send_otp(&self, email: &str) -> Result<ApiResponse, WebcrawlError> {
        let body = serde_json::json!({ "email": email.trim() });
        self.request(Method::POST, "/v1/auth/otp/send", Some(&body))
            .await
    }

    /// `POST /v1/auth/otp/verify`
    ///
    /// When the response includes a session token but no API key, this helper
    /// creates a key via `POST /v1/account/keys` (matching the Python SDK).
    pub async fn verify_otp(
        &self,
        email: &str,
        code: &str,
        name: Option<&str>,
    ) -> Result<ApiResponse, WebcrawlError> {
        let mut body = serde_json::json!({
            "email": email.trim(),
            "code": code.trim(),
        });
        if let Some(name) = name.map(str::trim).filter(|s| !s.is_empty()) {
            body["name"] = Value::String(name.to_string());
        }

        let mut res: ApiResponse = self
            .request(Method::POST, "/v1/auth/otp/verify", Some(&body))
            .await?;

        let session = res
            .extra
            .get("sessionToken")
            .and_then(|v| v.as_str())
            .map(str::to_string);
        let has_api_key = res.extra.get("apiKey").and_then(|v| v.as_str()).is_some();

        if res.success == Some(true) && !has_api_key {
            if let Some(session) = session {
                match Self::builder()
                    .api_key(&session)
                    .base_url(&self.base_url)
                    .user_agent(&self.user_agent)
                    .timeout(self.timeout)
                    .build()
                {
                    Ok(session_client) => {
                        let key_body = serde_json::json!({ "name": "Rust SDK API Key" });
                        match session_client
                            .request::<Value>(Method::POST, "/v1/account/keys", Some(&key_body))
                            .await
                        {
                            Ok(key_res) => {
                                if let Some(api_key) = key_res.get("apiKey").cloned() {
                                    res.extra.insert("apiKey".into(), api_key);
                                } else {
                                    res.extra.insert("apiKey".into(), Value::String(session));
                                }
                            }
                            Err(_) => {
                                res.extra.insert("apiKey".into(), Value::String(session));
                            }
                        }
                    }
                    Err(_) => {
                        res.extra.insert("apiKey".into(), Value::String(session));
                    }
                }
            }
        }

        Ok(res)
    }

    /// `GET /v1/auth/me`
    pub async fn me(&self) -> Result<ApiResponse, WebcrawlError> {
        self.request(Method::GET, "/v1/auth/me", None).await
    }
}

/// Builder for [`WebcrawlClient`].
#[derive(Debug, Default)]
pub struct WebcrawlClientBuilder {
    api_key: Option<String>,
    base_url: Option<String>,
    timeout: Option<Duration>,
    user_agent: Option<String>,
    timezone: Option<String>,
    http: Option<Client>,
}

impl WebcrawlClientBuilder {
    /// Set the API key (sent as `Authorization: Bearer ...`).
    pub fn api_key(mut self, api_key: impl Into<String>) -> Self {
        let key = api_key.into();
        self.api_key = if key.trim().is_empty() {
            None
        } else {
            Some(key.trim().to_string())
        };
        self
    }

    /// Override the API base URL (trailing slashes are stripped).
    pub fn base_url(mut self, base_url: impl Into<String>) -> Self {
        self.base_url = Some(base_url.into().trim().trim_end_matches('/').to_string());
        self
    }

    /// Per-request timeout (default 60s).
    pub fn timeout(mut self, timeout: Duration) -> Self {
        self.timeout = Some(timeout);
        self
    }

    /// Override the `User-Agent` header.
    pub fn user_agent(mut self, user_agent: impl Into<String>) -> Self {
        self.user_agent = Some(user_agent.into());
        self
    }

    /// IANA timezone sent as `X-User-Timezone`.
    pub fn timezone(mut self, timezone: impl Into<String>) -> Self {
        self.timezone = Some(timezone.into());
        self
    }

    /// Provide a custom [`reqwest::Client`].
    pub fn http_client(mut self, client: Client) -> Self {
        self.http = Some(client);
        self
    }

    /// Build the client.
    ///
    /// # Errors
    ///
    /// Returns a network error if the underlying `reqwest` client cannot be built.
    pub fn build(self) -> Result<WebcrawlClient, WebcrawlError> {
        let timeout = self
            .timeout
            .unwrap_or(Duration::from_secs(DEFAULT_TIMEOUT_SECS));
        let user_agent = self
            .user_agent
            .unwrap_or_else(|| DEFAULT_USER_AGENT.to_string());
        let http = match self.http {
            Some(c) => c,
            None => Client::builder()
                .timeout(timeout)
                .user_agent(&user_agent)
                .build()
                .map_err(|e| WebcrawlError::Network(e.to_string()))?,
        };

        Ok(WebcrawlClient {
            http,
            api_key: self.api_key,
            base_url: self
                .base_url
                .unwrap_or_else(|| DEFAULT_BASE_URL.to_string()),
            timeout,
            user_agent,
            timezone: self.timezone,
        })
    }
}

fn encode_path_segment(value: &str) -> String {
    // Match Python `urllib.parse.quote(value, safe="")` / JS `encodeURIComponent`.
    let mut out = String::with_capacity(value.len() * 3);
    for b in value.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push('%');
                out.push(char::from(hex(b >> 4)));
                out.push(char::from(hex(b & 0xf)));
            }
        }
    }
    out
}

fn hex(n: u8) -> u8 {
    b"0123456789ABCDEF"[n as usize]
}

fn parse_retry_after(header: Option<&reqwest::header::HeaderValue>) -> Option<u64> {
    let raw = header?.to_str().ok()?;
    let parsed: f64 = raw.parse().ok()?;
    if parsed > 0.0 {
        Some(parsed.ceil() as u64)
    } else {
        None
    }
}

fn map_reqwest_error(err: reqwest::Error, path: &str, timeout: Duration) -> WebcrawlError {
    if err.is_timeout() {
        return WebcrawlError::Timeout(format!(
            "Request to {path} timed out after {}ms",
            timeout.as_millis()
        ));
    }
    WebcrawlError::Network(err.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encode_path_encodes_slash() {
        assert_eq!(encode_path_segment("a/b"), "a%2Fb");
    }

    #[test]
    fn new_rejects_empty_key() {
        assert!(matches!(
            WebcrawlClient::new("  "),
            Err(WebcrawlError::MissingApiKey)
        ));
    }

    #[test]
    fn builder_strips_trailing_slash() {
        let c = WebcrawlClient::builder()
            .base_url("https://example.test///")
            .build()
            .unwrap();
        assert_eq!(c.base_url(), "https://example.test");
    }
}
