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
