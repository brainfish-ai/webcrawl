# WebCrawl (`webcrawl`)

Ultra-fast, open-source Firecrawl & Jina Reader drop-in replacement built on **Vercel Fluid Compute** + **Vercel Sandbox (`@vercel/sandbox`)** + optional **Cloudflare Browser Rendering**.

## Endpoints

Root `/` on `https://webcrawl.app` is reserved for the website. All API endpoints are available under both `/v1/*` and `/api/v1/*` (or `/api/*`):

| Endpoint                    | Alias                           | Replaces                               | Description                                                                                                                                                                                                                                           |
| --------------------------- | ------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/scrape`           | `POST /api/v1/scrape`           | `r.jina.ai` & `fireCrawlApp.scrapeUrl` | Converts any URL into clean `{ title, markdown, links, metadata }` with SHA-256 caching and Vercel Sandbox anti-bot fallback                                                                                                                          |
| `POST /v1/map`              | `POST /api/v1/map`              | `fireCrawlApp.mapUrl`                  | Discovers internal site URLs via parallel `robots.txt` + recursive `sitemap.xml` + HTML link extraction                                                                                                                                               |
| `POST /v1/search`           | `POST /api/v1/search`           | `fireCrawlApp.search` (`/v2/search`)   | Hedged Native Multi-Engine Web Search (Bing Shopping, Google Shopping, Brave HTML, DDG Lite, Google News RSS, Wikipedia, HN Algolia, ArXiv) + 5-Stage Document & Decision Model Ranking + Shopping `products[]`/`offers[]` & Real Estate `listings[]` |
| `GET /v1/search/categories` | `GET /api/v1/search/categories` | Category & Filter Discovery            | Returns built-in search categories (`general`, `news`, `shopping`, `real-estate`, `academic`, `tech`), subcategories, and agent filter schema                                                                                                         |
| `POST /v1/rerank`           | `POST /api/v1/rerank`           | Cohere / Jina Rerank                   | 5-Stage Document & Passage Reranker (W-RRF + Fielded BM25F+ + ColBERT Subword MaxSim + Vercel AI Gateway Decision Models `baseten/mammoth-1` & `convaiinnovations/laya`)                                                                              |
| `POST /v1/extract`          | `POST /api/v1/extract`          | `firecrawl.asyncExtract`               | Extracts structured JSON (`{ app_name, product_features }` or custom schema) from a URL                                                                                                                                                               |
| `GET /v1/extract/:jobId`    | `GET /api/v1/extract/:jobId`    | `firecrawl.getExtractStatus`           | Retrieves completed extraction job status                                                                                                                                                                                                             |
| `POST /v1/parse`            | `POST /api/v1/parse`            | Firecrawl / Jina PDF parsing           | PDF, DOCX/XLSX/PPTX, image or audio/video (URL, base64 or upload) to Markdown, with OCR only on scanned pages and timestamped transcripts. See [Files](#files-pdf-office-images-audiovideo)                                                     |
| `POST /v1/status-batch`     | `POST /api/v1/status-batch`     | `websiteDeletedPages.ts` `scrapeUrl`   | Verifies HTTP status codes (200 vs 404/410) for batches of URLs in ~100ms without paying scrape credits                                                                                                                                               |
| `GET /api/health`           | `GET /v1/health`                | Health check                           | Returns service health and active runtime info                                                                                                                                                                                                        |

## Product-Oriented Shopping Search (`category: "shopping"`)

When `category: "shopping"` is passed, `/v1/search` automatically runs in **product mode** (`filters.productMode: true` by default):

- Queries native shopping engines (`bing-shopping`, `google-shopping`) plus web engines localized to the user's country (`country: "AU" | "US" | "GB" | ...` or Vercel Edge IP geolocation headers).
- Extracts structured `offers[]` (`{ title, vendor, domain, url, price, rawPrice, currency, rating, freeShipping, source }`) from merchant feeds, Schema.org `Product`/`Offer` JSON-LD, and OpenGraph tags.
- Groups offers into `products[]` with `bestOffer` (lowest in-stock price), `minPrice`, `maxPrice`, `offerCount`, and `vendors[]`.
- Supports `filters.sites` (e.g. `["jbhifi.com.au", "amazon.com.au"]`) to target specific retailers and post-fetch domain filtering (`includeDomains`, `excludeDomains`). Pass `filters.productMode: false` for link-only shopping results.

## Real-Estate Property Search (`category: "real-estate"`)

When `category: "real-estate"` (or aliases `"property"`, `"properties"`, `"realestate"`, `"housing"`, `"homes"`, `"rentals"`) is passed with optional `subcategory` (`"buy" | "rent" | "sold" | "commercial" | "land"`), `/v1/search` returns structured `listings[]` alongside ranked portal results:

- Extracts concrete property listings (`{ title, address, suburb, state, postcode, country, price, priceText, currency, pricePeriod, listingType, propertyType, bedrooms, bathrooms, parking, landSize, buildingSize, url, portal, agency, agent, image, latitude, longitude, extractedVia }`) from Next.js `__NEXT_DATA__` (View.com.au, Trulia, Rightmove), Next.js RSC Flight payloads (Homely.com.au), Schema.org `RealEstateListing`/`SingleFamilyResidence` JSON-LD (Zillow, Realtor.com), and SERP snippets.
- Automatically runs parallel SSR portal discovery in Australia (`view.com.au`, `homely.com.au`) when static TLS requests to `domain.com.au` / `realestate.com.au` are bot-gated, while supporting `filters.sites` (e.g. `["rightmove.co.uk"]`, `["zillow.com"]`, `["view.com.au"]`).

## MCP server and CLI

Two thin packages under `packages/` call the public API (`https://webcrawl.app/v1/*`) with your key. Results are localised to the caller's timezone; override with `--country` / `--city` (CLI) or `country` / `city` (MCP).

| Package | Install | Bin |
| --- | --- | --- |
| `@webcrawl/mcp` | `npx -y @webcrawl/mcp` | `webcrawl-mcp` (stdio) |
| `webcrawl` | `npm i -g webcrawl` | `webcrawl` |
| `@webcrawl/client` | `npm i @webcrawl/client` | typed fetch client both use |

Config order: flags, then `WEBCRAWL_API_KEY` / `WEBCRAWL_URL`, then `~/.config/webcrawl/config.json` (written by `webcrawl login`, mode 0600).

### Hosted MCP (no install)

Add only the URL. The client finds the OAuth endpoints itself, you sign in with your email code, approve access once, and the tools work:

```json
{ "mcpServers": { "webcrawl": { "url": "https://webcrawl.app/mcp" } } }
```

For clients that can't open a browser, send an API key instead:

```json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp",
      "headers": { "Authorization": "Bearer wc_live_..." }
    }
  }
}
```

Same tools as the stdio package. Usage counts against your account credits. OAuth access tokens last 1 hour; refresh tokens last 30 days and rotate on use. Reusing an old refresh token revokes the whole connection.

Endpoints: `/mcp`, `/oauth/register`, `/oauth/authorize`, `/oauth/token`, `/oauth/revoke`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`. Set `WEBCRAWL_PUBLIC_URL` if the app runs behind a proxy that hides its public origin, and `WEBCRAWL_INTERNAL_URL` to route the tools' API calls to a different base URL.

### MCP (stdio)

Claude Desktop (`claude_desktop_config.json`) or Cursor (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": { "WEBCRAWL_API_KEY": "wc_live_..." }
    }
  }
}
```

Tools: `web_search`, `web_scrape`, `web_parse` (PDF, Office, image, audio/video), `web_parse_status`, `web_map`, `web_crawl` (max 25 pages), `web_extract`, `web_rerank`, `search_categories`. Output is capped at ~24k characters per call. API errors come back as tool errors with a next step (bad key, out of credits, rate limit with retry time).

The key sits in the host app's config, so anything that can read that file can read the key. Use a key with a low credit limit.

### CLI

```bash
webcrawl login                                   # paste your key once
webcrawl search "hotels in shibuya" -c hotels -n 5
webcrawl search "standing desk" -c shopping --site amazon.com
webcrawl scrape https://example.com > page.md
webcrawl map https://example.com --filter blog
webcrawl crawl https://example.com -n 5
webcrawl extract https://example.com --prompt "product names and prices"
printf 'apple pie\ncar engine\n' | webcrawl rerank "fruit"
webcrawl search "pizza" --json | jq '.results[].url'
```

`--json` prints the raw response. Credit usage goes to stderr, so pipes stay clean. Exit codes: 0 ok, 1 API or network error, 2 bad usage.

### Develop

```bash
npm install
npm run build:packages     # tsc to packages/*/dist
npm run test:packages      # node --test, no network
```

`@webcrawl/*` is a placeholder scope; nothing here is published yet.

## Files: PDF, Office, images, audio/video

`POST /v1/scrape` reads file URLs automatically (the type is detected from the bytes, not the extension). `POST /v1/parse` takes a file directly:

```bash
# by URL
curl -X POST https://webcrawl.app/v1/parse -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" -d '{"url":"https://arxiv.org/pdf/1706.03762","ocr":"auto"}'

# upload
curl -X POST https://webcrawl.app/v1/parse -H "Authorization: Bearer $KEY" -F file=@deck.pptx
```

Body fields: `url` | `base64` (+ `fileName`, `contentType`) | multipart `file`; `ocr` (`auto` default: only scanned pages, `force`, `off`); `pages` (1-indexed); `maxOcrPages`; `language`; `captions` (WebVTT/SRT, skips transcription); `describeVideo`; `async` (returns a run id; poll `GET /v1/runs/:id`). Large PDFs and long recordings run as a background job automatically.

| Input | How it's read | `metadata.parse.method` |
| --- | --- | --- |
| Text PDF | Locally, page by page | `native` |
| Scanned PDF pages | OCR on those pages only | `ocr` |
| DOCX / XLSX / PPTX | Locally | `native` |
| Image | Description + any text in it | `vision` |
| Audio / video | Timestamped transcript; video uses its captions when present | `transcript` |

Pages that could not be read are listed in `metadata.parse.pagesSkipped` with a reason (`ocr_disabled`, `ocr_unavailable`, `ocr_failed`, `page_limit`). Nothing is filled in for them.

**Credits.** Text pages: 1 per 10 pages (sheets/slides count as pages). Scanned pages: 1 each. Image: 2. Audio/video: 1 per started minute; reading existing captions costs 1. Video description: +2. Minimum 1 per file. A request is checked against an upper estimate first and charged for what was actually used.

**Environment.**

| Variable | Purpose |
| --- | --- |
| `MISTRAL_API_KEY` | OCR for scanned pages (primary) |
| `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN` | OCR fallback and image/video description via AI Gateway |
| `GROQ_API_KEY` | Audio/video transcription |
| `WEBCRAWL_OCR_MODEL` | Override the OCR model |
| `WEBCRAWL_VISION_MODEL` | Override the vision model (default Gemini 2.5 Flash-Lite) |
| `WEBCRAWL_TRANSCRIBE_MODEL` | Override the transcription model (default `whisper-large-v3-turbo`) |
| `WEBCRAWL_PARSE_MAX_OCR_PAGES` | Cap OCR pages per file |
| `WEBCRAWL_PARSE_ASYNC_PAGES` / `WEBCRAWL_PARSE_ASYNC_SECONDS` | Page count / duration above which a parse runs in the background |

Without a provider key the matching step is skipped and reported in `warnings` / `pagesSkipped`. Text PDFs and Office files need no keys.

## Deploy to Vercel

```bash
cd webcrawl
npm install
npx vercel --prod --yes
```

### Interact browser snapshot

`/v1/interact` runs Chromium in a Vercel Sandbox. Booting from a prebuilt snapshot takes about 3.5s; without one, every run installs Chromium first (about 32s).

```bash
vercel env pull /tmp/wc-vercel.env --environment=development --yes
set -a && . /tmp/wc-vercel.env && set +a
npx tsx scripts/build-interact-snapshot.ts   # prints WEBCRAWL_INTERACT_SNAPSHOT_ID=snap_...
vercel env add WEBCRAWL_INTERACT_SNAPSHOT_ID production
```

Rebuild the snapshot when the system libraries, Playwright version or `SETUP_SCRIPT` in `src/interact/vm.ts` change. The step runner is written fresh on every run, so changes to `STEP_SCRIPT` do not need a rebuild. If the snapshot is missing or deleted, runs fall back to the slow cold setup and log a warning.

## Live Production URL

- **`https://webcrawl.app`**

## Run Benchmarks

```bash
WEBCRAWL_URL=https://webcrawl.app npm run benchmark
```
