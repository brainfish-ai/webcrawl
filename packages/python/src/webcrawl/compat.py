"""One-line Firecrawl drop-in compatibility for Webcrawl.

Swap::

    from firecrawl import FirecrawlApp

for::

    from webcrawl.compat import FirecrawlApp

Supported Firecrawl method names map onto Webcrawl's API. Parameters that map
cleanly are forwarded. Firecrawl-only options are ignored with a
``UserWarning`` so existing code keeps running without silent surprises.
"""

from __future__ import annotations

import warnings
from typing import Any, Dict, List, Mapping, Optional, Sequence, Union

from .async_client import AsyncWebcrawl
from .client import Webcrawl
from .config import DEFAULT_BASE_URL

# Common Firecrawl options that Webcrawl accepts (directly or aliased).
_SCRAPE_SUPPORTED = {"formats", "no_cache", "noCache"}
_CRAWL_SUPPORTED = {
    "limit",
    "max_pages",
    "maxPages",
    "no_cache",
    "noCache",
    "extract_structured",
    "extractStructured",
}
_MAP_SUPPORTED = {"limit", "search", "includeSubdomains", "ignoreSitemap"}
_SEARCH_SUPPORTED = {
    "limit",
    "lang",
    "country",
    "tbs",
    "filter",
    "scrape_options",
    "scrapeOptions",
    "location",
}
_EXTRACT_SUPPORTED = {"prompt", "schema", "urls", "url"}

def _warn_unsupported(method: str, params: Mapping[str, Any], supported: set[str]) -> None:
    ignored = sorted(key for key in params if key not in supported)
    if not ignored:
        return
    warnings.warn(
        (
            f"webcrawl.compat.{method} ignored unsupported Firecrawl parameter(s): "
            f"{', '.join(ignored)}. See packages/python/README.md for the "
            "supported mapping."
        ),
        UserWarning,
        stacklevel=3,
    )


def _as_dict(params: Optional[Mapping[str, Any]] = None, **kwargs: Any) -> Dict[str, Any]:
    merged: Dict[str, Any] = {}
    if params:
        merged.update(dict(params))
    merged.update({k: v for k, v in kwargs.items() if v is not None})
    return merged


def _formats_from(params: Mapping[str, Any]) -> Optional[List[str]]:
    formats = params.get("formats")
    if formats is None:
        scrape_options = params.get("scrape_options") or params.get("scrapeOptions")
        if isinstance(scrape_options, Mapping):
            formats = scrape_options.get("formats")
        elif scrape_options is not None and hasattr(scrape_options, "formats"):
            formats = getattr(scrape_options, "formats", None)
    if formats is None:
        return None
    return [str(item) for item in formats]


def _schema_to_dict(schema: Any) -> Optional[Dict[str, Any]]:
    if schema is None:
        return None
    if isinstance(schema, Mapping):
        return dict(schema)
    if hasattr(schema, "model_json_schema"):
        return schema.model_json_schema()  # type: ignore[no-any-return]
    if hasattr(schema, "schema"):
        maybe = schema.schema()
        if isinstance(maybe, Mapping):
            return dict(maybe)
    return {"type": "object"}


class FirecrawlApp:
    """Sync Firecrawl-compatible facade over :class:`webcrawl.Webcrawl`."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        api_url: Optional[str] = None,
        *,
        base_url: Optional[str] = None,
        timeout: Optional[float] = None,
        max_retries: int = 0,
    ) -> None:
        # firecrawl-py uses api_url; Webcrawl uses base_url / WEBCRAWL_URL.
        resolved = base_url or api_url or DEFAULT_BASE_URL
        self._client = Webcrawl(
            api_key=api_key,
            base_url=resolved,
            timeout=timeout,
            max_retries=max_retries,
        )

    @property
    def client(self) -> Webcrawl:
        return self._client

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> "FirecrawlApp":
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def scrape_url(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        return self.scrape(url, params=params, **kwargs)

    def scrape(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("scrape", merged, _SCRAPE_SUPPORTED | {"formats"})
        return self._client.scrape(
            url,
            formats=_formats_from(merged),
            no_cache=merged.get("no_cache", merged.get("noCache")),
        )

    def crawl_url(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        return self.crawl(url, params=params, **kwargs)

    def crawl(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("crawl", merged, _CRAWL_SUPPORTED)
        limit = merged.get("limit", merged.get("max_pages", merged.get("maxPages")))
        # Webcrawl crawl is synchronous; poll_interval / wait_until_done are no-ops.
        return self._client.crawl(
            url,
            max_pages=int(limit) if limit is not None else None,
            no_cache=merged.get("no_cache", merged.get("noCache")),
            extract_structured=merged.get(
                "extract_structured", merged.get("extractStructured")
            ),
        )

    def map_url(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        return self.map(url, params=params, **kwargs)

    def map(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("map", merged, _MAP_SUPPORTED)
        return self._client.map(
            url,
            limit=merged.get("limit"),
            search=merged.get("search"),
        )

    def search(
        self,
        query: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("search", merged, _SEARCH_SUPPORTED | {"limit", "country", "tbs"})
        scrape_options = merged.get("scrape_options") or merged.get("scrapeOptions")
        scrape_content = bool(scrape_options)
        return self._client.search(
            query,
            limit=merged.get("limit"),
            country=merged.get("country"),
            tbs=merged.get("tbs"),
            scrape_content=scrape_content or None,
        )

    def extract(
        self,
        urls: Optional[Union[str, Sequence[str]]] = None,
        *,
        prompt: Optional[str] = None,
        schema: Any = None,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        if prompt is not None:
            merged["prompt"] = prompt
        if schema is not None:
            merged["schema"] = schema
        if urls is not None:
            merged["urls"] = urls

        _warn_unsupported("extract", merged, _EXTRACT_SUPPORTED)

        raw_urls = merged.get("urls", merged.get("url"))
        if isinstance(raw_urls, str):
            target = raw_urls
        elif isinstance(raw_urls, Sequence) and raw_urls:
            target = str(raw_urls[0])
            if len(raw_urls) > 1:
                warnings.warn(
                    "webcrawl.compat.extract only supports a single URL; "
                    f"using the first of {len(raw_urls)}.",
                    UserWarning,
                    stacklevel=2,
                )
        else:
            raise ValueError("extract requires a url or non-empty urls list")

        return self._client.extract(
            target,
            prompt=merged.get("prompt"),
            schema=_schema_to_dict(merged.get("schema")),
        )


class AsyncFirecrawlApp:
    """Async Firecrawl-compatible facade over :class:`webcrawl.AsyncWebcrawl`."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        api_url: Optional[str] = None,
        *,
        base_url: Optional[str] = None,
        timeout: Optional[float] = None,
        max_retries: int = 0,
    ) -> None:
        resolved = base_url or api_url or DEFAULT_BASE_URL
        self._client = AsyncWebcrawl(
            api_key=api_key,
            base_url=resolved,
            timeout=timeout,
            max_retries=max_retries,
        )

    @property
    def client(self) -> AsyncWebcrawl:
        return self._client

    async def aclose(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> "AsyncFirecrawlApp":
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.aclose()

    async def scrape_url(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        return await self.scrape(url, params=params, **kwargs)

    async def scrape(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("scrape", merged, _SCRAPE_SUPPORTED | {"formats"})
        return await self._client.scrape(
            url,
            formats=_formats_from(merged),
            no_cache=merged.get("no_cache", merged.get("noCache")),
        )

    async def crawl_url(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        return await self.crawl(url, params=params, **kwargs)

    async def crawl(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("crawl", merged, _CRAWL_SUPPORTED)
        limit = merged.get("limit", merged.get("max_pages", merged.get("maxPages")))
        return await self._client.crawl(
            url,
            max_pages=int(limit) if limit is not None else None,
            no_cache=merged.get("no_cache", merged.get("noCache")),
            extract_structured=merged.get(
                "extract_structured", merged.get("extractStructured")
            ),
        )

    async def map_url(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        return await self.map(url, params=params, **kwargs)

    async def map(
        self,
        url: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("map", merged, _MAP_SUPPORTED)
        return await self._client.map(
            url,
            limit=merged.get("limit"),
            search=merged.get("search"),
        )

    async def search(
        self,
        query: str,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        _warn_unsupported("search", merged, _SEARCH_SUPPORTED | {"limit", "country", "tbs"})
        scrape_options = merged.get("scrape_options") or merged.get("scrapeOptions")
        scrape_content = bool(scrape_options)
        return await self._client.search(
            query,
            limit=merged.get("limit"),
            country=merged.get("country"),
            tbs=merged.get("tbs"),
            scrape_content=scrape_content or None,
        )

    async def extract(
        self,
        urls: Optional[Union[str, Sequence[str]]] = None,
        *,
        prompt: Optional[str] = None,
        schema: Any = None,
        params: Optional[Mapping[str, Any]] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        merged = _as_dict(params, **kwargs)
        if prompt is not None:
            merged["prompt"] = prompt
        if schema is not None:
            merged["schema"] = schema
        if urls is not None:
            merged["urls"] = urls

        _warn_unsupported("extract", merged, _EXTRACT_SUPPORTED)

        raw_urls = merged.get("urls", merged.get("url"))
        if isinstance(raw_urls, str):
            target = raw_urls
        elif isinstance(raw_urls, Sequence) and raw_urls:
            target = str(raw_urls[0])
            if len(raw_urls) > 1:
                warnings.warn(
                    "webcrawl.compat.extract only supports a single URL; "
                    f"using the first of {len(raw_urls)}.",
                    UserWarning,
                    stacklevel=2,
                )
        else:
            raise ValueError("extract requires a url or non-empty urls list")

        return await self._client.extract(
            target,
            prompt=merged.get("prompt"),
            schema=_schema_to_dict(merged.get("schema")),
        )
