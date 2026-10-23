# WebCrawl (`webcrawl`)

Ultra-fast, open-source Firecrawl & Jina Reader drop-in replacement built on **Vercel Fluid Compute** + **Vercel Sandbox (`@vercel/sandbox`)** + optional **Cloudflare Browser Rendering**.

## Endpoints

Root `/` on `https://webcrawl.app` is reserved for the website. All API endpoints are available under both `/v1/*` and `/api/v1/*` (or `/api/*`):

| Endpoint | Alias | Replaces | Description |
|---|---|---|---|
| `POST /v1/scrape` | `POST /api/v1/scrape` | `r.jina.ai` & `fireCrawlApp.scrapeUrl` | Converts any URL into clean `{ title, markdown, links, metadata }` with SHA-256 caching and Vercel Sandbox anti-bot fallback |
| `POST /v1/map` | `POST /api/v1/map` | `fireCrawlApp.mapUrl` | Discovers internal site URLs via parallel `robots.txt` + recursive `sitemap.xml` + HTML link extraction |
| `POST /v1/search` | `POST /api/v1/search` | `fireCrawlApp.search` (`/v2/search`) | Hedged Native Multi-Engine Web Search (Brave HTML, DDG Lite, Google News RSS, Wikipedia, HN Algolia, ArXiv) + 5-Stage Document & Decision Model Ranking |
| `POST /v1/rerank` | `POST /api/v1/rerank` | Cohere / Jina Rerank | 5-Stage Document & Passage Reranker (W-RRF + Fielded BM25F+ + ColBERT Subword MaxSim + Vercel AI Gateway Decision Models `baseten/mammoth-1` & `convaiinnovations/laya`) |
| `POST /v1/extract` | `POST /api/v1/extract` | `firecrawl.asyncExtract` | Extracts structured JSON (`{ app_name, product_features }` or custom schema) from a URL |
| `GET /v1/extract/:jobId` | `GET /api/v1/extract/:jobId` | `firecrawl.getExtractStatus` | Retrieves completed extraction job status |
| `POST /v1/status-batch` | `POST /api/v1/status-batch` | `websiteDeletedPages.ts` `scrapeUrl` | Verifies HTTP status codes (200 vs 404/410) for batches of URLs in ~100ms without paying scrape credits |
| `GET /api/health` | `GET /v1/health` | Health check | Returns service health and active runtime info |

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
