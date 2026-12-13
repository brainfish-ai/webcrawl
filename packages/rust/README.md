# webcrawl

Official Rust SDK for [Webcrawl](https://github.com/brainfish-ai/webcrawl) and [webcrawl.app](https://webcrawl.app).

## Install

```bash
cargo add webcrawl
```

## Quickstart

Set your API key:

```bash
export WEBCRAWL_API_KEY=wc_live_...
# optional:
# export WEBCRAWL_BASE_URL=https://webcrawl.app
```

```rust,no_run
use webcrawl::{
    CrawlParams, ExtractParams, MapParams, ScrapeFormat, ScrapeParams, SearchParams,
    WebcrawlClient,
};

#[tokio::main]
async fn main() -> Result<(), webcrawl::WebcrawlError> {
    let client = WebcrawlClient::from_env()?;

    let page = client
        .scrape(
            ScrapeParams::new("https://github.com/brainfish-ai/webcrawl")
                .formats(vec![ScrapeFormat::Markdown]),
        )
        .await?;
    println!("{:?}", page.markdown);

    let results = client
        .search(
            SearchParams::new("CVE-2024-3094 xz utils")
                .category("security")
                .subcategory("cve")
                .limit(5),
        )
        .await?;
    println!("{:?}", results.results);

    let links = client
        .map(MapParams::new("https://docs.stripe.com").limit(50))
        .await?;
    println!("{:?}", links);

    let pages = client
        .crawl(CrawlParams::new("https://docs.stripe.com/webhooks").max_pages(5))
        .await?;
    println!("{:?}", pages);

    let data = client
        .extract(
            ExtractParams::new("https://news.ycombinator.com")
                .prompt("top 5 stories with points"),
        )
        .await?;
    println!("{:?}", data);

    Ok(())
}
```

## Configuration

| Option | Default | Notes |
|---|---|---|
| `api_key` | `WEBCRAWL_API_KEY` | Sent as `Authorization: Bearer ...` |
| `base_url` | `WEBCRAWL_BASE_URL` or `WEBCRAWL_URL` or `https://webcrawl.app` | Trailing slashes are stripped |
| `timeout` | `60` seconds | Per-request timeout |
| `user_agent` | `webcrawl-rust/0.1.0` | Sent on every request |
| `timezone` | unset | Sent as `X-User-Timezone` when set |

Custom client:

```rust,no_run
use std::time::Duration;
use webcrawl::WebcrawlClient;

# fn main() -> Result<(), webcrawl::WebcrawlError> {
let client = WebcrawlClient::builder()
    .api_key("wc_live_...")
    .base_url("https://webcrawl.app")
    .timeout(Duration::from_secs(120))
    .user_agent("my-app/1.0")
    .build()?;
# let _ = client;
# Ok(())
# }
```

## API surface

Mirrors `@webcrawl/client` and the Python SDK:

- `search`, `scrape`, `parse`, `run`, `wait_for_run`, `map`, `crawl`, `extract`, `rerank`
- `categories`, `targets`, `usage`
- Monitor helpers: `monitors`, `get_monitor`, `create_monitor`, `check_monitor`, `update_monitor`, `delete_monitor`
- Auth helpers: `send_otp`, `verify_otp`, `me`

## Errors

```rust,no_run
use webcrawl::{ScrapeParams, WebcrawlClient, WebcrawlError, WebcrawlErrorKind};

# async fn example(client: WebcrawlClient) {
match client.scrape(ScrapeParams::new("https://example.com")).await {
    Ok(page) => println!("{:?}", page.markdown),
    Err(WebcrawlError::Api { kind: WebcrawlErrorKind::Auth, .. }) => {
        eprintln!("check WEBCRAWL_API_KEY");
    }
    Err(WebcrawlError::Api {
        kind: WebcrawlErrorKind::RateLimit,
        retry_after,
        ..
    }) => {
        eprintln!("rate limited, retry after {:?}", retry_after);
    }
    Err(err) => eprintln!("{err}"),
}
# }
```

## Development

```bash
cd packages/rust
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
cargo doc --no-deps
```

## License

MIT
