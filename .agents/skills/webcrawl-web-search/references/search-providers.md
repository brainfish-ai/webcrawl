# Search Providers and Categories

Webcrawl search fans out across multiple providers and optionally extracts structured data for specialized categories.

## Zero-Key Providers (Local Mode)

### DuckDuckGo
- **Coverage:** General web, news, images
- **Freshness:** Results within 24 hours available
- **Rate Limit:** Polite rate limiting (1-2 req/sec)
- **Auth:** None required

### Bing
- **Coverage:** General web, news, images, shopping
- **Freshness:** Real-time news and trends
- **Rate Limit:** Generous for personal use
- **Auth:** None required (HTML scraping mode)

## Optional API Providers

### Serper (SERPER_API_KEY)
- **Coverage:** Google Search results, shopping, news, images
- **Freshness:** Real-time Google index
- **Cost:** 1 credit per 100 searches
- **Auth:** Set `SERPER_API_KEY`

### Brave Search (BRAVE_API_KEY)
- **Coverage:** Independent index, privacy-focused
- **Freshness:** Daily updates
- **Cost:** Free tier available
- **Auth:** Set `BRAVE_API_KEY`

## Supported Categories

### General Web (`-c web` or default)
**Providers:** DuckDuckGo, Bing
**Returns:** Title, URL, snippet, rank
**Use Cases:** Research, documentation, how-to guides

### Shopping (`-c shopping`)
**Providers:** Bing Shopping, Serper (if keyed)
**Extractor:** HTML + JSON-LD Product schema
**Returns:**
- Product name and description
- Price (normalized to USD, EUR, GBP, AUD)
- Currency
- Availability (in_stock, out_of_stock, pre_order, discontinued)
- Retailer name
- Rating (0-5 stars)
- Review count

**Supported Retailers:**
- Amazon
- eBay
- Walmart
- Target
- Best Buy
- Newegg
- B&H Photo
- Plus regional retailers (detected from schema.org)

### Hotels (`-c hotels`)
**Providers:** Bing Travel, schema.org extractors
**Extractor:** LodgingBusiness schema + HTML
**Returns:**
- Hotel name
- Location (city, country)
- Nightly rate (with currency)
- Star rating (1-5)
- Guest rating (0-10)
- Review count
- Amenities (pool, wifi, parking, etc)

### Flights (`-c flights`)
**Providers:** Bing Travel, flight aggregators
**Extractor:** FlightReservation schema + HTML
**Returns:**
- Airline name and code
- Flight number
- Origin airport (IATA code)
- Destination airport (IATA code)
- Departure time (ISO 8601)
- Arrival time (ISO 8601)
- Number of stops
- Price (with currency)
- Class (economy, business, first)

### Real Estate (`-c real-estate --sub buy|rent|sold`)
**Providers:** Web scraping + RealEstateAgency schema
**Extractor:** Schema.org Accommodation + local portal parsing
**Returns:**
- Property type (house, apartment, condo, townhouse)
- Bedrooms
- Bathrooms
- Parking spaces
- Land size (sqm or acres)
- Suburb or neighborhood
- Price (or rent per week/month)
- Listing portal (domain.com.au, realestate.com.au, zillow.com, etc)

**Supported Portals:**
- domain.com.au (Australia)
- realestate.com.au (Australia)
- zillow.com (USA)
- realtor.com (USA)
- rightmove.co.uk (UK)
- Plus schema.org RealEstateListing from other sites

### Security/CVE (`-c security --sub cve`)
**Providers:** NVD 2.0 API, OSV.dev, CISA KEV
**Extractor:** CVE JSON + CVSS calculator
**Returns:**
- CVE ID (CVE-YYYY-NNNNN)
- Title and description
- CVSS score (v3.1 or v4.0)
- CVSS severity (LOW, MEDIUM, HIGH, CRITICAL)
- CWE categories
- Affected products (CPE URIs)
- Affected versions
- Fixed versions
- Vendor advisories
- CISA KEV status (is it a Known Exploited Vulnerability?)
- Published date (ISO 8601)
- Last modified date

**Data Sources:**
- NVD (National Vulnerability Database): https://nvd.nist.gov
- OSV.dev: https://osv.dev
- CISA KEV: https://www.cisa.gov/known-exploited-vulnerabilities-catalog

## Search Ranking

We combine multiple ranking signals:

1. **Provider Rank:** Native rank from search provider (1-N)
2. **Relevance:** BM25 score for query keywords
3. **Freshness:** Newer results (published within 7 days) get a boost
4. **Authority:** Domain reputation (wikipedia.org, github.com, official docs)
5. **Diversity:** Avoid too many results from the same domain

Final rank uses Reciprocal Rank Fusion (RRF):

```
score = Σ (1 / (k + rank_i))
```

Where `k = 60` and `rank_i` is the rank from each signal.

## Reranking (Optional)

For the top N results (default 10), we optionally:

1. **Scrape** the full page content
2. **Extract** key passages matching the query
3. **Rerank** using semantic similarity (embeddings)
4. **Return** the reranked list with full content

This is slower (1-2 seconds) but gives much better relevance.

Enable with `--scrape` or `--rerank` flags.

## Examples

### Product Comparison
```bash
npx webcrawl search "rtx 4090 vs rtx 4080" -c shopping -n 5
```

Returns price, availability, and specs for both GPUs across multiple retailers.

### Hotel Search
```bash
npx webcrawl search "budget hotels tokyo shibuya" -c hotels -n 10
```

Returns hotels under $150/night in Shibuya with ratings and amenities.

### CVE Lookup
```bash
npx webcrawl search "log4j vulnerability" -c security --sub cve
```

Returns CVE-2021-44228 (Log4Shell) with CVSS 10.0, affected versions, and fix guidance.

### Real Estate
```bash
npx webcrawl search "2 bedroom apartment melbourne cbd" -c real-estate --sub rent
```

Returns rental listings with weekly rent, bedrooms, parking, and listing portals.

## Rate Limits and Costs

### Local Mode (Zero-Key)
- **Cost:** Free
- **Rate Limit:** ~1-2 searches/second (polite crawling)
- **Providers:** DuckDuckGo, Bing (HTML scraping)

### Hosted API (WEBCRAWL_API_KEY)
- **Cost:** 1 credit per search; +2 credits for structured categories
- **Rate Limit:** 60 req/min (Pro: 600 req/min)
- **Providers:** DuckDuckGo, Bing, Serper (if configured)

### With Optional API Keys
- **Serper (SERPER_API_KEY):** 1 credit per 100 searches ($5 for 2,500 searches)
- **Brave (BRAVE_API_KEY):** Free tier 2,000 searches/month

## Compliance

- We honor provider rate limits
- We respect robots.txt on scraped pages
- We attribute sources in all results
- We do not resell search data
- We cache results (1h TTL) to avoid redundant requests
