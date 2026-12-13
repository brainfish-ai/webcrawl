"""Shared HTTP helpers for sync and async Webcrawl clients."""

from __future__ import annotations

import base64
import json
import time
from typing import Any, Dict, Mapping, MutableMapping, Optional, Union
from urllib.parse import quote

import httpx

from .config import (
    DEFAULT_BASE_URL,
    DEFAULT_MAX_RETRIES,
    DEFAULT_TIMEOUT,
    DEFAULT_USER_AGENT,
    env_api_key,
    env_base_url,
)
from .errors import NetworkError, TimeoutError, WebcrawlError, error_for_status

JsonDict = Dict[str, Any]
Body = Optional[Mapping[str, Any]]


def compact(data: Mapping[str, Any]) -> Dict[str, Any]:
    """Drop keys whose values are None (mirrors the TS client)."""
    return {k: v for k, v in data.items() if v is not None}


def clamp_max_pages(value: Optional[int]) -> Optional[int]:
    if value is None:
        return None
    return min(25, max(1, int(value)))


def bytes_to_base64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def normalize_academic_category(
    category: Optional[str], subcategory: Optional[str]
) -> Optional[str]:
    raw_cat = (category or "").strip().lower()
    raw_sub = (subcategory or "").strip().lower()
    academic = {
        "academic",
        "paper",
        "papers",
        "research",
        "arxiv",
        "scholar",
        "scholarly",
    }
    academic_sub = {"arxiv", "papers", "ml", "pubmed", "math"}
    if raw_cat in academic or raw_sub in academic_sub:
        return "academic"
    return category


def build_search_body(params: Mapping[str, Any]) -> Dict[str, Any]:
    sites = params.get("sites")
    scrape_content = params.get("scrapeContent", params.get("scrape_content"))
    category = normalize_academic_category(
        params.get("category"), params.get("subcategory")
    )

    body: Dict[str, Any] = compact(
        {
            "query": params["query"],
            "category": category,
            "subcategory": params.get("subcategory"),
            "limit": params.get("limit"),
            "country": params.get("country"),
            "region": params.get("region"),
            "city": params.get("city"),
            "timezone": params.get("timezone"),
            "tbs": params.get("tbs"),
            "includeDomains": params.get("includeDomains", params.get("include_domains")),
            "excludeDomains": params.get("excludeDomains", params.get("exclude_domains")),
        }
    )
    if sites:
        body["filters"] = {"sites": list(sites)}
    if scrape_content:
        body["scrapeOptions"] = {"formats": ["markdown"]}
    return body


def encode_path_segment(value: str) -> str:
    return quote(value, safe="")


class ClientSettings:
    """Resolved constructor options shared by sync/async clients."""

    def __init__(
        self,
        *,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        timeout: Optional[float] = None,
        max_retries: Optional[int] = None,
        user_agent: Optional[str] = None,
        timezone: Optional[str] = None,
    ) -> None:
        resolved_key = api_key if api_key is not None else env_api_key()
        resolved_url = (
            base_url.rstrip("/")
            if base_url
            else env_base_url()
        )
        self.api_key = resolved_key
        self.base_url = resolved_url or DEFAULT_BASE_URL
        self.timeout = DEFAULT_TIMEOUT if timeout is None else float(timeout)
        self.max_retries = (
            DEFAULT_MAX_RETRIES if max_retries is None else max(0, int(max_retries))
        )
        self.user_agent = user_agent or DEFAULT_USER_AGENT
        self.timezone = timezone

    def headers(self, *, has_body: bool) -> Dict[str, str]:
        headers = {
            "accept": "application/json",
            "user-agent": self.user_agent,
        }
        if self.api_key:
            headers["authorization"] = f"Bearer {self.api_key}"
        if self.timezone:
            headers["x-user-timezone"] = self.timezone
        if has_body:
            headers["content-type"] = "application/json"
        return headers


def parse_response_body(text: str) -> Any:
    if not text:
        return {}
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"error": text[:300]}


def raise_for_response(response: httpx.Response) -> None:
    if response.is_success:
        return
    payload = parse_response_body(response.text)
    obj = payload if isinstance(payload, dict) else {}
    message = obj.get("error") if isinstance(obj.get("error"), str) else f"HTTP {response.status_code}"
    retry_raw = response.headers.get("retry-after")
    retry_after: Optional[float] = None
    if retry_raw is not None:
        try:
            parsed = float(retry_raw)
            if parsed > 0:
                retry_after = parsed
        except ValueError:
            retry_after = None
    raise error_for_status(
        response.status_code,
        str(message),
        retry_after=retry_after,
        body=payload,
    )


def should_retry(exc: BaseException, attempt: int, max_retries: int) -> bool:
    if attempt >= max_retries:
        return False
    if isinstance(exc, RateLimitLike):
        return True
    if isinstance(exc, WebcrawlError) and exc.kind in {"server", "timeout", "network", "rate_limit"}:
        return True
    if isinstance(exc, (httpx.TimeoutException, httpx.TransportError)):
        return True
    return False


class RateLimitLike(Exception):
    """Internal marker unused externally; kept for clarity in retry checks."""


def retry_delay(attempt: int, retry_after: Optional[float] = None) -> float:
    if retry_after is not None and retry_after > 0:
        return float(retry_after)
    return min(2.0**attempt, 8.0)


def map_transport_error(exc: BaseException, path: str, timeout: float) -> WebcrawlError:
    if isinstance(exc, httpx.TimeoutException):
        return TimeoutError(f"Request to {path} timed out after {int(timeout * 1000)}ms")
    if isinstance(exc, httpx.HTTPError):
        return NetworkError(str(exc) or "Network request failed")
    return NetworkError(str(exc))


def sleep(seconds: float) -> None:
    time.sleep(seconds)


async def asleep(seconds: float) -> None:
    import asyncio

    await asyncio.sleep(seconds)


JsonBody = Union[Mapping[str, Any], MutableMapping[str, Any], None]
