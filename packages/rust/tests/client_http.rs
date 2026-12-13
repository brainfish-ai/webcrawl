use serde_json::json;
use std::time::Duration;
use webcrawl::{
    CrawlParams, ExtractParams, MapParams, MonitorParams, MonitorScopeMode, MonitorUpdateParams,
    OcrMode, ParseParams, RerankDocument, RerankParams, ScrapeFormat, ScrapeParams, SearchParams,
    WebcrawlClient, WebcrawlError, WebcrawlErrorKind,
};
use wiremock::matchers::{body_json, header, method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

fn client(server: &MockServer) -> WebcrawlClient {
    WebcrawlClient::builder()
        .api_key("wc_live_test")
        .base_url(server.uri())
        .timeout(Duration::from_secs(5))
        .timezone("Australia/Sydney")
        .build()
        .expect("client")
}

#[tokio::test]
async fn search_sends_bearer_auth_timezone_and_filters() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/v1/search"))
        .and(header("authorization", "Bearer wc_live_test"))
        .and(header("x-user-timezone", "Australia/Sydney"))
        .and(header("accept", "application/json"))
        .and(body_json(json!({
            "query": "hotels",
            "category": "hotels",
            "city": "Sydney",
            "filters": { "sites": ["booking.com"] }
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "results": []
        })))
        .mount(&server)
        .await;

    let res = client(&server)
        .search(
            SearchParams::new("hotels")
                .category("hotels")
                .city("Sydney")
                .sites(vec!["booking.com".into()]),
        )
        .await
        .unwrap();
    assert_eq!(res.success, Some(true));
}

#[tokio::test]
async fn omits_authorization_without_key() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/v1/search/categories"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "categories": []
        })))
        .mount(&server)
        .await;

    let c = WebcrawlClient::builder()
        .base_url(server.uri())
        .build()
        .unwrap();
    c.categories().await.unwrap();

    let reqs = server.received_requests().await.unwrap();
    assert_eq!(reqs.len(), 1);
    assert!(!reqs[0].headers.contains_key(reqwest::header::AUTHORIZATION));
}

#[tokio::test]
async fn scrape_serializes_formats_and_no_cache() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/v1/scrape"))
        .and(body_json(json!({
            "url": "https://example.com",
            "formats": ["markdown", "html"],
            "noCache": true
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "markdown": "# hi"
        })))
        .mount(&server)
        .await;

    let page = client(&server)
        .scrape(
            ScrapeParams::new("https://example.com")
                .formats(vec![ScrapeFormat::Markdown, ScrapeFormat::Html])
                .no_cache(true),
        )
        .await
        .unwrap();
    assert_eq!(page.markdown.as_deref(), Some("# hi"));
}

#[tokio::test]
async fn parse_sends_bytes_as_base64() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/v1/parse"))
        .and(body_json(json!({
            "fileName": "a.pdf",
            "ocr": "off",
            "pages": [1],
            "base64": "JVBERg==",
            "noCache": true
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "markdown": "x"
        })))
        .mount(&server)
        .await;

    let res = client(&server)
        .parse(
            ParseParams::from_bytes(b"%PDF")
                .file_name("a.pdf")
                .ocr(OcrMode::Off)
                .pages(vec![1])
                .no_cache(true),
        )
        .await
        .unwrap();
    assert_eq!(res.markdown.as_deref(), Some("x"));
}

#[tokio::test]
async fn parse_rejects_empty_input() {
    let server = MockServer::start().await;
    let err = client(&server)
        .parse(ParseParams::default())
        .await
        .unwrap_err();
    assert_eq!(err.kind(), WebcrawlErrorKind::BadRequest);
}

#[tokio::test]
async fn map_crawl_extract_rerank_endpoints() {
    let server = MockServer::start().await;

    Mock::given(method("POST"))
        .and(path("/v1/map"))
        .and(body_json(json!({
            "url": "https://docs.example.com",
            "limit": 10,
            "search": "auth"
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&server)
        .await;

    Mock::given(method("POST"))
        .and(path("/v1/crawl"))
        .and(body_json(json!({
            "url": "https://docs.example.com",
            "maxPages": 25,
            "extractStructured": true
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&server)
        .await;

    Mock::given(method("POST"))
        .and(path("/v1/extract"))
        .and(body_json(json!({
            "url": "https://example.com",
            "prompt": "title",
            "schema": { "type": "object" }
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "data": { "title": "Example" }
        })))
        .mount(&server)
        .await;

    Mock::given(method("POST"))
        .and(path("/v1/rerank"))
        .and(body_json(json!({
            "query": "rust sdk",
            "documents": ["a", { "title": "b", "url": "https://b.test" }],
            "topK": 2
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&server)
        .await;

    let c = client(&server);
    c.map(
        MapParams::new("https://docs.example.com")
            .limit(10)
            .search("auth"),
    )
    .await
    .unwrap();
    c.crawl(
        CrawlParams::new("https://docs.example.com")
            .max_pages(500)
            .extract_structured(true),
    )
    .await
    .unwrap();
    c.extract(
        ExtractParams::new("https://example.com")
            .prompt("title")
            .schema(json!({ "type": "object" })),
    )
    .await
    .unwrap();
    c.rerank(
        RerankParams::new(
            "rust sdk",
            vec![
                RerankDocument::Text("a".into()),
                RerankDocument::Object {
                    title: Some("b".into()),
                    url: Some("https://b.test".into()),
                    text: None,
                    description: None,
                },
            ],
        )
        .top_k(2),
    )
    .await
    .unwrap();
}

#[tokio::test]
async fn crawl_caps_max_pages_at_25() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/v1/crawl"))
        .and(body_json(json!({
            "url": "https://a.com",
            "maxPages": 25
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&server)
        .await;

    client(&server)
        .crawl(CrawlParams::new("https://a.com").max_pages(500))
        .await
        .unwrap();
}

#[tokio::test]
async fn maps_http_errors() {
    let cases = [
        (401, WebcrawlErrorKind::Auth),
        (403, WebcrawlErrorKind::Auth),
        (402, WebcrawlErrorKind::Credits),
        (429, WebcrawlErrorKind::RateLimit),
        (404, WebcrawlErrorKind::NotFound),
        (400, WebcrawlErrorKind::BadRequest),
        (500, WebcrawlErrorKind::Server),
    ];

    for (status, kind) in cases {
        let server = MockServer::start().await;
        let mut template = ResponseTemplate::new(status).set_body_json(json!({ "error": "nope" }));
        if status == 429 {
            template = template.insert_header("retry-after", "7");
        }
        Mock::given(method("POST"))
            .and(path("/v1/scrape"))
            .respond_with(template)
            .mount(&server)
            .await;

        let err = client(&server)
            .scrape(ScrapeParams::new("https://a.com"))
            .await
            .unwrap_err();
        assert_eq!(err.kind(), kind);
        assert_eq!(err.status(), Some(status));
        if status == 429 {
            assert_eq!(err.retry_after(), Some(7));
        }
    }
}

#[tokio::test]
async fn monitor_lifecycle() {
    let server = MockServer::start().await;
    let payload = json!({
        "success": true,
        "monitor": {
            "id": "mon_1",
            "url": "https://example.com/pricing",
            "status": "active",
            "intervalMinutes": 60
        }
    });

    Mock::given(method("POST"))
        .and(path("/v1/monitors"))
        .and(body_json(json!({
            "url": "https://example.com/pricing",
            "mode": "page",
            "watchFor": "Plan prices",
            "condition": "price < 50",
            "notifyEmail": true
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(&payload))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/v1/monitors"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "monitors": [] })))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/v1/monitors/mon_1"))
        .respond_with(ResponseTemplate::new(200).set_body_json(&payload))
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/v1/monitors/mon_1/check"))
        .and(body_json(json!({})))
        .respond_with(ResponseTemplate::new(200).set_body_json(&payload))
        .mount(&server)
        .await;
    Mock::given(method("PATCH"))
        .and(path("/v1/monitors/mon_1"))
        .and(body_json(json!({
            "status": "paused",
            "condition": "price < 40"
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(&payload))
        .mount(&server)
        .await;
    Mock::given(method("DELETE"))
        .and(path("/v1/monitors/mon_1"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "deleted": true })))
        .mount(&server)
        .await;

    let c = client(&server);
    c.create_monitor(
        MonitorParams::new()
            .url("https://example.com/pricing")
            .mode(MonitorScopeMode::Page)
            .watch_for("Plan prices")
            .condition_str("price < 50")
            .notify_email(json!(true)),
    )
    .await
    .unwrap();
    c.monitors().await.unwrap();
    c.get_monitor("mon_1").await.unwrap();
    c.check_monitor("mon_1").await.unwrap();
    c.update_monitor(
        MonitorUpdateParams::new("mon_1")
            .status("paused")
            .condition_str("price < 40"),
    )
    .await
    .unwrap();
    let deleted = c.delete_monitor("mon_1").await.unwrap();
    assert_eq!(deleted.deleted, Some(true));
}

#[tokio::test]
async fn targets_builtin_fallback_on_404() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/v1/targets"))
        .respond_with(ResponseTemplate::new(404).set_body_json(json!({ "error": "missing" })))
        .mount(&server)
        .await;

    let result = client(&server).targets().await.unwrap();
    assert_eq!(result.success, Some(true));
    assert!(result.extra.get("count").and_then(|v| v.as_u64()).unwrap() > 0);
}

#[tokio::test]
async fn wait_for_run_polls_until_done() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/v1/runs/run_1"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "id": "run_1",
            "status": "running"
        })))
        .up_to_n_times(1)
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/v1/runs/run_1"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "id": "run_1",
            "status": "completed",
            "result": { "markdown": "done" }
        })))
        .mount(&server)
        .await;

    let result = client(&server)
        .wait_for_run("run_1", Duration::from_millis(10), Duration::from_secs(2))
        .await
        .unwrap();
    assert_eq!(
        result.result.as_ref().and_then(|v| v.get("markdown")),
        Some(&json!("done"))
    );
}

#[tokio::test]
async fn usage_me_and_auth_helpers() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/v1/account/usage"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/v1/auth/me"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "authenticated": true
        })))
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/v1/auth/otp/send"))
        .and(body_json(json!({ "email": "a@b.com" })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "email": "a@b.com",
            "expiresInSeconds": 600
        })))
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path("/v1/auth/otp/verify"))
        .and(body_json(json!({
            "email": "a@b.com",
            "code": "123456"
        })))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "apiKey": "wc_live_new"
        })))
        .mount(&server)
        .await;

    let c = client(&server);
    c.usage().await.unwrap();
    c.me().await.unwrap();
    c.send_otp("  a@b.com ").await.unwrap();
    let verified = c.verify_otp("a@b.com", "123456", None).await.unwrap();
    assert_eq!(
        verified.extra.get("apiKey").and_then(|v| v.as_str()),
        Some("wc_live_new")
    );
}

#[test]
fn from_env_and_builder_config() {
    std::env::set_var("WEBCRAWL_API_KEY", "wc_live_from_env");
    std::env::set_var("WEBCRAWL_BASE_URL", "https://env.example.test/");
    let c = WebcrawlClient::from_env().unwrap();
    assert_eq!(c.api_key(), Some("wc_live_from_env"));
    assert_eq!(c.base_url(), "https://env.example.test");
    std::env::remove_var("WEBCRAWL_API_KEY");
    std::env::remove_var("WEBCRAWL_BASE_URL");

    assert!(matches!(
        WebcrawlClient::from_env(),
        Err(WebcrawlError::MissingApiKey)
    ));

    let custom = WebcrawlClient::builder()
        .api_key("wc_live_x")
        .base_url("https://custom.test///")
        .timeout(Duration::from_secs(12))
        .user_agent("ua-test/1")
        .timezone("UTC")
        .build()
        .unwrap();
    assert_eq!(custom.base_url(), "https://custom.test");
    assert_eq!(custom.api_key(), Some("wc_live_x"));
}

#[test]
fn describe_error_messages() {
    use webcrawl::describe_error;
    let credits = WebcrawlError::from_status(402, "x", None, None);
    assert!(describe_error(&credits, "https://webcrawl.app").contains("out of credits"));
    let auth = WebcrawlError::from_status(401, "x", None, None);
    assert!(describe_error(&auth, "https://webcrawl.app").contains("WEBCRAWL_API_KEY"));
    let rate = WebcrawlError::from_status(429, "x", Some(3), None);
    assert!(describe_error(&rate, "https://webcrawl.app").contains("3s"));
}
