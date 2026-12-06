/**
 * Competitor catalog for /alternatives/[slug] and /compare/[slug].
 * Every competitor fact is sourced from that product's public site, docs, pricing or GitHub.
 * pricingChecked dates use the day we verified the public page.
 * Do not invent prices, benchmarks or customer claims.
 */

export type CompetitorSource = {
  label: string;
  url: string;
};

export type CompetitorFaq = {
  question: string;
  answer: string;
};

export type Competitor = {
  slug: string;
  name: string;
  website: string;
  category: string;
  /** Short noun phrase used in titles, e.g. "Firecrawl" or "SERP API". */
  altNoun: string;
  whatItIs: string;
  pricingModel: string;
  pricingSourceUrl: string;
  pricingChecked: string;
  openSource: string;
  openSourceSourceUrl?: string;
  selfHostable: string;
  selfHostableSourceUrl?: string;
  mcpServer: string;
  mcpSourceUrl?: string;
  mainCapabilities: string[];
  bestFitUseCase: string;
  whenToChooseThem: string[];
  /** Unique alternatives-page framing (not a name swap). */
  alternativesIntro: string;
  /** Unique compare-page framing. */
  compareIntro: string;
  /** Extra compare-table rows beyond the shared baseline. */
  extraCompareRows?: { topic: string; webcrawl: string; competitor: string }[];
  /** Competitor column for the shared baseline table. */
  table: {
    openSource: string;
    selfHostable: string;
    mcp: string;
    freeTier: string;
    paidPlans: string;
    coreCapabilities: string;
  };
  switchNotes: string[];
  faqs: CompetitorFaq[];
  relatedSlugs: string[];
  sources: CompetitorSource[];
};

const CHECKED = "2026-11-13";
/** Re-verified Firecrawl pricing, open-source vs cloud, GitHub license and MCP on this date. */
const FIRECRAWL_CHECKED = "2026-11-15";

/** CTR-focused metadata for /alternatives/firecrawl (title gets "| Webcrawl" via pageMetadata). */
export const FIRECRAWL_ALTERNATIVES_TITLE = "Firecrawl alternatives: MIT scrape API";
export const FIRECRAWL_ALTERNATIVES_DESCRIPTION =
  "Looking for Firecrawl alternatives? Webcrawl gives agents an MIT scrape, crawl, map and search API with MCP, self-hosting, and 1,000 free credits a month.";

/** Head-to-head compare metadata for /compare/firecrawl (title gets "| Webcrawl" via pageMetadata). */
export const FIRECRAWL_COMPARE_TITLE = "Webcrawl vs Firecrawl";
export const FIRECRAWL_COMPARE_DESCRIPTION =
  "Webcrawl vs Firecrawl for agents: MIT scrape, crawl, map, search and MCP with self-hosting, or Firecrawl AGPL core and cloud plans. 1,000 free credits, no card.";

/** Re-verified Tavily pricing, MCP and public product surface on this date. */
const TAVILY_CHECKED = "2026-11-18";

/** CTR-focused metadata for /alternatives/tavily and /compare/tavily (titles get "| Webcrawl" via pageMetadata). */
export const TAVILY_ALTERNATIVES_TITLE = "Tavily alternatives: search API";
export const TAVILY_ALTERNATIVES_DESCRIPTION =
  "Looking for Tavily alternatives? Webcrawl gives agents web search, scrape to markdown, crawl and MCP. MIT self-hostable, 1,000 free credits, no card.";
export const TAVILY_COMPARE_TITLE = "MIT search API vs Tavily";
export const TAVILY_COMPARE_DESCRIPTION =
  "Webcrawl vs Tavily for agents: MIT search, scrape to markdown, crawl and MCP, or Tavily's hosted search and research API. 1,000 free credits, no card.";
/** Re-verified Scrapling license, docs, MCP and packaging on this date. */
const SCRAPLING_CHECKED = "2026-11-17";

/** CTR-focused metadata for /alternatives/scrapling and /compare/scrapling (titles get "| Webcrawl" via pageMetadata). */
export const SCRAPLING_ALTERNATIVES_TITLE = "Scrapling alternatives: hosted API";
export const SCRAPLING_ALTERNATIVES_DESCRIPTION =
  "Need a Scrapling alternative? Webcrawl is a hosted scrape, crawl, map and search API with MCP and markdown for agents. MIT self-host, 1,000 free credits.";
export const SCRAPLING_COMPARE_TITLE = "Hosted scrape API vs Scrapling";
export const SCRAPLING_COMPARE_DESCRIPTION =
  "Compare Scrapling (BSD-3 Python library) with Webcrawl: hosted scrape API, MCP and markdown for agents, or MIT self-host. 1,000 free credits, no card.";

/** Re-verified ScraperAPI pricing, free tier, MCP and public product surface on this date. */
const SCRAPERAPI_CHECKED = "2026-11-24";

/** CTR-focused metadata for /alternatives/scraperapi and /compare/scraperapi (titles get "| Webcrawl" via pageMetadata). */
export const SCRAPERAPI_ALTERNATIVES_TITLE = "ScraperAPI alternatives: MIT scrape API";
export const SCRAPERAPI_ALTERNATIVES_DESCRIPTION =
  "Need ScraperAPI alternatives? Webcrawl gives agents scrape to markdown, crawl, search and MCP. MIT self-hostable, 1,000 free credits a month, no card.";
export const SCRAPERAPI_COMPARE_TITLE = "MIT scrape API vs ScraperAPI";
export const SCRAPERAPI_COMPARE_DESCRIPTION =
  "Webcrawl vs ScraperAPI for agents: MIT scrape, crawl, search and MCP with self-hosting, or ScraperAPI's hosted proxy scrape API. 1,000 free credits, no card.";

/** Re-verified SerpAPI pricing, MCP, Extract API and search docs on this date. */
const SERPAPI_CHECKED = "2026-11-23";

/** CTR-focused metadata for /alternatives/serpapi and /compare/serpapi (titles get "| Webcrawl" via pageMetadata). */
export const SERPAPI_ALTERNATIVES_TITLE = "SerpAPI alternatives: search + markdown";
export const SERPAPI_ALTERNATIVES_DESCRIPTION =
  "Looking for SerpAPI alternatives? Webcrawl gives agents web search, scrape to markdown, crawl and MCP. MIT self-hostable, 1,000 free credits, no card.";
export const SERPAPI_COMPARE_TITLE = "MIT search API vs SerpAPI";
export const SERPAPI_COMPARE_DESCRIPTION =
  "Webcrawl vs SerpAPI for agents: MIT search, scrape to markdown, crawl and MCP, or SerpAPI multi-engine SERP JSON plus Extract. 1,000 free credits, no card.";

/** Re-verified Exa and Firecrawl pricing, MCP, license and self-host docs for the three-way compare on this date. */
const EXA_CHECKED = "2026-12-02";

/** CTR-focused metadata for /alternatives/exa and /compare/exa (titles get "| Webcrawl" via pageMetadata). */
export const EXA_ALTERNATIVES_TITLE = "Exa alternatives: search + scrape";
export const EXA_ALTERNATIVES_DESCRIPTION =
  "Looking for Exa alternatives? Webcrawl gives agents web search, scrape to markdown, crawl and MCP. MIT self-hostable, 1,000 free credits, no card.";
/** Query-shaped three-way title for /compare/exa (Exa vs Firecrawl cluster). Kept under 60 chars with brand suffix. */
export const EXA_COMPARE_TITLE = "Exa vs Firecrawl vs Webcrawl";
export const EXA_COMPARE_DESCRIPTION =
  "Exa vs Firecrawl vs Webcrawl for agents: neural search, scrape to markdown, or MIT search plus scrape, crawl and MCP. 1,000 free credits, no card.";

/** Sourced three-way rows for /compare/exa. Every Exa and Firecrawl cell is tied to official docs/pricing/GitHub. */
export type ThreeWayCompareRow = {
  topic: string;
  exa: string;
  firecrawl: string;
  webcrawl: string;
};

export const EXA_FIRECRAWL_THREE_WAY: ThreeWayCompareRow[] = [
  {
    topic: "What it does",
    exa: "Neural/web search, contents, answer, monitors and agent APIs for AI apps",
    firecrawl: "Scrape, crawl, map, search and extract APIs that turn pages into markdown for agents",
    webcrawl: "Open-source search plus scrape, crawl, map and extract to clean markdown, with hosted API and MCP",
  },
  {
    topic: "Open source / license",
    exa: "Hosted API is proprietary; exa-mcp-server is MIT on GitHub",
    firecrawl: "Core server AGPL-3.0; MCP server package MIT",
    webcrawl: "Yes (MIT engine, CLI and MCP packages)",
  },
  {
    topic: "Self-hosting",
    exa: "No for the Exa search API",
    firecrawl: "Yes for core scrape, crawl, map and search; some Cloud-only surfaces",
    webcrawl: "Yes, from the MIT webcrawl repo and npm packages",
  },
  {
    topic: "MCP server",
    exa: "Yes: hosted at https://mcp.exa.ai/mcp; local exa-mcp-server also documented",
    firecrawl: "Yes: hosted at mcp.firecrawl.dev; local firecrawl-mcp also documented",
    webcrawl: "Yes: hosted at https://webcrawl.app/mcp; local via npx @webcrawl/mcp",
  },
  {
    topic: "Pricing model / free tier",
    exa: "$10 free credits monthly (up to 2,500 Lite searches), plus a one-time $10 onboarding bonus; then PAYG (Search from $4/1k; Contents $1/1k)",
    firecrawl: "1,000 free credits a month, no card; Hobby $19 / 5k; Standard $99 / 100k; Growth $399 / 500k; Scale $749 / 1M",
    webcrawl: "1,000 free credits a month, no card; Pro from $20 / 10,000 credits on /pricing",
  },
];

/** Re-verified Jina Reader pricing, GitHub license, MCP and self-host docs on this date. */
const JINA_CHECKED = "2026-11-28";

/** CTR-focused metadata for /alternatives/jina-reader and /compare/jina-reader (titles get "| Webcrawl" via pageMetadata). */
export const JINA_ALTERNATIVES_TITLE = "Jina Reader alternative: markdown API";
export const JINA_ALTERNATIVES_DESCRIPTION =
  "Need a Jina Reader alternative? Webcrawl turns URLs into markdown for agents, plus crawl, search and MCP. MIT self-hostable, 1,000 free credits, no card.";
export const JINA_COMPARE_TITLE = "MIT scrape API vs Jina Reader";
export const JINA_COMPARE_DESCRIPTION =
  "Webcrawl vs Jina Reader: MIT scrape to markdown, crawl, search and MCP, or Jina r.jina.ai URL reads plus s.jina.ai search. 1,000 free credits, no card.";

export const COMPETITORS: Competitor[] = [
  {
    slug: "firecrawl",
    name: "Firecrawl",
    website: "https://www.firecrawl.dev",
    category: "AI web data API",
    altNoun: "Firecrawl",
    whatItIs:
      "A web data API for AI agents with scrape, crawl, map, search, extract, parse, interact and monitor style endpoints, plus cloud and self-host options.",
    pricingModel:
      "Credit plans: Free 1,000 credits/month (no card); Hobby $19 / 5,000; Standard $99 / 100,000; Growth $399 / 500,000; Scale $749 / 1,000,000. Endpoint credit costs are published on the pricing page.",
    pricingSourceUrl: "https://www.firecrawl.dev/pricing",
    pricingChecked: FIRECRAWL_CHECKED,
    openSource: "Core server AGPL-3.0; SDKs and some UI components MIT; MCP server package MIT",
    openSourceSourceUrl: "https://github.com/firecrawl/firecrawl",
    selfHostable: "Yes for core scrape, crawl, map and search; some surfaces are cloud-only",
    selfHostableSourceUrl: "https://docs.firecrawl.dev/contributing/open-source-or-cloud",
    mcpServer: "Yes (hosted and local)",
    mcpSourceUrl: "https://github.com/firecrawl/firecrawl-mcp-server",
    mainCapabilities: [
      "scrape, crawl, map, search",
      "extract / agent research",
      "parse documents",
      "interact / browser",
      "monitor page changes",
      "hosted and local MCP",
    ],
    bestFitUseCase:
      "Teams that want a mature Firecrawl-shaped API with cloud convenience and an established ecosystem.",
    whenToChooseThem: [
      "You already standardized on Firecrawl SDKs, docs and credit semantics.",
      "You need Firecrawl Cloud surfaces that their open-source vs cloud guide marks as cloud-only.",
      "You want Firecrawl's published pay-as-you-go credit top-ups on paid plans.",
    ],
    alternativesIntro:
      "A good Firecrawl alternative gives your agents scrape, crawl, map and search to clean markdown, with a license and hosting model you can ship. Webcrawl is an MIT, self-hostable option with a hosted API (1,000 free credits a month, no card) and MCP. Below we rank other real options from public sources so you can compare before you switch.",
    compareIntro:
      "Webcrawl vs Firecrawl is a head-to-head on license, self-hosting, MCP, pricing and API shape. Use this page when you are choosing between the two. For a wider shortlist of Firecrawl alternatives, see /alternatives/firecrawl.",
    table: {
      openSource: "Core AGPL-3.0; SDKs/some UI MIT; MCP MIT",
      selfHostable: "Yes for core scrape/crawl/map/search; some Cloud-only surfaces",
      mcp: "Hosted at mcp.firecrawl.dev; local via npx firecrawl-mcp",
      freeTier: "1,000 credits a month, no card",
      paidPlans: "Hobby $19 / 5k; Standard $99 / 100k; Growth $399 / 500k; Scale $749 / 1M",
      coreCapabilities: "search, scrape, crawl, map, extract/agent, parse, interact, monitor",
    },
    extraCompareRows: [
      {
        topic: "Base credit rate examples",
        webcrawl: "Scrape/map/crawl page or search: 1; extract: 3; structured +2",
        competitor: "Scrape/crawl: 1/page; map: 1/call; search: 2 per 10 results; JSON format +4",
      },
    ],
    switchNotes: [
      "Map Firecrawl scrape/crawl/map/search calls to Webcrawl POST /v1/scrape, /v1/crawl, /v1/map and /v1/search.",
      "Point MCP clients at https://webcrawl.app/mcp or run npx @webcrawl/mcp with WEBCRAWL_API_KEY.",
      "Confirm credit costs on GET /health creditSchedule before migrating volume.",
    ],
    faqs: [
      {
        question: "What is a good Firecrawl alternative?",
        answer:
          "A good Firecrawl alternative keeps scrape, crawl, map and search for agents, returns clean markdown (or JSON), then differs on license, self-hosting and price. Webcrawl is an MIT option with hosted credits, MCP and self-hosting from the webcrawl repo. Crawl4AI, Scrapling and Jina Reader are other sourced open options on this page.",
      },
      {
        question: "What are open source Firecrawl alternatives?",
        answer:
          "Open source Firecrawl alternatives on this shortlist include Webcrawl (MIT), Crawl4AI (Apache-2.0), Scrapling (BSD-3-Clause) and Jina Reader (Apache-2.0 Reader repo). Firecrawl's own core server is AGPL-3.0 on GitHub, with MIT SDKs and MCP package.",
      },
      {
        question: "Is there a cheaper Firecrawl alternative?",
        answer:
          "Both Webcrawl and Firecrawl publish 1,000 free credits a month with no card. Firecrawl paid plans start at Hobby $19 / 5,000 credits on firecrawl.dev/pricing. Webcrawl Pro starts at $20 / 10,000 credits on /pricing, with live endpoint costs on GET /health. Library-only options like Crawl4AI and Scrapling are free to self-host (you pay infra).",
      },
      {
        question: "How do Webcrawl and Firecrawl pricing models differ?",
        answer:
          "Both use monthly credit plans with 1,000 free credits and no card. Firecrawl publishes Hobby $19 / 5,000, Standard $99 / 100,000, Growth $399 / 500,000 and Scale $749 / 1,000,000 on their pricing page. Our Pro tiers start at $20 / 10,000 credits on /pricing, with live endpoint costs on GET /health.",
      },
      {
        question: "Can I self-host Webcrawl or Firecrawl?",
        answer:
          "Yes for both. We are self-hostable from the MIT webcrawl repo. Firecrawl documents self-hosting for core scrape, crawl, map and search, while Agent, Browser, Interact, dashboard and enterprise controls are Cloud-only in their open source vs cloud guide.",
      },
      {
        question: "How do I migrate from the Firecrawl API to Webcrawl?",
        answer:
          "Map scrape, crawl, map and search calls to our POST /v1/scrape, /v1/crawl, /v1/map and /v1/search endpoints. Point MCP clients at https://webcrawl.app/mcp or run npx @webcrawl/mcp with WEBCRAWL_API_KEY. Auth uses Authorization: Bearer or X-API-Key. See /docs and /scrape to start.",
      },
    ],
    relatedSlugs: ["exa", "crawl4ai", "scrapling", "tavily"],
    sources: [
      { label: "Firecrawl pricing", url: "https://www.firecrawl.dev/pricing" },
      { label: "Firecrawl open source vs cloud", url: "https://docs.firecrawl.dev/contributing/open-source-or-cloud" },
      { label: "Firecrawl GitHub (AGPL-3.0)", url: "https://github.com/firecrawl/firecrawl" },
      { label: "Firecrawl MCP server (MIT)", url: "https://github.com/firecrawl/firecrawl-mcp-server" },
      { label: "Firecrawl docs", url: "https://docs.firecrawl.dev/" },
    ],
  },
  {
    slug: "apify",
    name: "Apify",
    website: "https://apify.com",
    category: "scraping platform and Actor marketplace",
    altNoun: "Apify",
    whatItIs:
      "A cloud platform for web scraping and automation with a large marketplace of ready-made Actors, compute-unit billing and an official MCP server.",
    pricingModel:
      "Platform plans with included usage: Free $0 with $5 monthly usage; Starter $19 with $19 usage; Scale $199; Business $999. Actor runs may be pay-per-event or pay-per-usage (compute units).",
    pricingSourceUrl: "https://apify.com/pricing",
    pricingChecked: CHECKED,
    openSource: "Many Actors and the MCP server package are open source (MCP package MIT); the hosted platform is proprietary",
    openSourceSourceUrl: "https://github.com/apify/apify-mcp-server",
    selfHostable: "Actors and open-source crawlers can run outside Apify; the full Apify platform is hosted",
    selfHostableSourceUrl: "https://apify.com/",
    mcpServer: "Yes (hosted mcp.apify.com and @apify/actors-mcp-server)",
    mcpSourceUrl: "https://mcp.apify.com",
    mainCapabilities: [
      "Apify Store Actors for site-specific scrapers",
      "custom Actor runtime and scheduling",
      "proxies and unblocking options",
      "datasets and storage",
      "official MCP server for agents",
    ],
    bestFitUseCase:
      "Teams that want a marketplace of ready scrapers and a full automation platform rather than a single unified crawl API.",
    whenToChooseThem: [
      "You need a specific Apify Store Actor that already covers your target site.",
      "You want pay-per-event Actor pricing tied to results instead of a general credit schedule.",
      "You are building and publishing your own Actors on Apify's platform.",
    ],
    alternativesIntro:
      "Apify shines as a marketplace and Actor runtime. If you want one MIT-licensed engine with search, scrape, crawl, map and extract over REST and MCP, without shopping Actors per site, Webcrawl is the leaner alternative.",
    compareIntro:
      "Apify is a platform and Store. Webcrawl is a focused web-access API. Compare them when you are choosing between Actor marketplace coverage and a single open-source agent API.",
    table: {
      openSource: "MCP server MIT; many Actors open; platform proprietary",
      selfHostable: "Actors can run elsewhere; full platform is hosted",
      mcp: "Yes, https://mcp.apify.com and @apify/actors-mcp-server",
      freeTier: "Free plan with $5 monthly platform usage",
      paidPlans: "Starter $19; Scale $199; Business $999 (included usage matches fee)",
      coreCapabilities: "Actors, Store, proxies, scheduling, datasets, MCP",
    },
    switchNotes: [
      "Replace Actor-specific scrapes with Webcrawl /v1/scrape or /v1/crawl when you need generic page markdown.",
      "Use /v1/search when you previously chained a SERP Actor plus fetch.",
      "Connect agents to Webcrawl MCP instead of mcp.apify.com when you want the unified tool set.",
    ],
    faqs: [
      {
        question: "Is Webcrawl an Apify alternative?",
        answer:
          "For teams that want a unified search/scrape/crawl API and MIT self-hosting, yes. Apify remains a better fit when you need Store Actors or platform-native scheduling.",
      },
      {
        question: "Does Apify have an MCP server?",
        answer:
          "Yes. Apify publishes a hosted MCP server at mcp.apify.com and an open-source package @apify/actors-mcp-server.",
      },
      {
        question: "How does pricing differ?",
        answer:
          "Apify bills platform plans plus Actor usage (pay-per-event or compute units). Webcrawl bills monthly credits on a published creditSchedule.",
      },
      {
        question: "When should we stay on Apify?",
        answer:
          "Stay when a Store Actor already solves your target, or when you publish Actors that other teams consume on Apify.",
      },
    ],
    relatedSlugs: ["firecrawl", "scrapingbee", "bright-data", "zyte"],
    sources: [
      { label: "Apify pricing", url: "https://apify.com/pricing" },
      { label: "Apify MCP", url: "https://mcp.apify.com" },
      { label: "Apify MCP GitHub", url: "https://github.com/apify/apify-mcp-server" },
      { label: "Apify home", url: "https://apify.com/" },
    ],
  },
  {
    slug: "scrapingbee",
    name: "ScrapingBee",
    website: "https://www.scrapingbee.com",
    category: "web scraping API",
    altNoun: "ScrapingBee",
    whatItIs:
      "A managed web scraping API focused on HTML fetching with optional JavaScript rendering, proxy tiers, extraction helpers and dedicated site APIs, plus an MCP server.",
    pricingModel:
      "Monthly credit plans from Hobby $19 / 75,000 credits; Freelance $49 / 250,000; Startup $99 / 1,000,000; Business $249 / 3,000,000, plus larger enterprise tiers. Signup offers 1,000 free credits. Credit cost depends on proxy and render options.",
    pricingSourceUrl: "https://www.scrapingbee.com/pricing/",
    pricingChecked: CHECKED,
    openSource: "No (proprietary SaaS)",
    selfHostable: "No",
    mcpServer: "Yes (mcp.scrapingbee.com)",
    mcpSourceUrl: "https://mcp.scrapingbee.com/",
    mainCapabilities: [
      "HTML API with optional headless rendering",
      "premium and stealth proxy options",
      "screenshots and extraction rules",
      "dedicated APIs (Google, Amazon, Walmart, YouTube and others)",
      "MCP server for agents",
    ],
    bestFitUseCase:
      "Teams that need a proxy-backed HTML scraper API with dedicated vertical endpoints and managed unblocking features.",
    whenToChooseThem: [
      "You primarily need HTML/raw page fetch with explicit proxy tier control.",
      "You want ScrapingBee's dedicated Google, Amazon, Walmart or YouTube APIs.",
      "You prefer their credit multipliers for JS rendering and premium proxies.",
    ],
    alternativesIntro:
      "ScrapingBee is built around HTML fetch, proxies and dedicated scrapers. Webcrawl is built around agent workflows: search, scrape to markdown, crawl, map, extract and MCP, with an MIT engine you can self-host.",
    compareIntro:
      "Choose ScrapingBee when proxy-tier HTML scraping is the product. Choose Webcrawl when you want an open-source agent web API with crawl/map/search and hosted MCP.",
    table: {
      openSource: "No (proprietary)",
      selfHostable: "No",
      mcp: "Yes, https://mcp.scrapingbee.com/",
      freeTier: "1,000 free credits on signup (per ScrapingBee marketing/MCP pages)",
      paidPlans: "Hobby $19 / 75k credits; Startup $99 / 1M; Business $249 / 3M; larger enterprise tiers",
      coreCapabilities: "HTML API, JS rendering options, proxies, dedicated scrapers, MCP",
    },
    switchNotes: [
      "Swap HTML API calls for Webcrawl /v1/scrape when you need markdown or JSON for agents.",
      "Use /v1/crawl and /v1/map for multi-page discovery instead of hand-rolled URL queues.",
      "Point MCP clients at https://webcrawl.app/mcp with the same agent client you used for ScrapingBee MCP.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a ScrapingBee alternative?",
        answer:
          "Yes for agent-oriented search/scrape/crawl workflows. ScrapingBee remains stronger when you need their proxy tiers or dedicated retailer/search APIs.",
      },
      {
        question: "Does ScrapingBee offer MCP?",
        answer:
          "Yes. ScrapingBee documents an MCP server at mcp.scrapingbee.com that uses your ScrapingBee API key.",
      },
      {
        question: "Is ScrapingBee open source?",
        answer:
          "No. ScrapingBee is a proprietary hosted scraping API. Webcrawl's engine is MIT and self-hostable.",
      },
      {
        question: "How do free tiers compare?",
        answer:
          "ScrapingBee advertises 1,000 free credits on signup. Webcrawl includes 1,000 free credits every month on the hosted product.",
      },
    ],
    relatedSlugs: ["scraperapi", "scrapfly", "zyte", "firecrawl"],
    sources: [
      { label: "ScrapingBee pricing", url: "https://www.scrapingbee.com/pricing/" },
      { label: "ScrapingBee docs", url: "https://www.scrapingbee.com/documentation/" },
      { label: "ScrapingBee MCP", url: "https://mcp.scrapingbee.com/" },
      { label: "ScrapingBee home", url: "https://www.scrapingbee.com/" },
    ],
  },
  {
    slug: "scraperapi",
    name: "ScraperAPI",
    website: "https://www.scraperapi.com",
    category: "web scraping API",
    altNoun: "ScraperAPI",
    whatItIs:
      "A hosted web scraping API for URL-in data collection, with structured endpoints for popular domains, DataPipeline automation, geotargeting and an MCP server for agents.",
    pricingModel:
      "7-day trial with 5,000 API credits; Free plan with 1,000 credits (max 5 concurrent connections). Paid from Hobby $49 / 100,000 credits; Startup $149 / 1,000,000; Business $299 / 3,000,000; Scaling $475 / 5,000,000, plus Professional, Advanced and Enterprise. Credit cost varies by domain and parameters.",
    pricingSourceUrl: "https://www.scraperapi.com/pricing/",
    pricingChecked: SCRAPERAPI_CHECKED,
    openSource: "No (proprietary SaaS)",
    selfHostable: "No for the ScraperAPI platform (they document a local MCP server package that still calls their hosted API)",
    selfHostableSourceUrl: "https://docs.scraperapi.com/integrations/llm-integrations/mcp-server",
    mcpServer: "Yes (hosted at mcp.scraperapi.com; local Python package also documented)",
    mcpSourceUrl: "https://docs.scraperapi.com/integrations/llm-integrations/mcp-server",
    mainCapabilities: [
      "scraping API endpoint",
      "structured data endpoints for popular domains",
      "Async Scraper and DataPipeline",
      "geotargeting",
      "MCP server for agents",
      "crawler access on paid plans",
    ],
    bestFitUseCase:
      "Production scraping pipelines that want one hosted API for proxies, retries and domain-specific credit pricing without running their own fetch stack.",
    whenToChooseThem: [
      "You need ScraperAPI's domain-specific credit pricing and Ultra Premium options published on their pricing page.",
      "Your workload is mostly URL-in HTML or structured-endpoint out with plan-tier concurrent threads.",
      "You rely on their DataPipeline or structured parsing products for popular domains.",
    ],
    alternativesIntro:
      "Looking for ScraperAPI alternatives? Webcrawl is an MIT agent web API: scrape to markdown, crawl, map, search, extract and MCP, with self-hosting when you want the engine in your own infra. ScraperAPI remains a hosted proxy scrape API with domain-priced credits.",
    compareIntro:
      "Webcrawl vs ScraperAPI: we optimize for agent-ready scrape, crawl, search and MCP with an MIT license. ScraperAPI optimizes for managed proxy fetching at scale with domain-specific credits. Use this page when you are weighing an open-source agent toolkit against a hosted proxy scrape API.",
    table: {
      openSource: "No (proprietary)",
      selfHostable: "No for the platform; local MCP package still uses their API",
      mcp: "Yes (mcp.scraperapi.com; local Python package documented)",
      freeTier: "1,000 free credits; 7-day trial with 5,000 credits",
      paidPlans: "Hobby $49 / 100k; Startup $149 / 1M; Business $299 / 3M; Scaling $475 / 5M+",
      coreCapabilities: "scrape API, structured endpoints, geotargeting, crawler, MCP, DataPipeline",
    },
    switchNotes: [
      "Replace ScraperAPI fetch calls with POST /v1/scrape for markdown-oriented agent input. See /web-scraping-api and /docs/scrape.",
      "Use /v1/crawl when you previously scripted multi-URL batches yourself, and /v1/map to discover URLs first.",
      "Point MCP clients at https://webcrawl.app/mcp or run npx @webcrawl/mcp with WEBCRAWL_API_KEY instead of mcp.scraperapi.com.",
    ],
    faqs: [
      {
        question: "What is a good ScraperAPI alternative?",
        answer:
          "Webcrawl is a strong ScraperAPI alternative when you want scrape to markdown, crawl, search, extract and MCP in one MIT API, with 1,000 free credits a month and self-hosting. Stay on ScraperAPI when you need their domain-priced credits, Ultra Premium options or structured endpoints for popular domains. Overview: /alternatives/scraperapi.",
      },
      {
        question: "Is there an open source ScraperAPI alternative?",
        answer:
          "Yes. Webcrawl publishes an MIT engine on GitHub you can self-host, plus a hosted API. ScraperAPI is a proprietary hosted service; their documented local MCP package still calls their API rather than running a full open-source scrape engine.",
      },
      {
        question: "How do ScraperAPI and Webcrawl pricing models differ?",
        answer:
          "ScraperAPI's Hobby plan is $49 / 100,000 credits, with free 1,000 credits and a 7-day trial of 5,000 credits; credit cost varies by domain and parameters on their pricing page. Webcrawl Pro starts at $20 / 10,000 credits, with 1,000 free credits a month and live endpoint costs on GET /health. Credit definitions differ, so compare workloads on each vendor's schedule.",
      },
      {
        question: "How do I migrate from ScraperAPI to Webcrawl?",
        answer:
          "Map ScraperAPI URL fetches to POST /v1/scrape for markdown, use /v1/crawl and /v1/map for multi-page jobs, and /v1/search when you need live web search. Point MCP clients at https://webcrawl.app/mcp or run npx @webcrawl/mcp with WEBCRAWL_API_KEY. Auth uses Authorization: Bearer or X-API-Key. See /docs and /compare/scraperapi.",
      },
      {
        question: "Does ScraperAPI offer MCP, and how does Webcrawl compare?",
        answer:
          "Yes. ScraperAPI documents a hosted MCP at mcp.scraperapi.com and a local Python package. Webcrawl offers hosted MCP at https://webcrawl.app/mcp and local @webcrawl/mcp, plus MIT self-hosting of the scrape/crawl/search engine itself.",
      },
    ],
    relatedSlugs: ["scrapingbee", "zyte", "firecrawl", "scrapfly"],
    sources: [
      { label: "ScraperAPI pricing", url: "https://www.scraperapi.com/pricing/" },
      { label: "ScraperAPI home", url: "https://www.scraperapi.com/" },
      { label: "ScraperAPI MCP server docs", url: "https://docs.scraperapi.com/integrations/llm-integrations/mcp-server" },
    ],
  },
  {
    slug: "bright-data",
    name: "Bright Data",
    website: "https://brightdata.com",
    category: "proxy and web data infrastructure",
    altNoun: "Bright Data",
    whatItIs:
      "An enterprise web data company offering proxy networks, Web Scraper API, SERP API, unlocking tools, datasets and an MCP server for agent access.",
    pricingModel:
      "Product-specific pricing. Web Scraper API: Free 5K records/month; pay as you go $1.5 / 1K records; Scale $499 / month with 384,000 records. MCP Server: Free 5K requests/month; pay as you go $1.5 / 1K requests; Scale $499 / month.",
    pricingSourceUrl: "https://brightdata.com/pricing/web-scraper",
    pricingChecked: CHECKED,
    openSource: "No (proprietary platform; some tools/SDKs may be public)",
    selfHostable: "No for the Bright Data platform",
    mcpServer: "Yes",
    mcpSourceUrl: "https://brightdata.com/pricing/mcp-server",
    mainCapabilities: [
      "residential and other proxy networks",
      "Web Scraper API",
      "SERP API",
      "Web Unlocker and Scraping Browser",
      "datasets and MCP server",
    ],
    bestFitUseCase:
      "Enterprises that need proxy infrastructure, unlocking and large-scale web data collection under one vendor.",
    whenToChooseThem: [
      "You need Bright Data's proxy networks as a primary product.",
      "You want their Scraping Browser or Web Unlocker stack.",
      "You require enterprise contracting, datasets or compliance packaging they advertise.",
    ],
    alternativesIntro:
      "Bright Data is infrastructure-heavy: proxies, unlockers and scraper APIs. Webcrawl is a lightweight MIT agent API for search, scrape, crawl, map and extract when you want open-source ownership and simple credit pricing.",
    compareIntro:
      "Bright Data competes on network scale and unlocking. Webcrawl competes on open-source agent ergonomics. Pick based on whether you are buying infrastructure or a developer web toolkit.",
    table: {
      openSource: "Proprietary platform",
      selfHostable: "No (hosted platform)",
      mcp: "Yes (Bright Data MCP Server product)",
      freeTier: "Web Scraper API: 5K records/month; MCP: 5K requests/month",
      paidPlans: "Scraper API PAYG $1.5/1K records; Scale $499/mo with 384k records (similar MCP tiers)",
      coreCapabilities: "proxies, scraper API, SERP, unlocker, browser, datasets, MCP",
    },
    switchNotes: [
      "If you only need page markdown and site crawls for agents, map those jobs to Webcrawl /v1/scrape and /v1/crawl.",
      "Use Webcrawl MCP for a single agent tool surface instead of Bright Data MCP when proxy networks are not required.",
      "Keep Bright Data when residential IP inventory itself is the requirement.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Bright Data alternative?",
        answer:
          "For agent search/scrape/crawl APIs, yes. For buying proxy networks or unlocking browsers as infrastructure, Bright Data remains the closer fit.",
      },
      {
        question: "Does Bright Data have MCP?",
        answer:
          "Yes. Bright Data publishes MCP Server pricing with a free tier of 5,000 requests a month and paid tiers.",
      },
      {
        question: "How does free usage compare?",
        answer:
          "Bright Data's Web Scraper API free tier lists 5,000 records a month. Webcrawl lists 1,000 free credits a month. Units differ; compare against your workload.",
      },
      {
        question: "Is Bright Data open source?",
        answer:
          "Bright Data's platform is proprietary. Webcrawl's engine is MIT-licensed and self-hostable.",
      },
    ],
    relatedSlugs: ["oxylabs", "zyte", "scraperapi", "browserbase"],
    sources: [
      { label: "Bright Data Web Scraper API pricing", url: "https://brightdata.com/pricing/web-scraper" },
      { label: "Bright Data MCP pricing", url: "https://brightdata.com/pricing/mcp-server" },
      { label: "Bright Data pricing hub", url: "https://brightdata.com/pricing" },
    ],
  },
  {
    slug: "jina-reader",
    name: "Jina Reader",
    website: "https://jina.ai/reader",
    category: "URL-to-markdown reader API",
    altNoun: "Jina Reader",
    whatItIs:
      "Jina AI's Reader API converts URLs to LLM-friendly markdown via r.jina.ai, with search via s.jina.ai and a remote MCP server at mcp.jina.ai/v1.",
    pricingModel:
      "Token-based API billing across Jina Search Foundation products. Reader works without a key at 20 RPM; a free API key raises Reader to 500 RPM. Search (s.jina.ai) requires a key and bills a fixed token amount starting from 10,000 tokens per request on Jina's public table.",
    pricingSourceUrl: "https://jina.ai/api-dashboard/pricing/",
    pricingChecked: JINA_CHECKED,
    openSource: "Yes (Apache-2.0 Reader repo on GitHub; hosted SaaS storage layer is not in the open-source branch)",
    openSourceSourceUrl: "https://github.com/jina-ai/reader",
    selfHostable: "Yes for the open-source Reader branch (Docker image documented on GitHub); hosted r.jina.ai/s.jina.ai is the common SaaS path",
    selfHostableSourceUrl: "https://github.com/jina-ai/reader",
    mcpServer: "Yes (https://mcp.jina.ai/v1)",
    mcpSourceUrl: "https://github.com/jina-ai/mcp",
    mainCapabilities: [
      "r.jina.ai URL to markdown",
      "s.jina.ai web search",
      "embeddings and reranker APIs on the same key family",
      "remote MCP tools for read/search/rerank",
    ],
    bestFitUseCase:
      "Quick URL-to-markdown grounding and search for LLM apps, especially when you already use Jina embeddings or rerankers.",
    whenToChooseThem: [
      "You want the r.jina.ai prepend pattern for one-off URL reads.",
      "You already buy Jina tokens for embeddings/rerank and want Reader on the same key.",
      "You need Jina's search foundation tools through mcp.jina.ai.",
    ],
    alternativesIntro:
      "A good Jina Reader alternative turns URLs into LLM-ready markdown and often adds crawl, search and MCP in one stack. Webcrawl does that with scrape to markdown, plus crawl, map, search and extract under MIT, with 1,000 free monthly credits on the hosted API. Jina Reader remains a strong fit when you want the r.jina.ai prepend pattern or already buy Jina Search Foundation tokens.",
    compareIntro:
      "Both turn pages into LLM-ready text. Jina Reader is a URL-to-markdown and search API with token billing and remote MCP. Webcrawl is an MIT scrape, crawl, map, search and extract API with hosted credits, MCP and self-hosting. Use this page for a sourced side-by-side, not a feature checklist swap.",
    table: {
      openSource: "Apache-2.0 Reader repo; hosted SaaS storage not in OSS branch",
      selfHostable: "Yes for OSS Reader branch (Docker documented); hosted API common",
      mcp: "Yes, https://mcp.jina.ai/v1",
      freeTier: "Reader without key at 20 RPM; free API key raises Reader to 500 RPM",
      paidPlans: "Token top-ups for Search Foundation APIs (see Jina pricing dashboard)",
      coreCapabilities: "read URL, search, embeddings, rerank, MCP",
    },
    switchNotes: [
      "Replace r.jina.ai reads with POST /v1/scrape for markdown. Product overview: /url-to-markdown and /glossary/html-to-markdown.",
      "Use /v1/search when you previously called s.jina.ai. See /search and /mcp/web-search.",
      "Point MCP clients from https://mcp.jina.ai/v1 to https://webcrawl.app/mcp or npx @webcrawl/mcp. Keep Jina embeddings/rerank if needed. Setup: /docs and /tools/html-to-markdown.",
    ],
    faqs: [
      {
        question: "What can I use instead of Jina Reader to turn URLs into markdown?",
        answer:
          "Webcrawl is a strong Jina Reader alternative for URL to markdown: POST /v1/scrape returns Markdown for agents, and the same stack adds crawl, map, search, extract and MCP under MIT. Start on /url-to-markdown or the free /tools/html-to-markdown converter. Side-by-side: /compare/jina-reader.",
      },
      {
        question: "Is there an open-source Jina Reader alternative?",
        answer:
          "Yes. Webcrawl publishes an MIT engine you can self-host, plus a hosted API with 1,000 free credits a month. Jina's Reader GitHub project is Apache-2.0 and documents Docker self-hosting for the open-source branch; the hosted r.jina.ai SaaS storage layer is not included there.",
      },
      {
        question: "Does Jina Reader support MCP, and does Webcrawl?",
        answer:
          "Yes. Jina publishes a remote MCP server at https://mcp.jina.ai/v1 with read, search and related tools. Webcrawl hosts MCP at https://webcrawl.app/mcp and offers local npx @webcrawl/mcp. Agent setup: /mcp/web-search and /docs.",
      },
      {
        question: "How do Jina Reader and Webcrawl billing differ?",
        answer:
          "Jina bills tokens across Search Foundation APIs. Reader works without a key at 20 RPM, and a free API key raises Reader to 500 RPM; s.jina.ai search bills a fixed token amount starting from 10,000 tokens per request on their pricing table. Webcrawl bills endpoint credits on /pricing with 1,000 free credits a month and live costs on GET /health.",
      },
      {
        question: "Can I self-host Jina Reader or Webcrawl?",
        answer:
          "Yes for both open-source paths. Jina documents an Apache-2.0 Reader branch with a published Docker image. Webcrawl is MIT and self-hostable from webcrawl, with a hosted credit API as well. Overview: /alternatives/jina-reader.",
      },
      {
        question: "When should I keep Jina Reader?",
        answer:
          "Keep Jina Reader when the r.jina.ai prepend pattern, s.jina.ai search on the same key family, or Jina embeddings/rerank are central to your stack. Choose Webcrawl when you want scrape to markdown plus crawl, map, search and MCP under MIT credits. Related: /alternatives/tavily and /alternatives.",
      },
    ],
    relatedSlugs: ["firecrawl", "crawl4ai", "tavily", "exa"],
    sources: [
      { label: "Jina Reader", url: "https://jina.ai/reader" },
      { label: "Jina API pricing", url: "https://jina.ai/api-dashboard/pricing/" },
      { label: "Jina Reader GitHub (Apache-2.0)", url: "https://github.com/jina-ai/reader" },
      { label: "Jina MCP GitHub", url: "https://github.com/jina-ai/mcp" },
      { label: "Jina remote MCP (mcp.jina.ai/v1)", url: "https://mcp.jina.ai/v1" },
    ],
  },
  {
    slug: "crawl4ai",
    name: "Crawl4AI",
    website: "https://docs.crawl4ai.com/",
    category: "open-source LLM crawler",
    altNoun: "Crawl4AI",
    whatItIs:
      "An Apache-2.0 Python crawler for LLM-ready markdown, with optional self-hosting and a Crawl4AI Cloud API that adds hosted scrape, extract, search and MCP.",
    pricingModel:
      "Open-source library and self-hosting are free (you pay infra). Crawl4AI Cloud: 1,000 free credits every month; paid plans from $10/month with higher rate limits, per their docs homepage.",
    pricingSourceUrl: "https://docs.crawl4ai.com/",
    pricingChecked: CHECKED,
    openSource: "Yes (Apache-2.0)",
    openSourceSourceUrl: "https://github.com/unclecode/crawl4ai",
    selfHostable: "Yes (pip package and Docker)",
    selfHostableSourceUrl: "https://docs.crawl4ai.com/",
    mcpServer: "Yes on Crawl4AI Cloud (api.crawl4ai.com/mcp)",
    mcpSourceUrl: "https://docs.crawl4ai.com/",
    mainCapabilities: [
      "local AsyncWebCrawler to markdown",
      "structured extraction strategies",
      "Docker self-host server",
      "Cloud /scrape, /extract, /search, /serp, /answer",
      "Cloud MCP",
    ],
    bestFitUseCase:
      "Python teams that want an Apache-2.0 crawler in-process or in Docker, with an optional hosted cloud API.",
    whenToChooseThem: [
      "Your stack is Python-first and you want AsyncWebCrawler in-process.",
      "You prefer Apache-2.0 over MIT and already invest in Crawl4AI configs.",
      "You want their adaptive crawling and extraction strategy ecosystem.",
    ],
    alternativesIntro:
      "Crawl4AI and Webcrawl are both open-source crawlers for agents. Webcrawl's MIT engine ships npm packages, a TypeScript-friendly hosted API and MCP at webcrawl.app, while Crawl4AI centers on Python and Apache-2.0.",
    compareIntro:
      "Two open-source options. Crawl4AI is Python/Apache-2.0 with a new cloud. Webcrawl is MIT with npm packages and a hosted credit API. Compare licenses, language fit and hosted plans.",
    table: {
      openSource: "Apache-2.0",
      selfHostable: "Yes (pip and Docker)",
      mcp: "Yes on Cloud (api.crawl4ai.com/mcp)",
      freeTier: "Library free; Cloud 1,000 credits/month",
      paidPlans: "Cloud plans from $10/month (per Crawl4AI docs homepage)",
      coreCapabilities: "local crawl, extract, Cloud scrape/search/serp/answer, MCP",
    },
    switchNotes: [
      "If you used Cloud /scrape, call Webcrawl /v1/scrape with the same URL list pattern.",
      "For local engines, evaluate webcrawl CLI/MCP packages alongside Crawl4AI's Python API.",
      "Move agent MCP config from api.crawl4ai.com/mcp to https://webcrawl.app/mcp when hosting on Webcrawl.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Crawl4AI alternative?",
        answer:
          "Yes. Both are open-source crawlers aimed at LLM/agent use. Language ecosystem and license (MIT vs Apache-2.0) are the main forks.",
      },
      {
        question: "Which is more self-host friendly?",
        answer:
          "Both are. Crawl4AI documents pip and Docker self-hosting. Webcrawl documents self-hosting from webcrawl and npm packages.",
      },
      {
        question: "Do both offer free cloud credits?",
        answer:
          "Crawl4AI Cloud and Webcrawl both publish 1,000 free credits a month on their hosted products.",
      },
      {
        question: "Does Crawl4AI have MCP?",
        answer:
          "Crawl4AI Cloud documents an MCP endpoint at api.crawl4ai.com/mcp. Webcrawl hosts MCP at webcrawl.app/mcp.",
      },
    ],
    relatedSlugs: ["firecrawl", "scrapling", "tavily", "jina-reader"],
    sources: [
      { label: "Crawl4AI docs", url: "https://docs.crawl4ai.com/" },
      { label: "Crawl4AI GitHub", url: "https://github.com/unclecode/crawl4ai" },
    ],
  },
  {
    slug: "scrapling",
    name: "Scrapling",
    website: "https://scrapling.readthedocs.io/en/latest/",
    category: "open-source Python scraping framework",
    altNoun: "Scrapling",
    whatItIs:
      "A BSD-3-Clause Python web scraping framework with HTTP and stealth fetchers, adaptive parsing, spiders, CLI, Docker images, and a local MCP server for AI agents.",
    pricingModel:
      "Open-source library: free via PyPI and Docker (you pay your own infra). Scrapling's docs describe no per-use library fees. Optional GitHub Sponsors support the project. No Scrapling-hosted credit SaaS is published on their docs or GitHub.",
    pricingSourceUrl: "https://scrapling.readthedocs.io/en/latest/tutorials/replacing_ai.html",
    pricingChecked: SCRAPLING_CHECKED,
    openSource: "Yes (BSD-3-Clause)",
    openSourceSourceUrl: "https://github.com/D4Vinci/Scrapling/blob/main/LICENSE",
    selfHostable: "Yes (pip package and Docker images)",
    selfHostableSourceUrl: "https://scrapling.readthedocs.io/en/latest/",
    mcpServer: "Yes (local via scrapling mcp / scrapling[ai])",
    mcpSourceUrl: "https://scrapling.readthedocs.io/en/latest/ai/mcp-server.html",
    mainCapabilities: [
      "Fetcher and StealthyFetcher sessions",
      "adaptive parsing and CSS/XPath selection",
      "spiders with concurrent crawl and exports",
      "RAG-ready markdown via page.markdown()",
      "CLI and interactive shell",
      "local MCP server for agents",
    ],
    bestFitUseCase:
      "Python teams that want an in-process scraping framework with stealth fetchers, adaptive parsing and a self-run MCP server.",
    whenToChooseThem: [
      "Your stack is Python-first and you want Scrapling's Fetcher/StealthyFetcher API in-process.",
      "You need adaptive element tracking and spider templates inside a library, not a hosted credit API.",
      "You want to run Scrapling's MCP locally with pip install scrapling[ai] or their Docker image.",
    ],
    alternativesIntro:
      "Scrapling is a BSD-3 Python scraping framework you install and run yourself. If you want agents on a hosted scrape, crawl, map and search API with MCP and markdown, Webcrawl is the alternative: MIT engine, 1,000 free monthly credits, or self-host.",
    compareIntro:
      "Scrapling is a BSD-3 Python library with fetchers, spiders and a local MCP server. Webcrawl is a hosted MIT scrape API with MCP and markdown for agents, plus self-host. Choose Scrapling for in-process Python; choose Webcrawl for a Firecrawl-shaped API.",
    table: {
      openSource: "BSD-3-Clause",
      selfHostable: "Yes (pip and Docker)",
      mcp: "Yes, local scrapling mcp (pip install scrapling[ai])",
      freeTier: "Library and Docker free (you pay infra)",
      paidPlans: "No Scrapling-hosted credit SaaS published; optional GitHub Sponsors",
      coreCapabilities: "fetchers, stealth, adaptive parse, spiders, markdown, CLI, local MCP",
    },
    switchNotes: [
      "Map Scrapling page fetches to Webcrawl POST /v1/scrape when you want hosted markdown over REST. See /url-to-markdown and /web-scraping-api.",
      "Map spider-style site collection to POST /v1/crawl and /v1/map.",
      "Point agent MCP clients at https://webcrawl.app/mcp or npx @webcrawl/mcp instead of a local scrapling mcp process when you want a hosted MCP. See /docs.",
    ],
    faqs: [
      {
        question: "What is Scrapling?",
        answer:
          "Scrapling is an open-source BSD-3-Clause Python web scraping framework with HTTP and stealth fetchers, adaptive parsing, spiders, CLI, Docker images and a local MCP server. See the Scrapling docs and GitHub for the canonical description.",
      },
      {
        question: "Is Webcrawl a Scrapling alternative?",
        answer:
          "Yes when you want a hosted or self-hosted REST API and MCP for agents with markdown output. Scrapling remains a better fit when you want a Python scraping framework in-process. See /compare/scrapling for the side-by-side.",
      },
      {
        question: "When should I pick Scrapling vs a hosted scrape API?",
        answer:
          "Pick Scrapling when your stack is Python-first and you want Fetcher/StealthyFetcher, adaptive parsing and spiders in-process. Pick a hosted API like Webcrawl when agents need scrape, crawl, map and search over REST or MCP without running the library yourself. Product overview: /web-scraping-api.",
      },
      {
        question: "Does Scrapling have an MCP server?",
        answer:
          "Yes. Scrapling documents a local MCP server (pip install scrapling[ai], then scrapling mcp). Webcrawl offers hosted MCP at webcrawl.app/mcp and local @webcrawl/mcp. Setup: /docs.",
      },
      {
        question: "How do hosting and pricing differ?",
        answer:
          "Scrapling is free via PyPI and Docker; you pay your own infra. Optional GitHub Sponsors support the project. Webcrawl publishes a hosted credit API with 1,000 free credits a month and no card, plus MIT self-hosting from webcrawl. See /pricing.",
      },
    ],
    relatedSlugs: ["crawl4ai", "firecrawl", "jina-reader", "spider"],
    sources: [
      { label: "Scrapling docs", url: "https://scrapling.readthedocs.io/en/latest/" },
      { label: "Scrapling GitHub", url: "https://github.com/D4Vinci/Scrapling" },
      { label: "Scrapling LICENSE (BSD-3-Clause)", url: "https://github.com/D4Vinci/Scrapling/blob/main/LICENSE" },
      { label: "Scrapling MCP server guide", url: "https://scrapling.readthedocs.io/en/latest/ai/mcp-server.html" },
      { label: "Scrapling cost comparison tutorial", url: "https://scrapling.readthedocs.io/en/latest/tutorials/replacing_ai.html" },
      { label: "Scrapling on PyPI", url: "https://pypi.org/project/scrapling/" },
    ],
  },
  {
    slug: "tavily",
    name: "Tavily",
    website: "https://tavily.com",
    category: "AI web search API",
    altNoun: "Tavily",
    whatItIs:
      "A web layer for AI agents: real-time search, page extraction, site crawl and map, and cited research, returned as LLM-ready content, with remote MCP at mcp.tavily.com.",
    pricingModel:
      "Researcher free plan with 1,000 API credits/month (no card); Project $30 / 4,000 credits; Bootstrap $100 / 15,000; Startup $220 / 38,000; Growth $500 / 100,000; pay as you go at $0.008 per credit. Search, extract, map and crawl credit costs vary by depth.",
    pricingSourceUrl: "https://docs.tavily.com/documentation/api-credits",
    pricingChecked: TAVILY_CHECKED,
    openSource: "Proprietary hosted API; public client SDKs and tavily-mcp are MIT on GitHub",
    openSourceSourceUrl: "https://github.com/tavily-ai/tavily-mcp",
    selfHostable: "No for the hosted Tavily API",
    mcpServer: "Yes (https://mcp.tavily.com/mcp/)",
    mcpSourceUrl: "https://docs.tavily.com/documentation/mcp",
    mainCapabilities: [
      "Tavily Search (basic and advanced depth)",
      "Extract clean page content for LLMs",
      "Crawl and Map sites",
      "Research tasks with cited reports",
      "Remote MCP for agent clients",
    ],
    bestFitUseCase:
      "Agent frameworks that need grounded web search, extraction and research-style workflows with Tavily credit billing.",
    whenToChooseThem: [
      "Your primary job is agent web search and research with Tavily's relevance and Research product.",
      "You are already integrated with Tavily SDKs or their remote MCP URL.",
      "You want Tavily's published search-depth and Research credit model from their credits docs.",
    ],
    alternativesIntro:
      "Developers looking for Tavily alternatives usually want web search plus page content for LLMs and agents, MCP access, and often an open-source or self-hostable option. Webcrawl covers search, scrape to markdown, crawl, map and extract over REST and MCP, with an MIT engine you can self-host and 1,000 free monthly credits on the hosted API.",
    compareIntro:
      "Both give agents live web access. Tavily is a hosted search, extract, crawl, map and research API with MCP. Webcrawl is an MIT search and scrape API with markdown for agents, hosted credits, MCP and self-hosting. Use this page for a sourced side-by-side, not a feature checklist swap.",
    table: {
      openSource: "Proprietary API; client SDKs and tavily-mcp MIT on GitHub",
      selfHostable: "No for the hosted API",
      mcp: "Yes, https://mcp.tavily.com/mcp/",
      freeTier: "1,000 API credits / month, no card",
      paidPlans: "Project $30 / 4k; Bootstrap $100 / 15k; Startup $220 / 38k; Growth $500 / 100k; PAYG $0.008/credit",
      coreCapabilities: "search, extract, crawl, map, research, MCP",
    },
    switchNotes: [
      "Map Tavily search calls to POST /v1/search. Product overview: /search.",
      "Map extract and page-read flows to /v1/scrape (markdown) or /v1/extract. See /url-to-markdown and /web-scraping-api.",
      "Map crawl/map flows to /v1/crawl and /v1/map. Point MCP clients from https://mcp.tavily.com/mcp/ to https://webcrawl.app/mcp or npx @webcrawl/mcp. Setup: /docs and /blog/how-to-give-ai-agent-web-access.",
    ],
    faqs: [
      {
        question: "What should I look for in a Tavily alternative?",
        answer:
          "Most teams replacing Tavily want live web search, clean page content for LLMs, MCP for agents, and clear credits. Some also want an open-source or self-hostable engine. Webcrawl covers search, scrape to markdown, crawl, map and extract over REST and MCP under MIT. Side-by-side: /compare/tavily.",
      },
      {
        question: "Is Webcrawl a Tavily alternative or competitor?",
        answer:
          "Yes when you want search plus scrape/crawl/extract, MCP, and MIT self-hosting. Tavily remains a strong fit when you want their Research product and hosted search-depth credit model. Overview: /alternatives/tavily.",
      },
      {
        question: "Who are Tavily's competitors for agent web search?",
        answer:
          "Common Tavily competitors in the same agent-web space include Exa (neural search), Serper and SerpAPI (SERP JSON), Firecrawl and Crawl4AI (scrape/crawl APIs), and Webcrawl (MIT search/scrape/crawl with MCP). Compare facts on /compare/tavily, /compare/exa and /alternatives.",
      },
      {
        question: "Does Tavily support MCP, and does Webcrawl?",
        answer:
          "Yes. Tavily documents a remote MCP server at https://mcp.tavily.com/mcp/. Webcrawl hosts MCP at https://webcrawl.app/mcp and offers local npx @webcrawl/mcp. Agent setup: /blog/how-to-give-ai-agent-web-access and /docs.",
      },
      {
        question: "Is Tavily open source or self-hostable?",
        answer:
          "Tavily's hosted API is proprietary. Public client SDKs and the tavily-mcp package are MIT on GitHub, but that is not a self-host of the Tavily API. Webcrawl's engine is MIT and self-hostable from webcrawl, with a hosted credit API as well.",
      },
      {
        question: "How do free credits and paid plans compare?",
        answer:
          "Tavily's Researcher plan and Webcrawl's free hosted plan both include 1,000 credits a month with no card. Tavily documents Project $30 / 4,000 credits, Bootstrap $100 / 15,000, Startup $220 / 38,000, Growth $500 / 100,000 and PAYG at $0.008 per credit. Webcrawl Pro starts at $20 / 10,000 credits on /pricing. Credit definitions differ by endpoint.",
      },
    ],
    relatedSlugs: ["exa", "firecrawl", "crawl4ai", "serper"],
    sources: [
      { label: "Tavily pricing page", url: "https://tavily.com/pricing" },
      { label: "Tavily API credits docs", url: "https://docs.tavily.com/documentation/api-credits" },
      { label: "Tavily MCP docs", url: "https://docs.tavily.com/documentation/mcp" },
      { label: "Tavily docs home", url: "https://docs.tavily.com/" },
      { label: "tavily-mcp GitHub (MIT)", url: "https://github.com/tavily-ai/tavily-mcp" },
    ],
  },
  {
    slug: "exa",
    name: "Exa",
    website: "https://exa.ai",
    category: "neural web search API",
    altNoun: "Exa",
    whatItIs:
      "A search and contents API for AI agents with neural/web search, contents, answer, monitors, agent APIs and a hosted MCP server at mcp.exa.ai/mcp.",
    pricingModel:
      "Pay-as-you-go prepaid credits (Developer plan). Free Starter: $10 in credits that reset monthly (up to 2,500 Lite searches), no payment method required, plus a one-time $10 onboarding bonus after dashboard onboarding. Search from $4 / 1k requests (lite); Contents $1 / 1k pages; Answer $5 / 1k; deeper search and Agent priced higher on their pricing page.",
    pricingSourceUrl: "https://exa.ai/pricing",
    pricingChecked: EXA_CHECKED,
    openSource: "No for the hosted API; exa-mcp-server is MIT on GitHub",
    openSourceSourceUrl: "https://github.com/exa-labs/exa-mcp-server",
    selfHostable: "No for the Exa search API",
    mcpServer: "Yes (https://mcp.exa.ai/mcp; local exa-mcp-server npm package also documented)",
    mcpSourceUrl: "https://exa.ai/docs/get-started/exa-mcp",
    mainCapabilities: [
      "Search API (lite, deep and related variants)",
      "Contents API",
      "Answer API",
      "Monitors and Agent API",
      "hosted MCP",
    ],
    bestFitUseCase:
      "Applications that need high-quality neural search and token-efficient page contents for agents.",
    whenToChooseThem: [
      "Search quality and Exa's index are the product requirement.",
      "You want Exa Agent / Websets style research workflows.",
      "You prefer dollar PAYG search pricing over crawl credits.",
    ],
    alternativesIntro:
      "A good Exa alternative for AI agents needs live web search, page content as markdown, MCP access, and clear credits. Webcrawl covers search, scrape to markdown, crawl, map and extract over REST and MCP, with an MIT engine you can self-host and 1,000 free monthly credits. Exa remains a strong fit when neural search quality and Exa's index are the main purchase. For Exa vs Firecrawl vs Webcrawl facts, see /compare/exa.",
    compareIntro:
      "Pick Exa when you need neural or semantic web search with contents and answer APIs. Pick Firecrawl when the job is scrape and crawl pages into markdown with a Firecrawl-shaped API. Pick Webcrawl when you want open-source MIT search plus scrape and crawl to clean markdown, with hosted credits and an MCP server. This page is a sourced Exa vs Firecrawl vs Webcrawl side-by-side for developers choosing web access for agents.",
    table: {
      openSource: "Proprietary hosted API; exa-mcp-server MIT on GitHub",
      selfHostable: "No for the Exa search API",
      mcp: "Yes, https://mcp.exa.ai/mcp",
      freeTier: "$10 free credits monthly (resets); one-time $10 onboarding bonus",
      paidPlans: "PAYG: Search from $4/1k; Contents $1/1k pages; Answer $5/1k; Agent effort-based",
      coreCapabilities: "search, contents, answer, monitors, agent, MCP",
    },
    switchNotes: [
      "Map Exa search calls to POST /v1/search. Product overview: /search and /mcp/web-search.",
      "Map contents/page-read flows to /v1/scrape for markdown. See /url-to-markdown and /docs/mcp.",
      "Point MCP clients from https://mcp.exa.ai/mcp to https://webcrawl.app/mcp or npx @webcrawl/mcp. Setup: /docs/mcp. For Firecrawl-shaped scrape/crawl, also see /compare/firecrawl and /alternatives/firecrawl.",
    ],
    faqs: [
      {
        question: "Is Exa or Firecrawl better for AI agents?",
        answer:
          "It depends on the job. Exa fits neural or semantic search, contents and answer APIs. Firecrawl fits scrape and crawl to markdown with a Firecrawl-shaped API. Webcrawl fits teams that want MIT search plus scrape and crawl to clean markdown, with hosted credits and MCP. Sourced table: /compare/exa. Alternatives overview: /alternatives/exa.",
      },
      {
        question: "Is there an open source alternative to Exa and Firecrawl?",
        answer:
          "Yes. Webcrawl publishes an MIT engine on GitHub you can self-host, plus a hosted API with 1,000 free credits a month. Exa's search API is proprietary and hosted; exa-mcp-server is MIT but still calls the hosted Exa API. Firecrawl's core server is AGPL-3.0 on GitHub, with an MIT MCP package. See /alternatives/exa and /alternatives/firecrawl.",
      },
      {
        question: "Can I self-host Exa, Firecrawl, or Webcrawl?",
        answer:
          "Exa's search API is hosted. Firecrawl documents self-hosting for core scrape, crawl, map and search, with some Cloud-only surfaces. Webcrawl's engine is MIT and self-hostable from the webcrawl repo, with a hosted credit API as well. Docs: /docs/mcp and /compare/firecrawl.",
      },
      {
        question: "Which of Exa, Firecrawl, and Webcrawl have an MCP server?",
        answer:
          "All three. Exa documents https://mcp.exa.ai/mcp and a local exa-mcp-server package. Firecrawl documents hosted MCP at mcp.firecrawl.dev and firecrawl-mcp. Webcrawl hosts MCP at https://webcrawl.app/mcp and offers local npx @webcrawl/mcp. Setup: /docs/mcp and /mcp/web-search.",
      },
      {
        question: "How do Exa, Firecrawl, and Webcrawl pricing models differ?",
        answer:
          "Exa documents $10 free credits that reset monthly (up to 2,500 Lite searches), plus a one-time $10 onboarding bonus, then PAYG from $4 / 1k Lite searches and $1 / 1k Contents pages. Firecrawl documents 1,000 free credits a month and credit plans from Hobby $19 / 5,000. Webcrawl documents 1,000 free credits a month with no card, and Pro from $20 / 10,000 credits on /pricing. Units are not 1:1 across vendors.",
      },
      {
        question: "When should we choose Webcrawl over Exa or Firecrawl?",
        answer:
          "Choose Webcrawl when you want one MIT toolkit for search plus scrape and crawl to clean markdown, with self-hosting, hosted credits and MCP. Keep Exa when neural search quality and Exa's index are the purchase. Keep Firecrawl when you already standardized on Firecrawl SDKs or Cloud-only surfaces. Related: /url-to-markdown, /compare/firecrawl and /alternatives.",
      },
    ],
    relatedSlugs: ["firecrawl", "tavily", "serpapi", "jina-reader"],
    sources: [
      { label: "Exa pricing", url: "https://exa.ai/pricing" },
      { label: "Exa home", url: "https://exa.ai/" },
      { label: "Exa MCP docs", url: "https://exa.ai/docs/get-started/exa-mcp" },
      { label: "Exa hosted MCP", url: "https://mcp.exa.ai/mcp" },
      { label: "exa-mcp-server on GitHub (MIT)", url: "https://github.com/exa-labs/exa-mcp-server" },
      { label: "Firecrawl pricing", url: "https://www.firecrawl.dev/pricing" },
      { label: "Firecrawl open source vs cloud", url: "https://docs.firecrawl.dev/contributing/open-source-or-cloud" },
      { label: "Firecrawl GitHub (AGPL-3.0)", url: "https://github.com/firecrawl/firecrawl" },
      { label: "Firecrawl MCP docs", url: "https://docs.firecrawl.dev/mcp-server" },
      { label: "Firecrawl MCP server (MIT)", url: "https://github.com/firecrawl/firecrawl-mcp-server" },
    ],
  },
  {
    slug: "serper",
    name: "Serper",
    website: "https://serper.dev",
    category: "Google SERP API",
    altNoun: "Serper",
    whatItIs:
      "A Google Search results API that returns structured SERP JSON for web, images, news, maps, places, videos, shopping, scholar, patents and autocomplete.",
    pricingModel:
      "Prepaid credit packs (not a monthly subscription). 2,500 free queries on signup. Paid packs from $50 / 50,000 credits ($1.00 per 1,000) up to $3,750 / 12.5M credits ($0.30 per 1,000). Credits valid 6 months.",
    pricingSourceUrl: "https://serper.dev/",
    pricingChecked: CHECKED,
    openSource: "No",
    selfHostable: "No",
    mcpServer: "No first-party MCP documented on serper.dev",
    mainCapabilities: [
      "Google organic SERP JSON",
      "images, news, maps, places, videos, shopping",
      "scholar, patents, autocomplete",
      "location and language parameters",
    ],
    bestFitUseCase:
      "Apps that need fast, low-cost Google SERP JSON without building a scraper.",
    whenToChooseThem: [
      "You specifically need Google SERP fields Serper returns.",
      "Prepaid packs at their published per-1k rates beat other SERP vendors for your volume.",
      "You do not need crawl/extract beyond search results.",
    ],
    alternativesIntro:
      "Serper is a SERP specialist. Webcrawl is a broader MIT agent web API. If you need search plus page scrape/crawl/extract, or self-hosting, Webcrawl covers more of the pipeline after the SERP.",
    compareIntro:
      "Serper wins on focused Google SERP pricing. Webcrawl wins when search is one step in a larger open-source scrape/crawl/extract workflow.",
    table: {
      openSource: "No",
      selfHostable: "No",
      mcp: "No first-party MCP on serper.dev",
      freeTier: "2,500 free queries on signup",
      paidPlans: "Prepaid packs from $50 / 50k credits; credits last 6 months",
      coreCapabilities: "Google SERP endpoints (search, images, news, maps, ...)",
    },
    switchNotes: [
      "Use POST /v1/search for live web search in Webcrawl.",
      "Follow with /v1/scrape on result URLs when you need full page markdown.",
      "Add Webcrawl MCP if your agents previously called Serper through a custom tool.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Serper alternative?",
        answer:
          "Partially. Webcrawl includes web search, but Serper is specialized for Google SERP JSON shapes. Choose based on whether you need Google SERP fields or a full crawl toolkit.",
      },
      {
        question: "Does Serper have an official MCP server?",
        answer:
          "We did not find a first-party MCP product on serper.dev. Webcrawl hosts MCP at webcrawl.app/mcp.",
      },
      {
        question: "How does pricing work on Serper?",
        answer:
          "Serper sells prepaid credit packs with a 6-month validity window, plus 2,500 free queries on signup.",
      },
      {
        question: "When should we keep Serper?",
        answer:
          "Keep Serper when Google SERP fidelity and their pack pricing are the entire requirement.",
      },
    ],
    relatedSlugs: ["serpapi", "tavily", "exa", "oxylabs"],
    sources: [
      { label: "Serper home / pricing", url: "https://serper.dev/" },
    ],
  },
  {
    slug: "serpapi",
    name: "SerpAPI",
    website: "https://serpapi.com",
    category: "search engine results API",
    altNoun: "SerpAPI",
    whatItIs:
      "A search engine results API with monthly plans, structured SERP JSON across many engines, Markdown search output, an Extract API for page scrape/map/crawl, hosted MCP at mcp.serpapi.com, and enterprise options like Legal Shield and ZeroTrace on higher tiers.",
    pricingModel:
      "Monthly plans from Free 250 searches; Starter $25 / 1,000; Developer $75 / 5,000; Production $150 / 15,000; then higher volume tiers up to multi-million Cloud plans. Optional speed modes multiply price.",
    pricingSourceUrl: "https://serpapi.com/pricing",
    pricingChecked: SERPAPI_CHECKED,
    openSource: "No for the hosted API; serpapi-mcp is MIT on GitHub",
    openSourceSourceUrl: "https://github.com/serpapi/serpapi-mcp",
    selfHostable: "No for the SerpAPI API; MCP package can run locally against the hosted API",
    selfHostableSourceUrl: "https://serpapi.com/integrations/mcp",
    mcpServer: "Yes (https://mcp.serpapi.com/mcp)",
    mcpSourceUrl: "https://serpapi.com/integrations/mcp",
    mainCapabilities: [
      "multi-engine SERP APIs with structured JSON parsers",
      "Markdown search output (output=md)",
      "Extract API for page scrape, map and crawl to markdown",
      "Hosted MCP for agent clients",
      "throughput guarantees by plan",
      "Legal Shield / ZeroTrace on eligible plans",
    ],
    bestFitUseCase:
      "Teams that need reliable, structured search-engine results with plan-based throughput and compliance add-ons.",
    whenToChooseThem: [
      "You need SerpAPI's engine coverage and SERP parser library.",
      "Legal Shield or ZeroTrace features matter for your program.",
      "You want monthly search quotas with stated throughput/hr from their pricing page.",
    ],
    alternativesIntro:
      "Developers looking for SerpAPI alternatives usually want search results plus page content for agents, MCP access, and often an open-source or self-hostable option. Webcrawl covers search, scrape to markdown, crawl, map and extract over REST and MCP, with an MIT engine you can self-host and 1,000 free monthly credits on the hosted API.",
    compareIntro:
      "Both give agents live web access. SerpAPI is a multi-engine SERP JSON platform with Extract API, Markdown output and hosted MCP. Webcrawl is an MIT search and scrape API with markdown for agents, hosted credits, MCP and self-hosting. Use this page for a sourced side-by-side, not a feature checklist swap.",
    table: {
      openSource: "No for hosted API; serpapi-mcp MIT on GitHub",
      selfHostable: "No for the API; MCP can run locally vs hosted API",
      mcp: "Yes, https://mcp.serpapi.com/mcp",
      freeTier: "250 searches / month",
      paidPlans: "Starter $25 / 1k searches; Developer $75 / 5k; Production $150 / 15k; higher Cloud tiers",
      coreCapabilities: "multi-engine SERP JSON, Extract API, Markdown output, MCP",
    },
    switchNotes: [
      "Map SerpAPI search calls to POST /v1/search. Product overview: /search. Result schema differs from SerpAPI parsers.",
      "Map page-read flows to /v1/scrape (markdown) or /v1/extract. See /url-to-markdown and /web-scraping-api.",
      "Map crawl/map flows to /v1/crawl and /v1/map. Point MCP clients from https://mcp.serpapi.com/mcp to https://webcrawl.app/mcp or npx @webcrawl/mcp. Setup: /docs and /blog/how-to-give-ai-agent-web-access.",
    ],
    faqs: [
      {
        question: "What is a good SerpAPI alternative for AI agents?",
        answer:
          "Most teams replacing SerpAPI for agents want live search, clean page content for LLMs, MCP, and clear credits. Some also want an open-source or self-hostable engine. Webcrawl covers search, scrape to markdown, crawl, map and extract over REST and MCP under MIT. Side-by-side: /compare/serpapi.",
      },
      {
        question: "Does Webcrawl return page content as markdown, not just SERP links?",
        answer:
          "Yes. Webcrawl scrape returns Markdown by default, and search can scrape result pages in the same workflow. SerpAPI also documents Markdown search output and an Extract API for page scrape, map and crawl. Product overview: /url-to-markdown and /search.",
      },
      {
        question: "Does SerpAPI support MCP, and does Webcrawl?",
        answer:
          "Yes. SerpAPI documents a hosted MCP server at https://mcp.serpapi.com/mcp. Webcrawl hosts MCP at https://webcrawl.app/mcp and offers local npx @webcrawl/mcp. Agent setup: /blog/how-to-give-ai-agent-web-access and /docs.",
      },
      {
        question: "Can I self-host SerpAPI or Webcrawl?",
        answer:
          "SerpAPI's search API is hosted. Their serpapi-mcp package is MIT and can run locally, but it still calls the hosted SerpAPI API. Webcrawl's engine is MIT and self-hostable from webcrawl, with a hosted credit API as well.",
      },
      {
        question: "What free tier does SerpAPI offer vs Webcrawl?",
        answer:
          "SerpAPI lists a Free plan with 250 searches a month on their pricing page. Webcrawl lists 1,000 free credits a month with no card for search, scrape, crawl, map and extract. See /pricing.",
      },
      {
        question: "When is SerpAPI the better choice?",
        answer:
          "When you need their multi-engine SERP parsers, plan throughput guarantees, or compliance-oriented options like Legal Shield and ZeroTrace. Keep SerpAPI for SERP-shaped JSON infrastructure; choose Webcrawl when search is one step in an MIT agent scrape/crawl toolkit. Overview: /alternatives/serpapi.",
      },
    ],
    relatedSlugs: ["serper", "tavily", "exa", "oxylabs"],
    sources: [
      { label: "SerpAPI pricing", url: "https://serpapi.com/pricing" },
      { label: "SerpAPI home", url: "https://serpapi.com/" },
      { label: "SerpAPI Google Search API (Markdown output)", url: "https://serpapi.com/search-api" },
      { label: "SerpAPI Extract API", url: "https://serpapi.com/extract-api" },
      { label: "SerpAPI MCP integration", url: "https://serpapi.com/integrations/mcp" },
      { label: "serpapi-mcp on GitHub (MIT)", url: "https://github.com/serpapi/serpapi-mcp" },
    ],
  },
  {
    slug: "spider",
    name: "Spider",
    website: "https://spider.cloud",
    category: "AI web crawler API",
    altNoun: "Spider",
    whatItIs:
      "A web crawler API for agents and RAG with scrape, crawl and search, plus a browser and proxy network on the same key, and an MCP server.",
    pricingModel:
      "Pay as you go: $1 per GB plus $0.0001 per CPU minute (failed/blocked/timed out $0). Unlimited plan from $40/month starting at 2 concurrent requests. New accounts can receive 2,500 free credits worth $0.25 if signup checks pass.",
    pricingSourceUrl: "https://spider.cloud/",
    pricingChecked: CHECKED,
    openSource: "Not claimed as a fully open-source hosted platform on spider.cloud; treat the cloud API as proprietary unless a specific GitHub component LICENSE says otherwise",
    openSourceSourceUrl: "https://spider.cloud/",
    selfHostable: "Hosted API, browser and proxy network; not presented as a full self-host of spider.cloud",
    mcpServer: "Yes (mcp.spider.cloud/mcp)",
    mcpSourceUrl: "https://spider.cloud/",
    mainCapabilities: [
      "scrape, crawl, search APIs",
      "streaming markdown/JSONL",
      "Spider browser engine",
      "proxy network",
      "MCP and agent skill docs",
    ],
    bestFitUseCase:
      "High-throughput crawl/scrape workloads that want bandwidth-style pricing and an integrated browser/proxy stack.",
    whenToChooseThem: [
      "GB + CPU-minute pricing fits your traffic better than per-page credits.",
      "You want Spider's browser and proxy products on one key.",
      "You need their streaming crawl throughput model.",
    ],
    alternativesIntro:
      "Spider.cloud sells crawl infrastructure with bandwidth pricing. Webcrawl sells an MIT agent API with straightforward credit costs and npm/MCP packages that are easy to drop into TypeScript agent stacks.",
    compareIntro:
      "Spider emphasizes throughput and its own browser/proxy network. Webcrawl emphasizes MIT licensing and a Firecrawl-like credit API for agents. Both offer MCP.",
    table: {
      openSource: "Cloud API treated as proprietary on public marketing pages",
      selfHostable: "Hosted API/browser/proxy; not a drop-in full self-host of spider.cloud",
      mcp: "Yes, https://mcp.spider.cloud/mcp",
      freeTier: "Up to 2,500 free credits ($0.25) when signup checks pass",
      paidPlans: "PAYG $1/GB + $0.0001/CPU min; Unlimited from $40/mo",
      coreCapabilities: "scrape, crawl, search, browser, proxy, MCP",
    },
    switchNotes: [
      "Map Spider scrape/crawl to Webcrawl /v1/scrape and /v1/crawl.",
      "Compare credit vs GB pricing on a sample of your URLs before switching.",
      "Move MCP from mcp.spider.cloud to https://webcrawl.app/mcp.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Spider.cloud alternative?",
        answer:
          "Yes for agent scrape/crawl/search APIs. Spider may still fit better when you want their browser/proxy network and GB-based pricing.",
      },
      {
        question: "Does Spider offer MCP?",
        answer:
          "Yes. Spider documents an MCP endpoint at https://mcp.spider.cloud/mcp.",
      },
      {
        question: "How does pricing differ?",
        answer:
          "Spider prices bandwidth and CPU time (and an unlimited concurrency plan). Webcrawl prices endpoint credits on a published schedule.",
      },
      {
        question: "Which is open source?",
        answer:
          "Webcrawl's engine is MIT and self-hostable. Spider.cloud is a hosted API with browser and proxy products; we do not claim it is fully open source from their marketing site alone.",
      },
    ],
    relatedSlugs: ["firecrawl", "crawl4ai", "scrapling", "browserbase"],
    sources: [
      { label: "Spider.cloud home / pricing", url: "https://spider.cloud/" },
    ],
  },
  {
    slug: "browserbase",
    name: "Browserbase",
    website: "https://www.browserbase.com",
    category: "browser infrastructure for agents",
    altNoun: "Browserbase",
    whatItIs:
      "A cloud browser platform for AI agents with hosted browsers, Stagehand, fetch/search helpers, captcha/identity features and plan-based browser hours.",
    pricingModel:
      "Free: 3 concurrent browsers, 1 browser hour, 1,000 Search and Fetch calls. Developer $20/mo with 100 browser hours then $0.12/hr. Startup $99/mo with 500 browser hours then $0.10/hr. Scale is custom.",
    pricingSourceUrl: "https://www.browserbase.com/pricing",
    pricingChecked: CHECKED,
    openSource: "Stagehand SDK is open; Browserbase cloud is proprietary",
    openSourceSourceUrl: "https://www.browserbase.com/pricing",
    selfHostable: "No on-prem Browserbase; cloud-first (per their FAQ)",
    selfHostableSourceUrl: "https://www.browserbase.com/pricing",
    mcpServer: "Integrates with agent frameworks; treat first-party MCP availability as product-specific (confirm in current Browserbase docs)",
    mainCapabilities: [
      "hosted headless browsers",
      "Playwright/Puppeteer/Selenium compatibility",
      "Stagehand AI automation",
      "Fetch and Search APIs",
      "proxies and captcha options on paid plans",
    ],
    bestFitUseCase:
      "Teams building browser agents that need durable remote browsers more than a crawl API.",
    whenToChooseThem: [
      "You need fleets of cloud browsers with session control.",
      "Stagehand and Browserbase identity/captcha features are core to the product.",
      "Your workload is browser-hour driven rather than page-credit driven.",
    ],
    alternativesIntro:
      "Browserbase is browser infrastructure. Webcrawl is a web data API for agents (including an interact endpoint) when you want scrape/crawl/search first and MIT self-hosting, not a full browser cloud.",
    compareIntro:
      "These products overlap at the edges (fetch/search/interact) but differ in center of gravity: browsers vs crawl API. Be explicit about which layer you are buying.",
    table: {
      openSource: "Stagehand open; Browserbase cloud proprietary",
      selfHostable: "No on-prem Browserbase (cloud-first FAQ)",
      mcp: "Confirm current first-party MCP in Browserbase docs; strong agent framework support",
      freeTier: "Free plan with 1 browser hour and 1,000 Search/Fetch calls",
      paidPlans: "Developer $20; Startup $99; Scale custom",
      coreCapabilities: "cloud browsers, Stagehand, fetch/search, proxies, captcha",
    },
    switchNotes: [
      "If you used Browserbase mainly to fetch page text, try Webcrawl /v1/scrape first.",
      "For multi-page sites, prefer /v1/crawl and /v1/map over driving a full browser session.",
      "Keep Browserbase when the product truly needs remote browser control.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Browserbase alternative?",
        answer:
          "Only for fetch/scrape oriented workflows. Browserbase is the better fit for full browser-agent infrastructure.",
      },
      {
        question: "Does Browserbase offer a free plan?",
        answer:
          "Yes. Their pricing page lists a Free plan with limited browser hours and included Search/Fetch calls.",
      },
      {
        question: "Can I self-host Browserbase?",
        answer:
          "Browserbase states it is cloud-first and does not offer on-prem deployment on the pricing FAQ we checked. Webcrawl's engine is self-hostable under MIT.",
      },
      {
        question: "When should we choose Webcrawl instead?",
        answer:
          "Choose Webcrawl when you need an open-source search/scrape/crawl/extract API and MCP without operating a browser fleet.",
      },
    ],
    relatedSlugs: ["firecrawl", "spider", "bright-data", "apify"],
    sources: [
      { label: "Browserbase pricing", url: "https://www.browserbase.com/pricing" },
    ],
  },
  {
    slug: "diffbot",
    name: "Diffbot",
    website: "https://www.diffbot.com",
    category: "structured web data and knowledge graph",
    altNoun: "Diffbot",
    whatItIs:
      "A web data platform combining automatic page extraction, crawl, natural language APIs and a Knowledge Graph with credit-based plans.",
    pricingModel:
      "Free plan with about 10,000 credits/month (plan table lists 10,000; calculator breakdown shows mixed product credits). Startup $299 / 250,000 credits; Plus $899 / 1,000,000 credits; Enterprise custom. Page extract is typically 1 credit.",
    pricingSourceUrl: "https://www.diffbot.com/pricing/",
    pricingChecked: CHECKED,
    openSource: "No",
    selfHostable: "No",
    mcpServer: "No first-party MCP found on public pricing pages we checked",
    mainCapabilities: [
      "Extract API for pages",
      "Crawl",
      "Natural Language API",
      "Knowledge Graph queries and enhance",
      "Web Search",
    ],
    bestFitUseCase:
      "Products that want automatic structured extraction and Knowledge Graph features beyond raw markdown.",
    whenToChooseThem: [
      "Knowledge Graph entity queries are central to the product.",
      "You want Diffbot's automatic extractors rather than prompt/schema extract.",
      "You need their NLP document APIs on the same credit pool.",
    ],
    alternativesIntro:
      "Diffbot is strongest on automatic structure and Knowledge Graph. Webcrawl is stronger as an MIT agent toolkit for search/scrape/crawl/map/extract when you want simple credits and self-hosting.",
    compareIntro:
      "Diffbot and Webcrawl both extract web content, but Diffbot's KG/NLP suite is a different category from Webcrawl's open-source agent API.",
    table: {
      openSource: "No",
      selfHostable: "No",
      mcp: "No first-party MCP found on public pricing pages we checked",
      freeTier: "Free plan with 10,000 credits / month",
      paidPlans: "Startup $299 / 250k credits; Plus $899 / 1M; Enterprise custom",
      coreCapabilities: "Extract, Crawl, NLP, Knowledge Graph, Web Search",
    },
    switchNotes: [
      "Map Diffbot extract jobs to Webcrawl /v1/extract or /v1/scrape depending on whether you need schema output or markdown.",
      "Use /v1/crawl for site-wide collection instead of Diffbot Crawl when KG features are unused.",
      "Adopt Webcrawl MCP for agent access if you do not need KG APIs.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Diffbot alternative?",
        answer:
          "Yes for crawl/extract style agent workflows. Diffbot remains preferable for Knowledge Graph and its automatic extract product line.",
      },
      {
        question: "How do free plans compare?",
        answer:
          "Diffbot lists a Free plan with 10,000 credits a month. Webcrawl lists 1,000 free credits a month. Credit definitions differ by product.",
      },
      {
        question: "Is Diffbot open source?",
        answer:
          "Diffbot is a proprietary platform. Webcrawl's engine is MIT-licensed.",
      },
      {
        question: "When should we keep Diffbot?",
        answer:
          "Keep Diffbot when KG entity exports/enhance or Diffbot NLP are required outputs.",
      },
    ],
    relatedSlugs: ["firecrawl", "zyte", "apify", "scrapfly"],
    sources: [
      { label: "Diffbot pricing", url: "https://www.diffbot.com/pricing/" },
    ],
  },
  {
    slug: "zyte",
    name: "Zyte",
    website: "https://www.zyte.com",
    category: "web scraping API",
    altNoun: "Zyte",
    whatItIs:
      "Zyte API is a managed scraping service with tiered website pricing for HTTP and browser-rendered responses, proxies and unblocking included in the response price.",
    pricingModel:
      "Trial with $5 free credit. Pay as you go or monthly commitments from $100+. HTTP responses from about $0.13 to $1.27 per 1,000 on PAYG depending on site tier; browser rendered from about $1.01 to $16.08 per 1,000 on PAYG. Higher commitments lower unit prices.",
    pricingSourceUrl: "https://www.zyte.com/pricing/",
    pricingChecked: CHECKED,
    openSource: "Scrapy and some tooling are open source historically; Zyte API is proprietary SaaS",
    selfHostable: "Scrapy stacks can be self-hosted; Zyte API is hosted",
    mcpServer: "No first-party MCP found on the public pricing page we checked",
    mainCapabilities: [
      "Zyte API HTTP and browser responses",
      "automatic ban handling / unblocking",
      "geo and session options",
      "actions for clicks and forms",
      "project cost calculator by website",
    ],
    bestFitUseCase:
      "Scraping teams that want per-website tier pricing with success-oriented billing and managed unblocking.",
    whenToChooseThem: [
      "Zyte's per-site tier calculator matches your target domains well.",
      "You are invested in Scrapy/Zyte tooling and Smart Proxy-like workflows.",
      "You want commitment discounts on high volume HTTP fetches.",
    ],
    alternativesIntro:
      "Zyte prices by website difficulty tiers. Webcrawl prices by a transparent creditSchedule and ships MIT self-hosting for agent search/scrape/crawl/extract workloads.",
    compareIntro:
      "Zyte is a scraping operations API. Webcrawl is an open-source agent web API. Compare when deciding between tiered website pricing and credit-based agent endpoints.",
    table: {
      openSource: "Zyte API proprietary; Scrapy ecosystem open",
      selfHostable: "Scrapy yes; Zyte API no",
      mcp: "No first-party MCP found on pricing page we checked",
      freeTier: "$5 free trial credit",
      paidPlans: "PAYG or commitments from $100+/mo; per-1k prices vary by site tier",
      coreCapabilities: "HTTP/browser fetch, unblocking, sessions, actions, geo",
    },
    switchNotes: [
      "Replace Zyte API fetches with /v1/scrape for markdown-centric agent input.",
      "Use /v1/map and /v1/crawl for discovery instead of maintaining separate schedulers when possible.",
      "Add Webcrawl MCP for agent-native tool calling.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Zyte alternative?",
        answer:
          "Yes for agent-oriented scrape/crawl APIs. Zyte is often better when you need their website-tier unblocking pricing model.",
      },
      {
        question: "How does free usage compare?",
        answer:
          "Zyte offers $5 free trial credit. Webcrawl offers 1,000 free credits every month on the hosted product.",
      },
      {
        question: "Is Zyte open source?",
        answer:
          "Zyte API is proprietary. Parts of the broader Scrapy ecosystem are open source. Webcrawl's engine is MIT.",
      },
      {
        question: "When should we stay with Zyte?",
        answer:
          "Stay when per-site tier pricing and Zyte's unblocking stack are the buying criteria.",
      },
    ],
    relatedSlugs: ["scrapingbee", "scraperapi", "oxylabs", "scrapfly"],
    sources: [
      { label: "Zyte pricing", url: "https://www.zyte.com/pricing/" },
    ],
  },
  {
    slug: "oxylabs",
    name: "Oxylabs",
    website: "https://oxylabs.io",
    category: "proxies and web API suite",
    altNoun: "Oxylabs",
    whatItIs:
      "A web data collection company offering search/scrape Web APIs, multiple proxy products, Web Unblocker and Agent Browser under a single subscription-style pricing grid.",
    pricingModel:
      "Welcome credits: $5 free. Plans from Starter $15/mo, Basic $100/mo, Flexible $500/mo, Enterprise custom. Web API examples: /Search $1 per 1K searches; /Scrape from $0.50 per 1K results on lower plans, with volume discounts. Proxy products priced per GB or per IP.",
    pricingSourceUrl: "https://oxylabs.io/pricing",
    pricingChecked: CHECKED,
    openSource: "No (proprietary)",
    selfHostable: "No",
    mcpServer: "No first-party MCP found on the public pricing page we checked",
    mainCapabilities: [
      "Web Scraper / Search APIs",
      "residential, mobile, ISP, datacenter proxies",
      "Web Unblocker",
      "Agent Browser",
      "LLM scrapers for selected targets",
    ],
    bestFitUseCase:
      "Companies buying proxies and scraper APIs together from an enterprise web-data vendor.",
    whenToChooseThem: [
      "Proxy inventory (residential/mobile/ISP) is a core purchase.",
      "You need Oxylabs' target-specific scraper SKUs.",
      "Enterprise contracting and their unified subscription matter.",
    ],
    alternativesIntro:
      "Oxylabs packages proxies and scraper APIs for enterprise collection. Webcrawl is an MIT agent API for teams that want search/scrape/crawl/extract and MCP without buying a proxy portfolio.",
    compareIntro:
      "Oxylabs is infrastructure + scraper SKUs. Webcrawl is a developer agent toolkit. The honest split is proxies/enterprise collection versus open-source agent web access.",
    table: {
      openSource: "No",
      selfHostable: "No",
      mcp: "No first-party MCP found on pricing page we checked",
      freeTier: "$5 welcome credits",
      paidPlans: "Starter $15; Basic $100; Flexible $500; Enterprise custom; per-product unit rates",
      coreCapabilities: "search/scrape APIs, proxies, unblocker, agent browser",
    },
    switchNotes: [
      "Move generic scrape/search jobs to Webcrawl /v1/scrape and /v1/search.",
      "Keep Oxylabs when you still need to purchase proxy bandwidth as a product.",
      "Use Webcrawl MCP for agent tooling on top of the MIT engine.",
    ],
    faqs: [
      {
        question: "Is Webcrawl an Oxylabs alternative?",
        answer:
          "For agent scrape/search APIs, yes. For residential proxy networks and related enterprise SKUs, Oxylabs is the closer product.",
      },
      {
        question: "Does Oxylabs include free credits?",
        answer:
          "Oxylabs lists $5 welcome credits on its pricing page. Webcrawl lists 1,000 free credits each month.",
      },
      {
        question: "Is Oxylabs open source?",
        answer:
          "Oxylabs products are proprietary. Webcrawl's engine is MIT-licensed.",
      },
      {
        question: "When should we choose Oxylabs?",
        answer:
          "Choose Oxylabs when proxies, unblocker bandwidth or their target APIs are the requirement.",
      },
    ],
    relatedSlugs: ["bright-data", "scraperapi", "serper", "zyte"],
    sources: [
      { label: "Oxylabs pricing", url: "https://oxylabs.io/pricing" },
    ],
  },
  {
    slug: "scrapfly",
    name: "Scrapfly",
    website: "https://scrapfly.io",
    category: "web scraping platform",
    altNoun: "Scrapfly",
    whatItIs:
      "A scraping platform with Web Scraping API, Cloud Browser, Screenshot, Extraction and Crawler APIs on one credit balance, including anti-scraping protection features.",
    pricingModel:
      "Free: 1,000 API credits on signup. Discovery $30 / 200,000 credits; Pro $100 / 1,000,000; Startup $250 / 2,500,000; Enterprise $500 / 5,500,000; Custom from $1,200+. Extra credits sold in 10k packs at plan rates.",
    pricingSourceUrl: "https://scrapfly.io/pricing",
    pricingChecked: CHECKED,
    openSource: "No (proprietary SaaS)",
    selfHostable: "No",
    mcpServer: "Not highlighted as a first-party MCP product on the public pricing page we checked",
    mainCapabilities: [
      "Web Scraping API with Unblocker",
      "Cloud Browser (Playwright/Puppeteer/CDP)",
      "Screenshot API",
      "Extraction API",
      "Crawler API",
    ],
    bestFitUseCase:
      "Teams that want scraping, cloud browsers, screenshots and crawlers on one credit wallet.",
    whenToChooseThem: [
      "You need Scrapfly Cloud Browser sessions driven by Playwright/CDP.",
      "Their Unblocker and proxy pool features are decisive.",
      "You want screenshots and extraction on the same credit balance.",
    ],
    alternativesIntro:
      "Scrapfly is a full scraping suite with cloud browsers. Webcrawl is a focused MIT agent API for search/scrape/crawl/map/extract with simple hosted credits and self-hosting.",
    compareIntro:
      "Scrapfly packs scraping plus cloud browser products. Webcrawl packs open-source agent web endpoints. Compare feature breadth versus license and self-host control.",
    table: {
      openSource: "No",
      selfHostable: "No",
      mcp: "No first-party MCP highlighted on pricing page we checked",
      freeTier: "1,000 API credits on signup",
      paidPlans: "Discovery $30 / 200k; Pro $100 / 1M; Startup $250 / 2.5M; Enterprise $500 / 5.5M",
      coreCapabilities: "scrape, unblocker, cloud browser, screenshot, extraction, crawler",
    },
    switchNotes: [
      "Map Scrapfly scrape/crawler calls to Webcrawl /v1/scrape and /v1/crawl.",
      "Use /v1/extract for schema/prompt extraction jobs.",
      "Prefer Webcrawl when MIT self-hosting matters more than cloud browser pools.",
    ],
    faqs: [
      {
        question: "Is Webcrawl a Scrapfly alternative?",
        answer:
          "Yes for scrape/crawl/extract agent APIs. Scrapfly remains stronger if you need their Cloud Browser and Unblocker suite.",
      },
      {
        question: "How do free credits compare?",
        answer:
          "Scrapfly grants 1,000 API credits on signup. Webcrawl grants 1,000 free credits every month on the hosted product.",
      },
      {
        question: "Is Scrapfly open source?",
        answer:
          "Scrapfly is proprietary. Webcrawl's engine is MIT and self-hostable.",
      },
      {
        question: "When should we keep Scrapfly?",
        answer:
          "Keep Scrapfly when Cloud Browser, screenshots and Unblocker on one wallet are required.",
      },
    ],
    relatedSlugs: ["scrapingbee", "scraperapi", "spider", "zyte"],
    sources: [
      { label: "Scrapfly pricing", url: "https://scrapfly.io/pricing" },
    ],
  },
];

export const COMPETITOR_BY_SLUG: Record<string, Competitor> = Object.fromEntries(
  COMPETITORS.map((c) => [c.slug, c]),
);

export function getCompetitor(slug: string): Competitor | undefined {
  return COMPETITOR_BY_SLUG[slug];
}

export function allCompetitorSlugs(): string[] {
  return COMPETITORS.map((c) => c.slug);
}

export function relatedCompetitors(slug: string): Competitor[] {
  const current = getCompetitor(slug);
  if (!current) return [];
  return current.relatedSlugs
    .map((s) => getCompetitor(s))
    .filter((c): c is Competitor => Boolean(c));
}
