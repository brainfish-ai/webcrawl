from __future__ import annotations

import json

import httpx
import pytest
import respx

from webcrawl import AsyncWebcrawl, AuthenticationError


@pytest.fixture
async def client(api_key: str, base_url: str) -> AsyncWebcrawl:
    c = AsyncWebcrawl(api_key=api_key, base_url=base_url)
    yield c
    await c.aclose()


@respx.mock
@pytest.mark.asyncio
async def test_async_scrape(
    client: AsyncWebcrawl, api_key: str, base_url: str
) -> None:
    route = respx.post(f"{base_url}/v1/scrape").mock(
        return_value=httpx.Response(
            200, json={"success": True, "markdown": "# hi"}
        )
    )
    result = await client.scrape("https://example.com", formats=["markdown"])
    assert result["markdown"] == "# hi"
    request = route.calls.last.request
    assert request.headers["authorization"] == f"Bearer {api_key}"
    assert json.loads(request.content) == {
        "url": "https://example.com",
        "formats": ["markdown"],
    }


@respx.mock
@pytest.mark.asyncio
async def test_async_auth_error(client: AsyncWebcrawl, base_url: str) -> None:
    respx.post(f"{base_url}/v1/extract").mock(
        return_value=httpx.Response(401, json={"error": "bad key"})
    )
    with pytest.raises(AuthenticationError):
        await client.extract("https://example.com", prompt="title")


@respx.mock
@pytest.mark.asyncio
async def test_async_map_and_search(client: AsyncWebcrawl, base_url: str) -> None:
    respx.post(f"{base_url}/v1/map").mock(
        return_value=httpx.Response(200, json={"links": ["https://a.com"]})
    )
    respx.post(f"{base_url}/v1/search").mock(
        return_value=httpx.Response(200, json={"results": [{"url": "https://a.com"}]})
    )
    mapped = await client.map("https://a.com", limit=10)
    searched = await client.search("query", limit=3, scrape_content=True)
    assert mapped["links"] == ["https://a.com"]
    assert searched["results"][0]["url"] == "https://a.com"
