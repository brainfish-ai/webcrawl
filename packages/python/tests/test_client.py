from __future__ import annotations

import json

import httpx
import pytest
import respx

from webcrawl import (
    APIError,
    AuthenticationError,
    RateLimitError,
    Webcrawl,
    WebcrawlError,
)


@pytest.fixture
def client(api_key: str, base_url: str) -> Webcrawl:
    return Webcrawl(api_key=api_key, base_url=base_url)


@respx.mock
def test_search_sends_bearer_auth_and_filters(
    client: Webcrawl, api_key: str, base_url: str
) -> None:
    route = respx.post(f"{base_url}/v1/search").mock(
        return_value=httpx.Response(200, json={"success": True, "results": []})
    )
    client.search(
        "hotels",
        category="hotels",
        sites=["booking.com"],
        city="Sydney",
    )
    assert route.called
    request = route.calls.last.request
    assert request.headers["authorization"] == f"Bearer {api_key}"
    body = json.loads(request.content)
    assert body == {
        "query": "hotels",
        "category": "hotels",
        "city": "Sydney",
        "filters": {"sites": ["booking.com"]},
    }


@respx.mock
def test_omits_authorization_without_key(base_url: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("WEBCRAWL_API_KEY", raising=False)
    route = respx.get(f"{base_url}/v1/search/categories").mock(
        return_value=httpx.Response(200, json={"success": True, "categories": []})
    )
    c = Webcrawl(base_url=base_url)
    c.categories()
    assert "authorization" not in route.calls.last.request.headers


@respx.mock
def test_parse_sends_bytes_as_base64(client: Webcrawl, base_url: str) -> None:
    route = respx.post(f"{base_url}/v1/parse").mock(
        return_value=httpx.Response(200, json={"markdown": "x"})
    )
    client.parse(bytes=b"%PDF", file_name="a.pdf", ocr="off", pages=[1], no_cache=True)
    body = json.loads(route.calls.last.request.content)
    assert body == {
        "fileName": "a.pdf",
        "ocr": "off",
        "pages": [1],
        "base64": "JVBERg==",
        "noCache": True,
    }


def test_parse_rejects_empty_input(client: Webcrawl) -> None:
    with pytest.raises(WebcrawlError) as exc:
        client.parse()
    assert exc.value.kind == "bad_request"


@respx.mock
def test_crawl_caps_max_pages(client: Webcrawl, base_url: str) -> None:
    route = respx.post(f"{base_url}/v1/crawl").mock(
        return_value=httpx.Response(200, json={"success": True})
    )
    client.crawl("https://a.com", max_pages=500)
    body = json.loads(route.calls.last.request.content)
    assert body["maxPages"] == 25


@pytest.mark.parametrize(
    ("status", "exc_type", "kind"),
    [
        (401, AuthenticationError, "auth"),
        (403, AuthenticationError, "auth"),
        (429, RateLimitError, "rate_limit"),
        (400, APIError, "bad_request"),
        (500, APIError, "server"),
    ],
)
@respx.mock
def test_maps_http_errors(
    client: Webcrawl,
    base_url: str,
    status: int,
    exc_type: type,
    kind: str,
) -> None:
    headers = {"Retry-After": "7"} if status == 429 else {}
    respx.post(f"{base_url}/v1/scrape").mock(
        return_value=httpx.Response(
            status, json={"success": False, "error": "nope"}, headers=headers
        )
    )
    with pytest.raises(exc_type) as exc:
        client.scrape("https://a.com")
    assert exc.value.kind == kind
    assert exc.value.status == status
    if status == 429:
        assert exc.value.retry_after == 7


@respx.mock
def test_monitor_lifecycle(client: Webcrawl, base_url: str) -> None:
    payload = {
        "success": True,
        "monitor": {
            "id": "mon_1",
            "url": "https://example.com/pricing",
            "status": "active",
            "intervalMinutes": 60,
        },
    }
    create = respx.post(f"{base_url}/v1/monitors").mock(
        return_value=httpx.Response(200, json=payload)
    )
    listed = respx.get(f"{base_url}/v1/monitors").mock(
        return_value=httpx.Response(200, json={"monitors": []})
    )
    get = respx.get(f"{base_url}/v1/monitors/mon_1").mock(
        return_value=httpx.Response(200, json=payload)
    )
    check = respx.post(f"{base_url}/v1/monitors/mon_1/check").mock(
        return_value=httpx.Response(200, json=payload)
    )
    update = respx.patch(f"{base_url}/v1/monitors/mon_1").mock(
        return_value=httpx.Response(200, json=payload)
    )
    delete = respx.delete(f"{base_url}/v1/monitors/mon_1").mock(
        return_value=httpx.Response(200, json={"deleted": True})
    )

    client.create_monitor(
        url="https://example.com/pricing",
        mode="page",
        watch_for="Plan prices",
        condition="price < 50",
        notify_email=True,
    )
    client.monitors()
    client.get_monitor("mon_1")
    client.check_monitor("mon_1")
    client.update_monitor("mon_1", status="paused", condition="price < 40")
    client.delete_monitor("mon_1")

    assert create.called
    assert listed.called
    assert get.called
    assert check.called
    assert update.called
    assert delete.called
    assert json.loads(create.calls.last.request.content) == {
        "url": "https://example.com/pricing",
        "mode": "page",
        "watchFor": "Plan prices",
        "condition": "price < 50",
        "notifyEmail": True,
    }
    assert json.loads(update.calls.last.request.content) == {
        "status": "paused",
        "condition": "price < 40",
    }


@respx.mock
def test_targets_builtin_fallback(client: Webcrawl, base_url: str) -> None:
    respx.get(f"{base_url}/v1/targets").mock(
        return_value=httpx.Response(404, json={"error": "missing"})
    )
    result = client.targets()
    assert result["success"] is True
    assert result["count"] > 0


@respx.mock
def test_wait_for_run_polls_until_done(client: Webcrawl, base_url: str) -> None:
    route = respx.get(f"{base_url}/v1/runs/run_1").mock(
        side_effect=[
            httpx.Response(200, json={"id": "run_1", "status": "running"}),
            httpx.Response(
                200,
                json={
                    "id": "run_1",
                    "status": "completed",
                    "result": {"markdown": "done"},
                },
            ),
        ]
    )
    result = client.wait_for_run("run_1", poll_interval=0.01, timeout=2)
    assert result["result"]["markdown"] == "done"
    assert route.call_count == 2


def test_env_api_key_loading(monkeypatch: pytest.MonkeyPatch, base_url: str) -> None:
    monkeypatch.setenv("WEBCRAWL_API_KEY", "wc_live_from_env")
    monkeypatch.setenv("WEBCRAWL_URL", base_url)
    c = Webcrawl()
    assert c.api_key == "wc_live_from_env"
    assert c.base_url == base_url
