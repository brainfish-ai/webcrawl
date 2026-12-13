//! Request and response types for the Webcrawl HTTP API.
//!
//! Field names serialize with the same camelCase keys used by the TypeScript
//! and Python SDKs (`noCache`, `maxPages`, `includeDomains`, and so on).

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

/// Credit usage fields that may appear on any successful response.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CreditInfo {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub charged: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub used: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub remaining: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub limit: Option<f64>,
}

/// Loose envelope shared by most endpoints. Extra fields land in `extra`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
pub struct ApiResponse {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub success: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub credits: Option<CreditInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markdown: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub result: Option<Value>,
    #[serde(flatten)]
    pub extra: HashMap<String, Value>,
}

/// Output formats accepted by `POST /v1/scrape`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ScrapeFormat {
    Markdown,
    Links,
    Html,
}

/// Parameters for `POST /v1/scrape`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ScrapeParams {
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub formats: Option<Vec<ScrapeFormat>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub no_cache: Option<bool>,
}

impl ScrapeParams {
    /// Build scrape params for a URL.
    pub fn new(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            ..Default::default()
        }
    }

    /// Request one or more output formats.
    pub fn formats(mut self, formats: impl Into<Vec<ScrapeFormat>>) -> Self {
        self.formats = Some(formats.into());
        self
    }

    /// Bypass the scrape cache when `true`.
    pub fn no_cache(mut self, no_cache: bool) -> Self {
        self.no_cache = Some(no_cache);
        self
    }
}

/// OCR mode for `POST /v1/parse`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OcrMode {
    Auto,
    Force,
    Off,
}

/// Parameters for `POST /v1/parse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ParseParams {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub base64: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub file_name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content_type: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ocr: Option<OcrMode>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pages: Option<Vec<u32>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_ocr_pages: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub captions: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub describe_video: Option<bool>,
    #[serde(rename = "async", default, skip_serializing_if = "Option::is_none")]
    pub async_job: Option<bool>,
    #[serde(default, skip_serializing_if = "is_false_opt")]
    pub no_cache: Option<bool>,
}

fn is_false_opt(v: &Option<bool>) -> bool {
    !matches!(v, Some(true))
}

impl ParseParams {
    /// Parse a remote file URL.
    pub fn from_url(url: impl Into<String>) -> Self {
        Self {
            url: Some(url.into()),
            ..Default::default()
        }
    }

    /// Parse raw bytes (encoded as base64 in the JSON body).
    pub fn from_bytes(bytes: &[u8]) -> Self {
        Self {
            base64: Some(base64_encode(bytes)),
            ..Default::default()
        }
    }

    /// Parse a pre-encoded base64 payload.
    pub fn from_base64(base64: impl Into<String>) -> Self {
        Self {
            base64: Some(base64.into()),
            ..Default::default()
        }
    }

    pub fn file_name(mut self, name: impl Into<String>) -> Self {
        self.file_name = Some(name.into());
        self
    }

    pub fn content_type(mut self, ct: impl Into<String>) -> Self {
        self.content_type = Some(ct.into());
        self
    }

    pub fn ocr(mut self, ocr: OcrMode) -> Self {
        self.ocr = Some(ocr);
        self
    }

    pub fn pages(mut self, pages: impl Into<Vec<u32>>) -> Self {
        self.pages = Some(pages.into());
        self
    }

    pub fn max_ocr_pages(mut self, n: u32) -> Self {
        self.max_ocr_pages = Some(n);
        self
    }

    pub fn language(mut self, language: impl Into<String>) -> Self {
        self.language = Some(language.into());
        self
    }

    pub fn captions(mut self, captions: impl Into<String>) -> Self {
        self.captions = Some(captions.into());
        self
    }

    pub fn describe_video(mut self, describe: bool) -> Self {
        self.describe_video = Some(describe);
        self
    }

    pub fn async_job(mut self, async_job: bool) -> Self {
        self.async_job = Some(async_job);
        self
    }

    pub fn no_cache(mut self, no_cache: bool) -> Self {
        self.no_cache = if no_cache { Some(true) } else { None };
        self
    }
}

fn base64_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    let mut i = 0;
    while i + 3 <= bytes.len() {
        let n = ((bytes[i] as u32) << 16) | ((bytes[i + 1] as u32) << 8) | (bytes[i + 2] as u32);
        out.push(TABLE[((n >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3F) as usize] as char);
        out.push(TABLE[((n >> 6) & 0x3F) as usize] as char);
        out.push(TABLE[(n & 0x3F) as usize] as char);
        i += 3;
    }
    match bytes.len() - i {
        1 => {
            let n = (bytes[i] as u32) << 16;
            out.push(TABLE[((n >> 18) & 0x3F) as usize] as char);
            out.push(TABLE[((n >> 12) & 0x3F) as usize] as char);
            out.push('=');
            out.push('=');
        }
        2 => {
            let n = ((bytes[i] as u32) << 16) | ((bytes[i + 1] as u32) << 8);
            out.push(TABLE[((n >> 18) & 0x3F) as usize] as char);
            out.push(TABLE[((n >> 12) & 0x3F) as usize] as char);
            out.push(TABLE[((n >> 6) & 0x3F) as usize] as char);
            out.push('=');
        }
        _ => {}
    }
    out
}

/// Parse metadata nested under `metadata.parse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ParseMetadata {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub kind: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub method: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pages: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pages_ocr: Option<Vec<u32>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub duration_seconds: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub warnings: Option<Vec<String>>,
    #[serde(flatten)]
    pub extra: HashMap<String, Value>,
}

/// Response from `POST /v1/parse`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ParseResponse {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub success: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markdown: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status_url: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub credits: Option<CreditInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub metadata: Option<Value>,
    #[serde(flatten)]
    pub extra: HashMap<String, Value>,
}

/// Parameters for `POST /v1/search`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchParams {
    pub query: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subcategory: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub limit: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub country: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub city: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timezone: Option<String>,
    /// Time filter, e.g. `qdr:w`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tbs: Option<String>,
    /// Restrict to these domains (sent as `filters.sites`).
    #[serde(skip_serializing)]
    pub sites: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub include_domains: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub exclude_domains: Option<Vec<String>>,
    /// When true, request markdown scrape options on results.
    #[serde(skip_serializing)]
    pub scrape_content: Option<bool>,
}

impl SearchParams {
    pub fn new(query: impl Into<String>) -> Self {
        Self {
            query: query.into(),
            ..Default::default()
        }
    }

    pub fn category(mut self, category: impl Into<String>) -> Self {
        self.category = Some(category.into());
        self
    }

    pub fn subcategory(mut self, subcategory: impl Into<String>) -> Self {
        self.subcategory = Some(subcategory.into());
        self
    }

    pub fn limit(mut self, limit: u32) -> Self {
        self.limit = Some(limit);
        self
    }

    pub fn country(mut self, country: impl Into<String>) -> Self {
        self.country = Some(country.into());
        self
    }

    pub fn region(mut self, region: impl Into<String>) -> Self {
        self.region = Some(region.into());
        self
    }

    pub fn city(mut self, city: impl Into<String>) -> Self {
        self.city = Some(city.into());
        self
    }

    pub fn timezone(mut self, timezone: impl Into<String>) -> Self {
        self.timezone = Some(timezone.into());
        self
    }

    pub fn tbs(mut self, tbs: impl Into<String>) -> Self {
        self.tbs = Some(tbs.into());
        self
    }

    pub fn sites(mut self, sites: impl Into<Vec<String>>) -> Self {
        self.sites = Some(sites.into());
        self
    }

    pub fn include_domains(mut self, domains: impl Into<Vec<String>>) -> Self {
        self.include_domains = Some(domains.into());
        self
    }

    pub fn exclude_domains(mut self, domains: impl Into<Vec<String>>) -> Self {
        self.exclude_domains = Some(domains.into());
        self
    }

    pub fn scrape_content(mut self, scrape: bool) -> Self {
        self.scrape_content = Some(scrape);
        self
    }
}

/// A single search hit.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markdown: Option<String>,
    #[serde(flatten)]
    pub extra: HashMap<String, Value>,
}

/// Response from `POST /v1/search`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchResponse {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub success: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub results: Option<Vec<SearchResult>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub offers: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub products: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub listings: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub flights: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hotels: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub businesses: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cves: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub credits: Option<CreditInfo>,
    #[serde(flatten)]
    pub extra: HashMap<String, Value>,
}

/// Parameters for `POST /v1/map`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MapParams {
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub limit: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub search: Option<String>,
}

impl MapParams {
    pub fn new(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            ..Default::default()
        }
    }

    pub fn limit(mut self, limit: u32) -> Self {
        self.limit = Some(limit);
        self
    }

    pub fn search(mut self, search: impl Into<String>) -> Self {
        self.search = Some(search.into());
        self
    }
}

/// Parameters for `POST /v1/crawl`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CrawlParams {
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub no_cache: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_pages: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub extract_structured: Option<bool>,
}

impl CrawlParams {
    pub fn new(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            ..Default::default()
        }
    }

    pub fn no_cache(mut self, no_cache: bool) -> Self {
        self.no_cache = Some(no_cache);
        self
    }

    pub fn max_pages(mut self, max_pages: u32) -> Self {
        self.max_pages = Some(max_pages);
        self
    }

    pub fn extract_structured(mut self, extract: bool) -> Self {
        self.extract_structured = Some(extract);
        self
    }
}

/// Parameters for `POST /v1/extract`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExtractParams {
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub prompt: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub schema: Option<Value>,
}

impl ExtractParams {
    pub fn new(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            ..Default::default()
        }
    }

    pub fn prompt(mut self, prompt: impl Into<String>) -> Self {
        self.prompt = Some(prompt.into());
        self
    }

    pub fn schema(mut self, schema: Value) -> Self {
        self.schema = Some(schema);
        self
    }
}

/// A document passed to `POST /v1/rerank` (string or structured object).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum RerankDocument {
    Text(String),
    Object {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        title: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        url: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        text: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        description: Option<String>,
    },
}

/// Parameters for `POST /v1/rerank`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RerankParams {
    pub query: String,
    pub documents: Vec<RerankDocument>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub top_k: Option<u32>,
}

impl RerankParams {
    pub fn new(query: impl Into<String>, documents: Vec<RerankDocument>) -> Self {
        Self {
            query: query.into(),
            documents,
            top_k: None,
        }
    }

    pub fn top_k(mut self, top_k: u32) -> Self {
        self.top_k = Some(top_k);
        self
    }
}

/// Watch scope for monitors.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MonitorScopeMode {
    Page,
    Urls,
    Site,
}

/// Parameters for `POST /v1/monitors`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MonitorParams {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub urls: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mode: Option<MonitorScopeMode>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_pages: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub interval_minutes: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub watch_for: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub condition: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notify_email: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub webhook_url: Option<String>,
}

impl MonitorParams {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn url(mut self, url: impl Into<String>) -> Self {
        self.url = Some(url.into());
        self
    }

    pub fn urls(mut self, urls: impl Into<Vec<String>>) -> Self {
        self.urls = Some(urls.into());
        self
    }

    pub fn mode(mut self, mode: MonitorScopeMode) -> Self {
        self.mode = Some(mode);
        self
    }

    pub fn max_pages(mut self, max_pages: u32) -> Self {
        self.max_pages = Some(max_pages);
        self
    }

    pub fn name(mut self, name: impl Into<String>) -> Self {
        self.name = Some(name.into());
        self
    }

    pub fn interval_minutes(mut self, minutes: u32) -> Self {
        self.interval_minutes = Some(minutes);
        self
    }

    pub fn watch_for(mut self, watch_for: impl Into<String>) -> Self {
        self.watch_for = Some(watch_for.into());
        self
    }

    pub fn condition_str(mut self, condition: impl Into<String>) -> Self {
        self.condition = Some(Value::String(condition.into()));
        self
    }

    pub fn condition_json(mut self, condition: Value) -> Self {
        self.condition = Some(condition);
        self
    }

    pub fn notify_email(mut self, notify: Value) -> Self {
        self.notify_email = Some(notify);
        self
    }

    pub fn webhook_url(mut self, url: impl Into<String>) -> Self {
        self.webhook_url = Some(url.into());
        self
    }
}

/// Parameters for `PATCH /v1/monitors/:id`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MonitorUpdateParams {
    #[serde(skip_serializing)]
    pub id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub interval_minutes: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub watch_for: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub condition: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notify_email: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub webhook_url: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub urls: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_pages: Option<u32>,
}

impl MonitorUpdateParams {
    pub fn new(id: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            ..Default::default()
        }
    }

    pub fn status(mut self, status: impl Into<String>) -> Self {
        self.status = Some(status.into());
        self
    }

    pub fn name(mut self, name: impl Into<String>) -> Self {
        self.name = Some(name.into());
        self
    }

    pub fn interval_minutes(mut self, minutes: u32) -> Self {
        self.interval_minutes = Some(minutes);
        self
    }

    pub fn watch_for(mut self, watch_for: impl Into<String>) -> Self {
        self.watch_for = Some(watch_for.into());
        self
    }

    pub fn condition_str(mut self, condition: impl Into<String>) -> Self {
        self.condition = Some(Value::String(condition.into()));
        self
    }

    pub fn notify_email(mut self, notify: Value) -> Self {
        self.notify_email = Some(notify);
        self
    }

    pub fn webhook_url(mut self, url: impl Into<String>) -> Self {
        self.webhook_url = Some(url.into());
        self
    }

    pub fn urls(mut self, urls: impl Into<Vec<String>>) -> Self {
        self.urls = Some(urls.into());
        self
    }

    pub fn max_pages(mut self, max_pages: u32) -> Self {
        self.max_pages = Some(max_pages);
        self
    }
}

/// A monitor record returned by monitor endpoints.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MonitorRecord {
    pub id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mode: Option<MonitorScopeMode>,
    #[serde(default)]
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub urls: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_pages: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub watch_for: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub condition: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notify_email: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub webhook_url: Option<String>,
    #[serde(default)]
    pub interval_minutes: u32,
    #[serde(default)]
    pub status: String,
    #[serde(flatten)]
    pub extra: HashMap<String, Value>,
}

/// Response from monitor endpoints.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MonitorResponse {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub success: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub monitor: Option<MonitorRecord>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub monitors: Option<Vec<MonitorRecord>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub initial_check: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub check: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notifications: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub deleted: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub credits: Option<CreditInfo>,
    #[serde(flatten)]
    pub extra: HashMap<String, Value>,
}

/// Built-in target descriptors used when `GET /v1/targets` is unavailable.
pub fn builtin_targets() -> Vec<Value> {
    vec![
        target(
            "llms-txt",
            "llms.txt & AI Documentation Indexes",
            "Structured sections, doc links, summaries, and full markdown manifest for LLM context ingestion",
            "Built-in zero-key markdown manifest parser",
        ),
        target(
            "github",
            "GitHub Repositories, Issues & Releases",
            "Repository metadata, stars/forks, topics, language, issue/PR threads, release notes, and README markdown",
            "Built-in zero-key HTML/JSON inspector",
        ),
        target(
            "arxiv",
            "ArXiv & Academic Research Papers",
            "Paper title, authors, abstract, primary subject, DOI, submission date, and direct PDF link",
            "Built-in ArXiv + OpenAlex paper search",
        ),
        target(
            "youtube-media",
            "YouTube Videos, Audio & Media Files",
            "Timestamped transcript Markdown, video title/channel/duration metadata, and spoken audio transcription",
            "Built-in zero-key YouTube caption extractor",
        ),
        target(
            "pdf-office",
            "PDFs & Office Documents (DOCX, XLSX, PPTX)",
            "Page-numbered Markdown, tables, native text extraction, automatic OCR on scanned pages",
            "Built-in PDF and Office parsers",
        ),
        target(
            "cve",
            "Security Advisories & CVEs (NVD / OSV / CISA KEV)",
            "Structured CVERecord with CVSS score, severity, CWEs, affected/fixed versions, and CISA KEV status",
            "Built-in live NVD + OSV + CISA KEV enrichment",
        ),
        target(
            "shopping",
            "Shopping & Multi-Retailer Product Offers",
            "AggregatedProduct & ProductOffer records with price, currency, stock availability, retailer, rating, and reviews",
            "Zero-key local HTML/JSON-LD product extractor",
        ),
        target(
            "travel",
            "Flights & Hotels",
            "Structured FlightOffer & HotelListing items with price, currency, airline/stops or star/guest rating",
            "Zero-key local search + schema.org extractor",
        ),
        target(
            "real-estate",
            "Real Estate & Local Business Listings",
            "PropertyListing & BusinessListing records with beds/baths, phone, address, rating, and hours",
            "Zero-key local extractor",
        ),
        target(
            "web",
            "Websites, Docs & Single-Page Apps (SPAs)",
            "Clean Markdown, title, metadata, canonical links, content hash, and evidence source tier",
            "Zero-key local fetcher or webcrawl.app cloud",
        ),
    ]
}

fn target(id: &str, name: &str, returns: &str, requirements: &str) -> Value {
    serde_json::json!({
        "id": id,
        "name": name,
        "returns": returns,
        "requirements": requirements,
    })
}

/// Clamp crawl / monitor `maxPages` to `1..=25`, matching the other SDKs.
pub fn clamp_max_pages(value: Option<u32>) -> Option<u32> {
    value.map(|v| v.clamp(1, 25))
}

/// Normalize academic category aliases the same way as the TS/Python clients.
pub fn normalize_academic_category(
    category: Option<&str>,
    subcategory: Option<&str>,
) -> Option<String> {
    let raw_cat = category.unwrap_or("").trim().to_ascii_lowercase();
    let raw_sub = subcategory.unwrap_or("").trim().to_ascii_lowercase();
    const ACADEMIC: &[&str] = &[
        "academic",
        "paper",
        "papers",
        "research",
        "arxiv",
        "scholar",
        "scholarly",
    ];
    const ACADEMIC_SUB: &[&str] = &["arxiv", "papers", "ml", "pubmed", "math"];
    if ACADEMIC.contains(&raw_cat.as_str()) || ACADEMIC_SUB.contains(&raw_sub.as_str()) {
        return Some("academic".to_string());
    }
    category.map(|s| s.to_string())
}

/// Build the JSON body for `POST /v1/search`, including `filters` / `scrapeOptions`.
pub fn build_search_body(params: &SearchParams) -> Value {
    let category =
        normalize_academic_category(params.category.as_deref(), params.subcategory.as_deref());

    let mut body = serde_json::Map::new();
    body.insert("query".into(), Value::String(params.query.clone()));
    if let Some(c) = category {
        body.insert("category".into(), Value::String(c));
    }
    if let Some(ref s) = params.subcategory {
        body.insert("subcategory".into(), Value::String(s.clone()));
    }
    if let Some(limit) = params.limit {
        body.insert("limit".into(), Value::from(limit));
    }
    if let Some(ref c) = params.country {
        body.insert("country".into(), Value::String(c.clone()));
    }
    if let Some(ref r) = params.region {
        body.insert("region".into(), Value::String(r.clone()));
    }
    if let Some(ref c) = params.city {
        body.insert("city".into(), Value::String(c.clone()));
    }
    if let Some(ref t) = params.timezone {
        body.insert("timezone".into(), Value::String(t.clone()));
    }
    if let Some(ref t) = params.tbs {
        body.insert("tbs".into(), Value::String(t.clone()));
    }
    if let Some(ref d) = params.include_domains {
        body.insert("includeDomains".into(), Value::from(d.clone()));
    }
    if let Some(ref d) = params.exclude_domains {
        body.insert("excludeDomains".into(), Value::from(d.clone()));
    }
    if let Some(ref sites) = params.sites {
        if !sites.is_empty() {
            body.insert("filters".into(), serde_json::json!({ "sites": sites }));
        }
    }
    if params.scrape_content == Some(true) {
        body.insert(
            "scrapeOptions".into(),
            serde_json::json!({ "formats": ["markdown"] }),
        );
    }
    Value::Object(body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_encode_pdf_prefix() {
        assert_eq!(base64_encode(b"%PDF"), "JVBERg==");
    }

    #[test]
    fn clamp_max_pages_bounds() {
        assert_eq!(clamp_max_pages(Some(0)), Some(1));
        assert_eq!(clamp_max_pages(Some(500)), Some(25));
        assert_eq!(clamp_max_pages(None), None);
    }

    #[test]
    fn search_body_sites_and_academic() {
        let p = SearchParams::new("transformers")
            .category("arxiv")
            .sites(vec!["arxiv.org".into()])
            .scrape_content(true);
        let body = build_search_body(&p);
        assert_eq!(body["category"], "academic");
        assert_eq!(body["filters"]["sites"][0], "arxiv.org");
        assert_eq!(body["scrapeOptions"]["formats"][0], "markdown");
    }

    #[test]
    fn scrape_params_serialize_camel_case() {
        let p = ScrapeParams::new("https://example.com")
            .formats(vec![ScrapeFormat::Markdown])
            .no_cache(true);
        let v = serde_json::to_value(&p).unwrap();
        assert_eq!(v["url"], "https://example.com");
        assert_eq!(v["formats"][0], "markdown");
        assert_eq!(v["noCache"], true);
    }
}
