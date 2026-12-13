from __future__ import annotations

import json
import warnings

import httpx
import pytest
import respx

from webcrawl.compat import AsyncFirecrawlApp, FirecrawlApp


@respx.mock
def test_firecrawl_scrape_url_maps_formats(api_key: str, base_url: str) -> None:
    route = respx.post(f"{base_url}/v1/scrape").mock(
        return_value=httpx.Response(200, json={"success": True, "markdown": "x"})
    )
    app = FirecrawlApp(api_key=api_key, api_url=base_url)
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        app.scrape_url("https://example.com", formats=["markdown", "html"])
    assert route.called
    assert json.loads(route.calls.last.request.content) == {
        "url": "https://example.com",
        "formats": ["markdown", "html"],
    }
    assert caught == []


@respx.mock
def test_firecrawl_crawl_url_maps_limit_and_warns(
    api_key: str, base_url: str
) -> None:
    route = respx.post(f"{base_url}/v1/crawl").mock(
        return_value=httpx.Response(200, json={"success": True, "pages": []})
    )
    app = FirecrawlApp(api_key=api_key, api_url=base_url)
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        app.crawl_url(
            "https://example.com",
            limit=10,
            poll_interval=30,
            waitFor=1000,
        )
    body = json.loads(route.calls.last.request.content)
    assert body["maxPages"] == 10
    messages = " ".join(str(w.message) for w in caught)
    assert "poll_interval" in messages or "waitFor" in messages


@respx.mock
def test_firecrawl_map_search_extract(api_key: str, base_url: str) -> None:
    respx.post(f"{base_url}/v1/map").mock(
        return_value=httpx.Response(200, json={"links": []})
    )
    respx.post(f"{base_url}/v1/search").mock(
        return_value=httpx.Response(200, json={"results": []})
    )
    respx.post(f"{base_url}/v1/extract").mock(
        return_value=httpx.Response(200, json={"data": {"title": "Hi"}})
    )
    app = FirecrawlApp(api_key=api_key, api_url=base_url)
    app.map_url("https://example.com", limit=5)
    app.search("react 19", limit=3)
    result = app.extract(
        urls=["https://example.com"],
        prompt="title",
        schema={"type": "object"},
    )
    assert result["data"]["title"] == "Hi"


@respx.mock
@pytest.mark.asyncio
async def test_async_firecrawl_scrape(api_key: str, base_url: str) -> None:
    route = respx.post(f"{base_url}/v1/scrape").mock(
        return_value=httpx.Response(200, json={"success": True})
    )
    async with AsyncFirecrawlApp(api_key=api_key, api_url=base_url) as app:
        await app.scrape("https://example.com", formats=["markdown"])
    assert route.called
