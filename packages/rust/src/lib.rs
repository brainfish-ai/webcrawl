//! Official Rust SDK for [Webcrawl](https://webcrawl.app).
//!
//! Search, scrape, parse, map, crawl, and extract through the same HTTP API used
//! by the TypeScript and Python SDKs.
//!
//! # Quickstart
//!
//! ```no_run
//! use webcrawl::{ScrapeFormat, ScrapeParams, SearchParams, WebcrawlClient};
//!
//! # async fn run() -> Result<(), webcrawl::WebcrawlError> {
//! let client = WebcrawlClient::from_env()?;
//!
//! let page = client
//!     .scrape(
//!         ScrapeParams::new("https://github.com/brainfish-ai/webcrawl")
//!             .formats(vec![ScrapeFormat::Markdown]),
//!     )
//!     .await?;
//! println!("{:?}", page.markdown);
//!
//! let results = client
//!     .search(
//!         SearchParams::new("CVE-2024-3094 xz utils")
//!             .category("security")
//!             .subcategory("cve")
//!             .limit(5),
//!     )
//!     .await?;
//! println!("{:?}", results.results);
//! # Ok(())
//! # }
//! ```

#![deny(rustdoc::broken_intra_doc_links)]

mod client;
mod error;
mod types;

pub use client::{
    WebcrawlClient, WebcrawlClientBuilder, DEFAULT_BASE_URL, DEFAULT_TIMEOUT_SECS,
    DEFAULT_USER_AGENT,
};
pub use error::{describe_error, WebcrawlError, WebcrawlErrorKind};
pub use types::{
    builtin_targets, clamp_max_pages, normalize_academic_category, ApiResponse, CrawlParams,
    CreditInfo, ExtractParams, MapParams, MonitorParams, MonitorRecord, MonitorResponse,
    MonitorScopeMode, MonitorUpdateParams, OcrMode, ParseMetadata, ParseParams, ParseResponse,
    RerankDocument, RerankParams, ScrapeFormat, ScrapeParams, SearchParams, SearchResponse,
    SearchResult,
};

/// Crate version.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
