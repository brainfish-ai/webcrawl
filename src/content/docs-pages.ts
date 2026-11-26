/**
 * Docs pages for /docs and /docs/*. Content is sourced from the previous single
 * docs page, OpenAPI (openapi.yml), and published product facts. Do not invent endpoints.
 */

import { FREE_MONTHLY_CREDITS } from "../billing/plans";
import { GITHUB_ENGINE } from "../seo/site";

export type DocsNavItem = {
  slug: string;
  href: string;
  title: string;
  /** Short label in the sidebar. */
  nav: string;
};

export const DOCS_NAV: DocsNavItem[] = [
  { slug: "overview", href: "/docs", title: "Overview and quickstart", nav: "Overview" },
  { slug: "scrape", href: "/docs/scrape", title: "Scrape", nav: "Scrape" },
  { slug: "crawl", href: "/docs/crawl", title: "Crawl", nav: "Crawl" },
  { slug: "map", href: "/docs/map", title: "Map", nav: "Map" },
  { slug: "search", href: "/docs/search", title: "Search", nav: "Search" },
  { slug: "extract", href: "/docs/extract", title: "Extract", nav: "Extract" },
  { slug: "mcp", href: "/docs/mcp", title: "MCP server", nav: "MCP server" },
  { slug: "self-hosting", href: "/docs/self-hosting", title: "Self-hosting", nav: "Self-hosting" },
  { slug: "sdks", href: "/docs/sdks", title: "SDKs and CLI", nav: "SDKs and CLI" },
  { slug: "api", href: "/docs/api", title: "API reference", nav: "API reference" },
];

export type DocsPage = {
  slug: string;
  href: string;
  title: string;
  /** Visible H1 on the HTML page. */
  heading: string;
  description: string;
  /** Markdown body used for .md mirrors and as the source of truth for sections. */
  markdown: string;
};

const freeCredits = FREE_MONTHLY_CREDITS.toLocaleString("en-US");

export const DOCS_PAGES: DocsPage[] = [
  {
    slug: "overview",
    href: "/docs",
    title: "Docs",
    heading: "Build with Webcrawl",
    description:
      "Quickstart, REST API endpoints, MCP setup for Claude, Cursor and ChatGPT, and self-hosting the MIT-licensed webcrawl engine.",
    markdown: `# Build with Webcrawl

Webcrawl is Brainfish's open-source, MIT-licensed Firecrawl alternative. Use the hosted API at webcrawl.app, connect over MCP, or self-host the engine from [webcrawl-anything](${GITHUB_ENGINE}).

Agents do better with live web access than guessing from training data. Webcrawl gives you search, scrape, crawl, map and extract through one API, plus a hosted MCP server and npm packages.

## Quickstart

Install the CLI, or call the hosted API with an API key from your dashboard.

\`\`\`bash
# CLI
npx webcrawl
npx webcrawl setup
npx webcrawl login

# TypeScript client
npm install @webcrawl/client

# Local MCP server package
npx -y @webcrawl/mcp
\`\`\`

Hosted base URL: \`https://webcrawl.app\`. Authenticate with \`Authorization: Bearer YOUR_API_KEY\` or \`X-API-Key\`. OpenAPI: [/openapi.yml](/openapi.yml).

\`\`\`bash
curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'
\`\`\`

## What to read next

- [Scrape](/docs/scrape): one URL as Markdown or JSON
- [Crawl](/docs/crawl): many pages from a start URL
- [Map](/docs/map): discover URLs without reading bodies
- [Search](/docs/search): live web search
- [Extract](/docs/extract): prompt or schema extraction
- [MCP server](/docs/mcp): hosted and local MCP
- [Self-hosting](/docs/self-hosting): MIT engine on your infra
- [SDKs and CLI](/docs/sdks): \`webcrawl\`, \`@webcrawl/mcp\`, \`@webcrawl/client\`
- [API reference](/docs/api): endpoints and credits
- [Web Scraping API](/web-scraping-api): product overview for scrape, crawl, map, search and extract

## Credits and pricing

- Free: ${freeCredits} credits a month, no card.
- Pro: starts at $20 a month for 10,000 credits, at $2 per 1,000 credits.
- Bigger Pro plans include up to 40% bonus credits.
- Overage on Pro: $2 per 1,000 credits, with a cap you control.

Full plan table: [/pricing](/pricing). Free tools: [/tools](/tools). Integrations: [/integrations](/integrations). Glossary: [/glossary](/glossary). Alternatives hub: [/alternatives](/alternatives). Side-by-side with Firecrawl: [/compare/firecrawl](/compare/firecrawl). ScraperAPI alternatives: [/alternatives/scraperapi](/alternatives/scraperapi). Tavily alternatives: [/alternatives/tavily](/alternatives/tavily). SerpAPI alternatives: [/alternatives/serpapi](/alternatives/serpapi). Web Scraping API overview: [/web-scraping-api](/web-scraping-api). Agent-readable summary: [/llms.txt](/llms.txt).
`,
  },
  {
    slug: "scrape",
    href: "/docs/scrape",
    title: "Scrape API",
    heading: "Scrape",
    description:
      "POST /v1/scrape fetches a URL as clean markdown or JSON. 1 credit per page, plus 2 when structured extraction is requested.",
    markdown: `# Scrape

\`POST /v1/scrape\` fetches a page and returns its content as Markdown (full page by default). Costs 1 credit per page, plus 2 when structured extraction is requested. Matching \`/v2/scrape\` and \`/api/v1/scrape\` aliases exist.

Product page: [/scrape](/scrape). URL to Markdown guide: [/url-to-markdown](/url-to-markdown). Web scraping API overview: [/web-scraping-api](/web-scraping-api).

## Example

\`\`\`bash
curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'
\`\`\`

## Request body

- **\`url\`** (string (required)): Page to fetch
- **\`onlyMainContent\`** (boolean): Default \`false\` (full page). Set \`true\` to keep only the main content and drop navigation, headers and footers
- **\`includeTags\`** (string[]): Keep only elements matching these CSS selectors
- **\`excludeTags\`** (string[]): Remove elements matching these CSS selectors
- **\`retainImages\`** (all or none): Default \`all\`
- **\`timeout\`** (integer): Milliseconds (default 15000)
- **\`prompt\` / \`schema\` / \`extract\`** (object or string): Ask for structured data; adds 2 credits

Optional header \`X-Retain-Images: none\` strips images from the Markdown. Send \`X-No-Cache: true\` or \`Cache-Control: no-cache\` to bypass cached results.

## Auth

\`Authorization: Bearer YOUR_API_KEY\` or \`X-API-Key: YOUR_API_KEY\`.

## Related

- [Extract](/docs/extract) for prompt or schema-only extraction
- [Crawl](/docs/crawl) when you need many pages
- [API reference](/docs/api)
`,
  },
  {
    slug: "crawl",
    href: "/docs/crawl",
    title: "Crawl API",
    heading: "Crawl",
    description:
      "POST /v1/crawl finds and reads pages from a start URL. 1 credit per page crawled. Supports async runs.",
    markdown: `# Crawl

\`POST /v1/crawl\` finds the pages of a site and reads them. Costs 1 credit per page read. Pass \`async: true\` to return immediately with a run id; a request that runs longer than the response window also returns \`202\` with a run id. Poll \`GET /v1/runs/{id}\` for the result. With no \`includePaths\`, a start URL that has a path stays under that path.

Product page: [/crawl](/crawl).

## Example

\`\`\`bash
curl -s -X POST https://webcrawl.app/v1/crawl \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://docs.example.com/guides","maxPages":25,"excludePaths":["/guides/archive"]}'
\`\`\`

## Request body

- **\`url\`** (string (required)): Start URL
- **\`maxPages\`** (integer): Most pages to read (\`limit\` is accepted as an alias)
- **\`includePaths\` / \`excludePaths\`** (string[]): Path scope filters
- **\`includeSubdomains\`** (boolean): Default \`false\`
- **\`onlyRootDomain\`** (boolean): Restrict to the root domain
- **\`extractStructured\`** (boolean): Also extract structured data from each page (adds credits per page)
- **\`async\`** (boolean): Return a run id immediately
- **\`timeout\`** (integer): Milliseconds per page (default 20000)

## Related

- [Map](/docs/map) to discover URLs without reading bodies
- [Scrape](/docs/scrape) for a single page
- [API reference](/docs/api)
`,
  },
  {
    slug: "map",
    href: "/docs/map",
    title: "Map API",
    heading: "Map",
    description:
      "POST /v1/map returns page URLs for a site without reading bodies. Costs 1 credit.",
    markdown: `# Map

\`POST /v1/map\` returns page URLs for a site without reading them. Costs 1 credit.

Product page: [/map](/map).

## Example

\`\`\`bash
curl -s -X POST https://webcrawl.app/v1/map \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com","limit":200,"includePaths":["/docs/*"]}'
\`\`\`

## Request body

- **\`url\`** (string (required)): Site to map
- **\`limit\`** (integer): Most URLs to return (default 5000)
- **\`maxCrawlPages\`** (integer): Most pages to read when the site has no sitemap (default 250)
- **\`maxDepth\`** (integer): Default 8
- **\`includePaths\` / \`excludePaths\`** (string[]): Path scope filters
- **\`includeSubdomains\`** (boolean): Default \`false\`
- **\`onlyRootDomain\`** (boolean): Restrict to the root domain
- **\`selectedDomains\`** (string[]): Only these hosts; supports \`*.example.com\`
- **\`timeout\`** (integer): Milliseconds

## Related

- [Crawl](/docs/crawl) to read the pages you discover
- [Free URL extractor tool](/tools/website-url-extractor)
- [API reference](/docs/api)
`,
  },
  {
    slug: "search",
    href: "/docs/search",
    title: "Search API",
    heading: "Search",
    description:
      "POST /v1/search runs live web search with optional structured categories. 1 credit base, plus 2 for structured verticals.",
    markdown: `# Search

\`POST /v1/search\` searches and ranks results, optionally reading each result page. Costs 1 credit, plus 2 when a structured category (offers, listings, flights, hotels, businesses) returns results. List categories with \`GET /v1/search/categories\`.

Product page: [/search](/search).

## Example

\`\`\`bash
curl -s -X POST https://webcrawl.app/v1/search \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"query":"best espresso machines under 500","limit":5}'
\`\`\`

## Request body

- **\`query\`** (string (required)): Search query
- **\`limit\`** (integer): Default 5
- **\`category\`** (string): A category from \`/v1/search/categories\`
- **\`subcategory\`** (string): Optional subcategory
- **\`lang\`** (string): Language hint
- **\`tbs\`** (string): Time filter, such as \`qdr:w\` for the past week
- **\`includeDomains\` / \`excludeDomains\`** (string[]): Domain filters
- **\`filters\`** (object): Extra filters
- **\`scrapeOptions\`** (object): Also read each result page (\`formats\`, \`retainImages\`, \`scrapeTimeoutMs\`)

## Related

- [Rerank](/docs/api#rerank) via \`POST /v1/rerank\`
- [Scrape](/docs/scrape) for a known URL
- [API reference](/docs/api)
`,
  },
  {
    slug: "extract",
    href: "/docs/extract",
    title: "Extract API",
    heading: "Extract",
    description:
      "POST /v1/extract returns structured data from a page using a prompt and optional JSON schema. Costs 3 credits.",
    markdown: `# Extract

\`POST /v1/extract\` reads a page and returns data shaped by your \`prompt\` and JSON \`schema\`. Costs 3 credits (1 page + 2 extraction).

You can also pass \`prompt\` and \`schema\` on a [scrape](/docs/scrape) request to get Markdown and structured data together.

## Example

\`\`\`bash
curl -s -X POST https://webcrawl.app/v1/extract \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/pricing","prompt":"List each plan with its monthly price."}'
\`\`\`

## Request body

- **\`url\`** (string): Page to read
- **\`urls\`** (string[]): The first URL is used
- **\`prompt\`** (string): What to extract
- **\`schema\`** (object): JSON Schema for a fixed response shape

## Related

- [Scrape](/docs/scrape)
- [API reference](/docs/api)
`,
  },
  {
    slug: "mcp",
    href: "/docs/mcp",
    title: "MCP server",
    heading: "MCP server",
    description:
      "Connect Webcrawl over Model Context Protocol. Hosted MCP at https://webcrawl.app/mcp or local npx @webcrawl/mcp.",
    markdown: `# MCP server

Hosted MCP URL: \`https://webcrawl.app/mcp\`. Sign in with email when your client asks. See also [/agents](/agents) and the [/mcp/web-search](/mcp/web-search) setup guide for Claude Desktop, Cursor and other clients.

## Hosted (Cursor, Claude, ChatGPT and other MCP clients)

\`\`\`json
{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}
\`\`\`

## Claude CLI

\`\`\`bash
claude mcp add --transport http webcrawl https://webcrawl.app/mcp
\`\`\`

## Local MCP with an API key

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": { "WEBCRAWL_API_KEY": "YOUR_API_KEY" }
    }
  }
}
\`\`\`

ChatGPT: add the hosted MCP URL under Connectors in developer mode and complete OAuth. Cursor also supports a one-click MCP install deeplink from the agents page.

Package: [\`@webcrawl/mcp\`](https://www.npmjs.com/package/@webcrawl/mcp).
`,
  },
  {
    slug: "self-hosting",
    href: "/docs/self-hosting",
    title: "Self-hosting",
    heading: "Self-hosting",
    description:
      "Self-host the MIT-licensed Webcrawl engine from github.com/brainfish-ai/webcrawl-anything and the npm packages webcrawl, @webcrawl/mcp and @webcrawl/client.",
    markdown: `# Self-hosting

The open-source engine, CLI and MCP server live in [brainfish-ai/webcrawl-anything](${GITHUB_ENGINE}) (MIT). Install from npm with \`webcrawl\`, \`@webcrawl/mcp\` and \`@webcrawl/client\`. Follow the repo README and contributing guide to run locally or deploy your own instance.

\`\`\`bash
git clone ${GITHUB_ENGINE}
cd webcrawl-anything
# follow the repo README for install and run steps
\`\`\`

\`\`\`bash
npm install webcrawl
npm install @webcrawl/client
npx -y @webcrawl/mcp
\`\`\`

The hosted API at webcrawl.app runs the same engine with billing, dashboards and managed MCP. Self-host when you want the MIT engine on your own infrastructure.

## Related

- [Open source web scraping tools](/blog/best-open-source-web-scraping-tools): sourced shortlist of scrapers and crawlers
- [Web Scraping API](/web-scraping-api): hosted scrape, crawl, map, search and extract
- [Compare Firecrawl](/compare/firecrawl): license, MCP, self-host and pricing side by side
`,
  },
  {
    slug: "sdks",
    href: "/docs/sdks",
    title: "SDKs and CLI",
    heading: "SDKs and CLI",
    description:
      "Install the webcrawl CLI, @webcrawl/client TypeScript client, and @webcrawl/mcp local MCP server from npm.",
    markdown: `# SDKs and CLI

Published npm packages:

- **[\`webcrawl\`](https://www.npmjs.com/package/webcrawl)**: CLI and engine entrypoints
- **[\`@webcrawl/client\`](https://www.npmjs.com/package/@webcrawl/client)**: TypeScript client for the hosted or self-hosted API
- **[\`@webcrawl/mcp\`](https://www.npmjs.com/package/@webcrawl/mcp)**: Local MCP server process

## CLI

\`\`\`bash
npx webcrawl
npx webcrawl setup
npx webcrawl login
npx webcrawl whoami
\`\`\`

\`npx webcrawl setup\` can register MCP and skills for supported agents (Claude Code, Cursor, Codex).

## TypeScript client

\`\`\`bash
npm install @webcrawl/client
\`\`\`

Point the client at \`https://webcrawl.app\` (default) or your self-hosted base URL. Authenticate with an API key from the dashboard.

## Local MCP

\`\`\`bash
npx -y @webcrawl/mcp
\`\`\`

Set \`WEBCRAWL_API_KEY\` in the process env. For hosted MCP without a local process, see [MCP server](/docs/mcp).
`,
  },
  {
    slug: "api",
    href: "/docs/api",
    title: "API reference",
    heading: "API reference",
    description:
      "REST endpoints under /v1/* for search, scrape, crawl, map, extract, parse, interact and rerank. OpenAPI at /openapi.yml.",
    markdown: `# API reference

Primary paths live under \`/v1/*\`. Matching \`/v2/*\` aliases exist for scrape, crawl, map, extract, search, rerank, parse and interact. Requests under \`/api/v1/*\` behave the same. Live credit costs are also listed on [GET /health](/health) as \`creditSchedule\`.

Full OpenAPI: [/openapi.yml](/openapi.yml).

Base URL: \`https://webcrawl.app\`. Auth: \`Authorization: Bearer YOUR_API_KEY\` or \`X-API-Key: YOUR_API_KEY\`.

## Endpoints

- **\`POST /v1/search\`** (1 credit base; +2 for structured verticals): Live web search with optional structured categories
- **\`POST /v1/scrape\`** (1 credit per page; +2 structured): Fetch a URL as clean markdown or JSON
- **\`POST /v1/crawl\`** (1 credit per page crawled): Crawl a site from a start URL
- **\`POST /v1/map\`** (1 credit): Discover URLs on a site without reading page bodies
- **\`POST /v1/extract\`** (3 credits (1 page + 2 structured)): Prompt or schema extraction from a page
- **\`POST /v1/parse\`** (Usage-based parse credits): Parse PDFs, Office files, images, audio and video
- **\`POST /v1/interact\`** (3 credits first browser minute; +2 per extra minute): Browser automation via Vercel Sandbox
- **\`POST /v1/rerank\`** (1 credit): Rank documents against a query
- **\`GET /health\`** (Free): Service status, version and creditSchedule

## Detail pages

- [Scrape](/docs/scrape)
- [Crawl](/docs/crawl)
- [Map](/docs/map)
- [Search](/docs/search)
- [Extract](/docs/extract)
`,
  },
];

export function getDocsPage(slug: string): DocsPage | undefined {
  return DOCS_PAGES.find((p) => p.slug === slug);
}

export function getDocsPageByHref(href: string): DocsPage | undefined {
  return DOCS_PAGES.find((p) => p.href === href);
}
