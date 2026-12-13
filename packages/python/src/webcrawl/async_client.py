"""Asynchronous Webcrawl client."""

from __future__ import annotations

from typing import Any, Dict, List, Mapping, Optional, Union

import httpx

from ._http import (
    Body,
    ClientSettings,
    JsonDict,
    asleep,
    build_search_body,
    bytes_to_base64,
    clamp_max_pages,
    compact,
    encode_path_segment,
    map_transport_error,
    parse_response_body,
    raise_for_response,
    retry_delay,
    should_retry,
)
from .errors import NotFoundError, TimeoutError, WebcrawlError
from .types import BUILTIN_TARGETS


class AsyncWebcrawl:
    """Asynchronous client for the Webcrawl HTTP API."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        *,
        base_url: Optional[str] = None,
        timeout: Optional[float] = None,
        max_retries: int = 0,
        user_agent: Optional[str] = None,
        timezone: Optional[str] = None,
        transport: Optional[httpx.AsyncBaseTransport] = None,
    ) -> None:
        self._settings = ClientSettings(
            api_key=api_key,
            base_url=base_url,
            timeout=timeout,
            max_retries=max_retries,
            user_agent=user_agent,
            timezone=timezone,
        )
        self._client = httpx.AsyncClient(
            base_url=self._settings.base_url,
            timeout=self._settings.timeout,
            transport=transport,
        )

    @property
    def api_key(self) -> Optional[str]:
        return self._settings.api_key

    @property
    def base_url(self) -> str:
        return self._settings.base_url

    async def aclose(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> "AsyncWebcrawl":
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.aclose()

    async def request(
        self,
        method: str,
        path: str,
        body: Body = None,
    ) -> JsonDict:
        payload = compact(dict(body)) if body is not None else None
        attempt = 0
        while True:
            try:
                response = await self._client.request(
                    method,
                    path,
                    headers=self._settings.headers(has_body=payload is not None),
                    json=payload,
                )
                raise_for_response(response)
                data = parse_response_body(response.text)
                return data if isinstance(data, dict) else {"data": data}
            except WebcrawlError as exc:
                if not should_retry(exc, attempt, self._settings.max_retries):
                    raise
                await asleep(retry_delay(attempt, exc.retry_after))
                attempt += 1
            except httpx.HTTPError as exc:
                mapped = map_transport_error(exc, path, self._settings.timeout)
                if not should_retry(mapped, attempt, self._settings.max_retries):
                    raise mapped from exc
                await asleep(retry_delay(attempt))
                attempt += 1

    async def search(
        self,
        query: str,
        *,
        category: Optional[str] = None,
        subcategory: Optional[str] = None,
        limit: Optional[int] = None,
        country: Optional[str] = None,
        region: Optional[str] = None,
        city: Optional[str] = None,
        timezone: Optional[str] = None,
        tbs: Optional[str] = None,
        sites: Optional[List[str]] = None,
        include_domains: Optional[List[str]] = None,
        exclude_domains: Optional[List[str]] = None,
        scrape_content: Optional[bool] = None,
        **extra: Any,
    ) -> JsonDict:
        params = {
            "query": query,
            "category": category,
            "subcategory": subcategory,
            "limit": limit,
            "country": country,
            "region": region,
            "city": city,
            "timezone": timezone,
            "tbs": tbs,
            "sites": sites,
            "include_domains": include_domains,
            "exclude_domains": exclude_domains,
            "scrape_content": scrape_content,
            **extra,
        }
        return await self.request("POST", "/v1/search", build_search_body(params))

    async def scrape(
        self,
        url: str,
        *,
        formats: Optional[List[str]] = None,
        no_cache: Optional[bool] = None,
    ) -> JsonDict:
        return await self.request(
            "POST",
            "/v1/scrape",
            compact({"url": url, "formats": formats, "noCache": no_cache}),
        )

    async def parse(
        self,
        *,
        url: Optional[str] = None,
        bytes: Optional[bytes] = None,
        base64: Optional[str] = None,
        file_name: Optional[str] = None,
        content_type: Optional[str] = None,
        ocr: Optional[str] = None,
        pages: Optional[List[int]] = None,
        max_ocr_pages: Optional[int] = None,
        language: Optional[str] = None,
        captions: Optional[str] = None,
        describe_video: Optional[bool] = None,
        async_: Optional[bool] = None,
        no_cache: Optional[bool] = None,
    ) -> JsonDict:
        if not url and bytes is None and not base64:
            raise WebcrawlError(
                "parse needs `url`, `bytes` or `base64`",
                kind="bad_request",
            )
        encoded = bytes_to_base64(bytes) if bytes is not None else base64
        return await self.request(
            "POST",
            "/v1/parse",
            compact(
                {
                    "url": url,
                    "base64": encoded,
                    "fileName": file_name,
                    "contentType": content_type,
                    "ocr": ocr,
                    "pages": pages,
                    "maxOcrPages": max_ocr_pages,
                    "language": language,
                    "captions": captions,
                    "describeVideo": describe_video,
                    "async": async_,
                    "noCache": True if no_cache else None,
                }
            ),
        )

    async def run(self, run_id: str) -> JsonDict:
        return await self.request("GET", f"/v1/runs/{encode_path_segment(run_id)}")

    async def wait_for_run(
        self,
        run_id: str,
        *,
        poll_interval: float = 2.0,
        timeout: float = 300.0,
    ) -> JsonDict:
        """Poll `GET /v1/runs/:id` until the job finishes or `timeout` elapses."""
        import time

        deadline = time.monotonic() + timeout
        terminal = {"completed", "succeeded", "failed", "error", "cancelled"}
        while True:
            result = await self.run(run_id)
            status = str(result.get("status") or "").lower()
            if status in terminal or result.get("result") is not None:
                return result
            if time.monotonic() >= deadline:
                raise TimeoutError(
                    f"Timed out waiting for run {run_id} after {timeout}s"
                )
            await asleep(poll_interval)

    async def map(
        self,
        url: str,
        *,
        limit: Optional[int] = None,
        search: Optional[str] = None,
    ) -> JsonDict:
        return await self.request(
            "POST",
            "/v1/map",
            compact({"url": url, "limit": limit, "search": search}),
        )

    async def crawl(
        self,
        url: str,
        *,
        max_pages: Optional[int] = None,
        no_cache: Optional[bool] = None,
        extract_structured: Optional[bool] = None,
    ) -> JsonDict:
        return await self.request(
            "POST",
            "/v1/crawl",
            compact(
                {
                    "url": url,
                    "maxPages": clamp_max_pages(max_pages),
                    "noCache": no_cache,
                    "extractStructured": extract_structured,
                }
            ),
        )

    async def extract(
        self,
        url: str,
        *,
        prompt: Optional[str] = None,
        schema: Optional[Mapping[str, Any]] = None,
    ) -> JsonDict:
        return await self.request(
            "POST",
            "/v1/extract",
            compact({"url": url, "prompt": prompt, "schema": schema}),
        )

    async def rerank(
        self,
        query: str,
        documents: List[Union[str, Mapping[str, Any]]],
        *,
        top_k: Optional[int] = None,
    ) -> JsonDict:
        return await self.request(
            "POST",
            "/v1/rerank",
            compact({"query": query, "documents": documents, "topK": top_k}),
        )

    async def categories(self) -> JsonDict:
        return await self.request("GET", "/v1/search/categories")

    async def targets(self) -> JsonDict:
        try:
            return await self.request("GET", "/v1/targets")
        except NotFoundError:
            return {
                "success": True,
                "count": len(BUILTIN_TARGETS),
                "targets": list(BUILTIN_TARGETS),
            }
        except WebcrawlError as exc:
            if exc.status in (404, 405):
                return {
                    "success": True,
                    "count": len(BUILTIN_TARGETS),
                    "targets": list(BUILTIN_TARGETS),
                }
            raise

    async def usage(self) -> JsonDict:
        return await self.request("GET", "/v1/account/usage")

    async def monitors(self) -> JsonDict:
        return await self.request("GET", "/v1/monitors")

    async def get_monitor(self, monitor_id: str) -> JsonDict:
        return await self.request(
            "GET", f"/v1/monitors/{encode_path_segment(monitor_id)}"
        )

    async def create_monitor(
        self,
        *,
        url: Optional[str] = None,
        urls: Optional[List[str]] = None,
        mode: Optional[str] = None,
        max_pages: Optional[int] = None,
        name: Optional[str] = None,
        interval_minutes: Optional[int] = None,
        watch_for: Optional[str] = None,
        condition: Optional[Union[str, Mapping[str, Any]]] = None,
        notify_email: Optional[Union[str, bool]] = None,
        webhook_url: Optional[str] = None,
    ) -> JsonDict:
        primary = url or (urls[0] if urls else None)
        if not primary:
            raise WebcrawlError(
                "create_monitor requires `url` or non-empty `urls`",
                kind="bad_request",
            )
        return await self.request(
            "POST",
            "/v1/monitors",
            compact(
                {
                    "url": primary,
                    "urls": urls,
                    "mode": mode,
                    "maxPages": clamp_max_pages(max_pages),
                    "name": name,
                    "intervalMinutes": interval_minutes,
                    "watchFor": watch_for,
                    "condition": condition,
                    "notifyEmail": notify_email,
                    "webhookUrl": webhook_url,
                }
            ),
        )

    async def check_monitor(self, monitor_id: str) -> JsonDict:
        return await self.request(
            "POST",
            f"/v1/monitors/{encode_path_segment(monitor_id)}/check",
            {},
        )

    async def update_monitor(
        self,
        monitor_id: str,
        *,
        name: Optional[str] = None,
        status: Optional[str] = None,
        interval_minutes: Optional[int] = None,
        watch_for: Optional[str] = None,
        condition: Optional[Union[str, Mapping[str, Any]]] = None,
        notify_email: Optional[Union[str, bool]] = None,
        webhook_url: Optional[str] = None,
        urls: Optional[List[str]] = None,
        max_pages: Optional[int] = None,
    ) -> JsonDict:
        if not monitor_id:
            raise WebcrawlError("update_monitor requires `id`", kind="bad_request")
        return await self.request(
            "PATCH",
            f"/v1/monitors/{encode_path_segment(monitor_id)}",
            compact(
                {
                    "name": name,
                    "status": status,
                    "intervalMinutes": interval_minutes,
                    "watchFor": watch_for,
                    "condition": condition,
                    "notifyEmail": notify_email,
                    "webhookUrl": webhook_url,
                    "urls": urls,
                    "maxPages": clamp_max_pages(max_pages),
                }
            ),
        )

    async def delete_monitor(self, monitor_id: str) -> JsonDict:
        if not monitor_id:
            raise WebcrawlError("delete_monitor requires `id`", kind="bad_request")
        return await self.request(
            "DELETE", f"/v1/monitors/{encode_path_segment(monitor_id)}"
        )

    async def send_otp(self, email: str) -> JsonDict:
        return await self.request(
            "POST", "/v1/auth/otp/send", {"email": email.strip()}
        )

    async def verify_otp(
        self,
        email: str,
        code: str,
        *,
        name: Optional[str] = None,
    ) -> JsonDict:
        body: Dict[str, Any] = {
            "email": email.strip(),
            "code": code.strip(),
        }
        if name:
            body["name"] = name.strip()
        res = await self.request("POST", "/v1/auth/otp/verify", body)
        if res.get("success") and not res.get("apiKey") and res.get("sessionToken"):
            try:
                session = AsyncWebcrawl(
                    api_key=str(res["sessionToken"]),
                    base_url=self.base_url,
                    timeout=self._settings.timeout,
                    user_agent=self._settings.user_agent,
                )
                try:
                    key_res = await session.request(
                        "POST", "/v1/account/keys", {"name": "Python SDK API Key"}
                    )
                    if key_res.get("apiKey"):
                        res["apiKey"] = key_res["apiKey"]
                finally:
                    await session.aclose()
            except WebcrawlError:
                res["apiKey"] = res.get("sessionToken")
        return res

    async def me(self) -> JsonDict:
        return await self.request("GET", "/v1/auth/me")
