# webcrawl-sdk

Official Python SDK for [Webcrawl](https://github.com/brainfish-ai/webcrawl) and [webcrawl.app](https://webcrawl.app).

> **PyPI name:** `webcrawl-sdk` (the name `webcrawl` is already taken on PyPI by an unrelated project).  
> **Import package:** `webcrawl`

## Install

```bash
pip install webcrawl-sdk
```

## Quickstart

```python
import os
from webcrawl import Webcrawl

client = Webcrawl(api_key=os.environ["WEBCRAWL_API_KEY"])
# Or rely on WEBCRAWL_API_KEY / WEBCRAWL_URL from the environment:
# client = Webcrawl()

page = client.scrape("https://github.com/brainfish-ai/webcrawl", formats=["markdown"])
print(page.get("markdown") or page.get("data"))

results = client.search("CVE-2024-3094 xz utils", category="security", subcategory="cve", limit=5)
print(results.get("results") or results.get("cves"))

links = client.map("https://docs.stripe.com", limit=50)
pages = client.crawl("https://docs.stripe.com/webhooks", max_pages=5)
data = client.extract("https://news.ycombinator.com", prompt="top 5 stories with points")
```

Async usage:

```python
import asyncio
from webcrawl import AsyncWebcrawl

async def main() -> None:
    async with AsyncWebcrawl() as client:
        page = await client.scrape("https://example.com", formats=["markdown"])
        print(page.get("markdown"))

asyncio.run(main())
```

## Migrate from firecrawl-py in one line

```python
# before
# from firecrawl import FirecrawlApp

# after
from webcrawl.compat import FirecrawlApp

app = FirecrawlApp(api_key="wc_live_...")
app.scrape_url("https://example.com", formats=["markdown", "html"])
app.crawl_url("https://example.com", limit=10)
app.map_url("https://example.com")
app.search("react 19 compiler", limit=5)
app.extract(urls=["https://example.com"], prompt="title", schema={"type": "object"})
```

Async equivalent: `from webcrawl.compat import AsyncFirecrawlApp`.

### Parameter mapping

| Firecrawl | Webcrawl |
|---|---|
| `api_key` | `api_key` / `WEBCRAWL_API_KEY` |
| `api_url` | `base_url` / `WEBCRAWL_URL` (default `https://webcrawl.app`) |
| `scrape_url` / `scrape` + `formats` | `POST /v1/scrape` |
| `crawl_url` / `crawl` + `limit` | `POST /v1/crawl` with `maxPages` (capped at 25) |
| `map_url` / `map` + `limit` / `search` | `POST /v1/map` |
| `search` + `limit` / `country` / `tbs` | `POST /v1/search` |
| `extract` + `prompt` / `schema` | `POST /v1/extract` (single URL) |

Unsupported Firecrawl-only options (actions, proxy, waitFor, scrapeOptions extras, webhooks, and similar) raise a `UserWarning` and are ignored. Webcrawl crawl is synchronous, so `poll_interval` / `wait_until_done` are no-ops.

## Configuration

| Option | Default | Notes |
|---|---|---|
| `api_key` | `WEBCRAWL_API_KEY` | Sent as `Authorization: Bearer ...` |
| `base_url` | `WEBCRAWL_URL` or `https://webcrawl.app` | Trailing slashes are stripped |
| `timeout` | `60` seconds | Per-request timeout |
| `max_retries` | `0` | Retries on 429 / 5xx / network / timeout |
| `timezone` | unset | Sent as `X-User-Timezone` when set |

## API surface

Mirrors `@webcrawl/client`:

- `search`, `scrape`, `parse`, `run`, `wait_for_run`, `map`, `crawl`, `extract`, `rerank`
- `categories`, `targets`, `usage`
- Monitor helpers: `monitors`, `get_monitor`, `create_monitor`, `check_monitor`, `update_monitor`, `delete_monitor`
- Auth helpers: `send_otp`, `verify_otp`, `me`

## Errors

```python
from webcrawl import (
    WebcrawlError,
    AuthenticationError,
    RateLimitError,
    APIError,
)

try:
    client.scrape("https://example.com")
except AuthenticationError:
    ...
except RateLimitError as err:
    print(err.retry_after)
except APIError:
    ...
```

## Development

```bash
cd packages/python
python -m pip install -e ".[dev]"
pytest
ruff check src tests
mypy
```

## License

MIT
