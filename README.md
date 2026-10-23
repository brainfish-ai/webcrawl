# WebCrawl (`webcrawl`)

Ultra-fast, open-source Firecrawl & Jina Reader drop-in replacement built on **Vercel Fluid Compute** + **Vercel Sandbox (`@vercel/sandbox`)** + optional **Cloudflare Browser Rendering**.

## Endpoints

| Endpoint | Replaces | Description |
|---|---|---|
| `POST /v1/scrape` | `r.jina.ai` & `fireCrawlApp.scrapeUrl` | Converts any URL into clean `{ title, markdown, links, metadata }` with SHA-256 caching and Vercel Sandbox anti-bot fallback |
| `POST /v1/map` | `fireCrawlApp.mapUrl` | Discovers internal site URLs via parallel `robots.txt` + recursive `sitemap.xml` + HTML link extraction |
| `POST /v1/search` | `fireCrawlApp.search` (`/v2/search`) | Multi-provider Web Search (Serper / Brave / DuckDuckGo Edge) + parallel Markdown content scraping |
| `POST /v1/extract` | `firecrawl.asyncExtract` | Extracts structured JSON (`{ app_name, product_features }` or custom schema) from a URL |
| `GET /v1/extract/:jobId` | `firecrawl.getExtractStatus` | Retrieves completed extraction job status |
| `POST /v1/status-batch` | `websiteDeletedPages.ts` `scrapeUrl` | Verifies HTTP status codes (200 vs 404/410) for batches of URLs in ~100ms without paying scrape credits |

## Deploy to Vercel

```bash
cd webcrawl
npm install
npx vercel --prod --yes
```

## Live Production URL

- **`https://webcrawl.app`**

## Run Benchmarks

```bash
WEBCRAWL_URL=https://webcrawl.app npm run benchmark
```
