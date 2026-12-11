# Legitimate Alternative Data Sources

When a site blocks automated access, these are legitimate alternatives to get the same or similar data.

## E-commerce & Product Data

### Official APIs
- **Amazon:** Product Advertising API (requires approval)
- **eBay:** Finding API, Shopping API
- **Walmart:** Affiliate API
- **Target:** Partner APIs (B2B only)
- **Best Buy:** Products API
- **Etsy:** Open API v3

### Product Databases
- **Google Shopping:** Merchant Center API
- **UPC Database:** Product info by barcode
- **Open Food Facts:** Food product database (open data)
- **WikiData:** Structured product and entity data

### Price Tracking Services
- **CamelCamelCamel API:** Amazon price history
- **Keepa API:** Amazon tracking data
- **PriceAPI:** Multi-retailer price tracking

## Travel & Hospitality

### Official APIs
- **Booking.com:** Affiliate Partner Network
- **Expedia:** Affiliate API
- **Airbnb:** No public API (use official channels only)
- **TripAdvisor:** Content API
- **Hotels.com:** Affiliate API

### Flight Data
- **FlightAware:** Live flight tracking API
- **Skyscanner:** Travel API
- **Google Flights:** No API (use Google Travel APIs for limited data)

## Real Estate

### Official APIs
- **Zillow:** Bridge API (limited access)
- **Realtor.com:** No public API (use data licensing)
- **Redfin:** No public API
- **Domain.com.au:** Partnership API (Australia)
- **Realestate.com.au:** Data feeds (Australia, requires partnership)

### Open Data
- **Property assessment records:** City/county open data portals
- **MLS data:** Requires real estate license in most regions
- **Census data:** US Census Bureau housing data

## News & Media

### RSS/Atom Feeds
Most news sites publish feeds. Common URLs:
- `/feed`
- `/rss`
- `/atom.xml`
- `/blog/feed`
- `/news/rss`

### News APIs
- **NewsAPI:** Aggregates news from 80,000+ sources
- **Google News:** No official API (use RSS)
- **Reuters API:** Available to partners
- **Associated Press API:** Available to media partners

## Social Media

### Official APIs
- **Twitter/X:** API v2 (requires authentication)
- **Reddit:** JSON feeds (append `.json` to any URL) + official API
- **Hacker News:** Firebase API (official, public)
- **LinkedIn:** Limited API (mostly B2B)
- **Instagram:** Graph API (requires Facebook app)
- **YouTube:** Data API v3

### No Public APIs (use official channels only)
- Facebook (personal profiles)
- TikTok (limited partner API only)
- Snapchat (no data access)

## Academic & Research

### Open Access
- **ArXiv:** API + bulk downloads
- **PubMed:** E-utilities API
- **DOAJ:** Directory of Open Access Journals API
- **OpenAIRE:** Research data API
- **Semantic Scholar:** Academic search API

### Paywalled (use institutional access)
- **JSTOR:** Requires institutional subscription
- **ScienceDirect:** Requires subscription
- **Springer:** Requires subscription

## Government & Public Data

### US Federal
- **Data.gov:** 300,000+ datasets
- **Census Bureau API:** Demographics and economic data
- **SEC EDGAR:** Company filings (open data)
- **USPTO:** Patent and trademark data
- **BLS:** Labor statistics API
- **NOAA:** Weather and climate data

### International
- **UN Data:** Global statistics
- **World Bank:** Development indicators API
- **Eurostat:** EU statistics
- **Data.gov.uk:** UK open data

## Job Listings

### Official APIs
- **LinkedIn Jobs:** No public API (use official channels)
- **Indeed:** Publisher API (requires partnership)
- **Glassdoor:** No public API
- **AngelList:** Wellfound API (startup jobs)

### Open Boards
- **Hacker News "Who's Hiring":** Monthly thread (JSON available)
- **GitHub Jobs:** Shut down (use GitHub's job board)
- **Stack Overflow Jobs:** Shut down

### Company Career Pages
Most companies publish career pages with structured data:
- Use sitemap.xml to find /careers/, /jobs/ paths
- Check for JSON-LD JobPosting schema
- Look for Greenhouse, Lever, Workable public boards

## Financial Data

### Market Data APIs
- **Alpha Vantage:** Free stock API
- **IEX Cloud:** Financial data API
- **Polygon.io:** Stock market data
- **Twelve Data:** Real-time and historical data

### Company Filings
- **SEC EDGAR:** Free public access to all filings
- **OpenFIGI:** Financial instrument identifiers

### Crypto
- **CoinGecko API:** Crypto prices and market data
- **Coinbase API:** Trading data
- **Blockchain.com API:** Bitcoin and Ethereum data

## Documentation & Code

### Technical Docs
- **DevDocs:** Aggregates documentation for 100+ projects
- **llms.txt:** Many projects publish machine-readable doc manifests
- **GitHub:** Public repos via GitHub API
- **npm:** Package metadata API
- **PyPI:** Python package index API

### Code Search
- **GitHub Search API:** Search public repos
- **Sourcegraph API:** Code search across repos
- **grep.app:** Public code search

## Weather & Environment

### Weather APIs
- **OpenWeatherMap:** Current and forecast data
- **Weather.gov:** US National Weather Service (free, no key)
- **Tomorrow.io:** Weather API
- **WeatherStack:** Weather data API

### Environmental Data
- **EPA:** Air quality and environmental data
- **NOAA:** Ocean and atmospheric data
- **NASA Earth Data:** Satellite imagery and climate data

## When All Else Fails

### Archive Services
- **Wayback Machine:** archive.org Wayback CDX API
- **Common Crawl:** Petabyte-scale web archive (open data)
- **WebArchive:** EU web archive

### Manual Collection
- Screenshot tools (for fair use/research)
- Browser extensions for saving pages
- Ask users to submit data voluntarily (crowdsourcing)

## Principles

1. **Always check for an official API first**
2. **Respect robots.txt and terms of service**
3. **Use feeds when available (they are made for automation)**
4. **Contact site owners for permission when needed**
5. **Consider open data sources and alternatives**
6. **Never evade bot protection or violate terms**

## Resources

- **APIs.guru:** Directory of 2,000+ public APIs
- **RapidAPI:** API marketplace
- **Public APIs GitHub:** Curated list of free APIs
- **data.world:** Community data catalog
