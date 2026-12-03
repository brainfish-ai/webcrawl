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
  { slug: "mcp", href: "/docs/mcp", title: "Webcrawl MCP server quickstart", nav: "MCP quickstart" },
  { slug: "mcp-setup", href: "/docs/mcp-setup", title: "MCP setup", nav: "MCP setup" },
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

Webcrawl is Brainfish's open-source, MIT-licensed Firecrawl alternative. Use the hosted API at webcrawl.app, connect over MCP, or self-host the engine from [webcrawl](${GITHUB_ENGINE}).

Agents do better with live web access than guessing from training data. Webcrawl gives you search, scrape, crawl, map and extract through one API, plus a hosted MCP server and npm packages.

## Quickstart

### 1. Get an API key

Sign up at [webcrawl.app](https://webcrawl.app) and create an API key from your dashboard. Free accounts get ${freeCredits} credits a month.

### 2. Make your first scrape request

<Tabs>
<Tab label="cURL">

\`\`\`bash
export WEBCRAWL_API_KEY="your_api_key_here"

curl -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com"}'
\`\`\`

</Tab>
<Tab label="TypeScript">

\`\`\`bash
npm install @webcrawl/client
\`\`\`

\`\`\`typescript
import { WebcrawlClient } from "@webcrawl/client";

const client = new WebcrawlClient({
  apiKey: process.env.WEBCRAWL_API_KEY,
});

const page = await client.scrape({
  url: "https://example.com",
});

console.log(page.markdown);
\`\`\`

</Tab>
<Tab label="Python">

\`\`\`python
import os
import requests

response = requests.post(
    "https://webcrawl.app/v1/scrape",
    headers={
        "Authorization": f"Bearer {os.environ['WEBCRAWL_API_KEY']}",
        "Content-Type": "application/json"
    },
    json={"url": "https://example.com"}
)

result = response.json()
print(result["markdown"])
\`\`\`

</Tab>
</Tabs>

You'll get back clean Markdown:

\`\`\`json
{
  "success": true,
  "url": "https://example.com",
  "title": "Example Domain",
  "markdown": "# Example Domain\\n\\nThis domain is for use in illustrative examples...",
  "links": ["https://www.iana.org/domains/example"],
  "cached": false,
  "credits": { "charged": 1 }
}
\`\`\`

### 3. Try a search request

<Tabs>
<Tab label="cURL">

\`\`\`bash
curl -X POST https://webcrawl.app/v1/search \\
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"query": "open source web scraping", "limit": 5}'
\`\`\`

</Tab>
<Tab label="TypeScript">

\`\`\`typescript
const results = await client.search({
  query: "open source web scraping",
  limit: 5,
});

console.log(results);
\`\`\`

</Tab>
<Tab label="Python">

\`\`\`python
response = requests.post(
    "https://webcrawl.app/v1/search",
    headers={
        "Authorization": f"Bearer {os.environ['WEBCRAWL_API_KEY']}",
        "Content-Type": "application/json"
    },
    json={"query": "open source web scraping", "limit": 5}
)

results = response.json()
print(results)
\`\`\`

</Tab>
</Tabs>

## What to read next

- [Scrape](/docs/scrape): one URL as Markdown or JSON
- [Crawl](/docs/crawl): many pages from a start URL
- [Map](/docs/map): discover URLs without reading bodies
- [Search](/docs/search): live web search
- [Extract](/docs/extract): prompt or schema extraction
- [MCP quickstart](/docs/mcp): install \`@webcrawl/mcp\` for Claude Desktop, Claude Code and any MCP client
- [MCP setup](/docs/mcp-setup): more clients and copy-paste configs
- [Self-hosting](/docs/self-hosting): MIT engine on your infra
- [SDKs and CLI](/docs/sdks): \`webcrawl\`, \`@webcrawl/mcp\`, \`@webcrawl/client\`
- [API reference](/docs/api): endpoints and credits
- [Web Scraping API](/web-scraping-api): product overview for scrape, crawl, map, search and extract

## Credits and pricing

- Free: ${freeCredits} credits a month, no card.
- Pro: starts at $20 a month for 10,000 credits, at $2 per 1,000 credits.
- Bigger Pro plans include up to 40% bonus credits.
- Overage on Pro: $2 per 1,000 credits, with a cap you control.

Full plan table: [/pricing](/pricing). Free tools: [/tools](/tools). Integrations: [/integrations](/integrations). Glossary: [/glossary](/glossary). Alternatives hub: [/alternatives](/alternatives). Side-by-side with Firecrawl: [/compare/firecrawl](/compare/firecrawl). ScraperAPI alternatives: [/alternatives/scraperapi](/alternatives/scraperapi). Tavily alternatives: [/alternatives/tavily](/alternatives/tavily). SerpAPI alternatives: [/alternatives/serpapi](/alternatives/serpapi). Exa alternatives: [/alternatives/exa](/alternatives/exa). Jina Reader alternative: [/alternatives/jina-reader](/alternatives/jina-reader). Web Scraping API overview: [/web-scraping-api](/web-scraping-api). Agent-readable summary: [/llms.txt](/llms.txt).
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

Product page: [/scrape](/scrape). URL to Markdown guide: [/url-to-markdown](/url-to-markdown). [HTML to Markdown](/glossary/html-to-markdown) glossary. Web scraping API overview: [/web-scraping-api](/web-scraping-api).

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
- [HTML to Markdown](/glossary/html-to-markdown) for what conversion keeps and strips
- [URL to Markdown](/url-to-markdown) product guide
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

For whole-site or recursive crawling, see the [crawl API](/crawl) product page.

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

- [crawl API](/crawl) product page for whole-site and recursive crawling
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
    title: "Webcrawl MCP server quickstart",
    heading: "MCP quickstart",
    description:
      "Install @webcrawl/mcp for Claude Desktop, Claude Code and any MCP client. Search, scrape, crawl and map from your agent.",
    markdown: `# MCP quickstart

We built \`@webcrawl/mcp\` so your agent can call search, scrape, crawl, map and extract over the Model Context Protocol. Local mode runs on your machine with no API key. For hosted cloud, [get an API key](/signup) or connect to \`https://webcrawl.app/mcp\`.

Package: [\`@webcrawl/mcp\`](https://www.npmjs.com/package/@webcrawl/mcp). Engine: [brainfish-ai/webcrawl](${GITHUB_ENGINE}).

## One-command setup

\`\`\`bash
npx webcrawl setup
\`\`\`

This registers \`@webcrawl/mcp\` and installs the agent skill for supported clients. Restart your client when it finishes.

## Claude Desktop

Add this to \`~/Library/Application Support/Claude/claude_desktop_config.json\` (macOS) or \`%APPDATA%\\Claude\\claude_desktop_config.json\` (Windows), then restart Claude Desktop:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}
\`\`\`

## Claude Code

Hosted MCP (sign in with email when asked):

\`\`\`bash
claude mcp add --transport http webcrawl https://webcrawl.app/mcp
\`\`\`

Or run the local stdio server by adding the same JSON block as Claude Desktop to \`~/.claude.json\`.

## Generic MCP client

Any client that reads an \`mcpServers\` map can use this config:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}
\`\`\`

Hosted URL form (OAuth in the browser, no local process):

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}
\`\`\`

## Optional: webcrawl.app cloud

Local mode is the default. To use the hosted API from the same MCP package, [sign up](/signup), create a key, and add it to \`env\`:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp@latest"],
      "env": {
        "WEBCRAWL_API_KEY": "wc_live_...",
        "WEBCRAWL_MCP_SCHEMA_PROFILE": "compact"
      }
    }
  }
}
\`\`\`

\`WEBCRAWL_MODE\` can be \`local\`, \`cloud\` or \`auto\` (default: local unless a key is set). Set \`WEBCRAWL_MCP_SCHEMA_PROFILE=full\` if you want verbose tool parameter descriptions.

## Tools

Once connected, your agent can call:

- \`web_search\`: live web and structured categories
- \`web_read\`: fetch a URL as clean Markdown
- \`web_map\`: discover URLs on a site
- \`web_crawl\`: crawl pages from a start URL
- \`web_extract\`: structured JSON with a prompt or schema
- \`web_parse\`: PDFs, Office files, YouTube and media into Markdown
- \`web_rerank\`: rank candidates by relevance
- \`web_monitor\`: scheduled watches (cloud)
- \`search_categories\`: list supported search categories

## Related

- [MCP setup](/docs/mcp-setup): more clients and copy-paste configs
- [Agents](/agents): connect flow overview
- [SDKs and CLI](/docs/sdks): \`webcrawl\`, \`@webcrawl/mcp\`, \`@webcrawl/client\`
- [API reference](/docs/api): REST endpoints and credits
`,
  },
  {
    slug: "mcp-setup",
    href: "/docs/mcp-setup",
    title: "MCP setup",
    heading: "MCP setup",
    description:
      "Set up Webcrawl MCP server in Cursor, Claude Desktop, Claude Code, VS Code, Codex, Windsurf, Zed and ChatGPT. Copy-paste configs for hosted and local MCP.",
    markdown: `# MCP setup

Connect Webcrawl to your AI coding assistant or chat client over the Model Context Protocol. Use hosted MCP with OAuth, or run a local MCP server with your API key.

## Hosted MCP (recommended)

Hosted MCP at \`https://webcrawl.app/mcp\` lets you sign in with email. No API key needed.

### Cursor

Add to your \`.cursor/mcp_config.json\`:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}
\`\`\`

One-click install: [cursor://mcp/install?name=webcrawl&url=https://webcrawl.app/mcp](cursor://mcp/install?name=webcrawl&url=https://webcrawl.app/mcp)

### Claude Desktop

Add to \`~/Library/Application Support/Claude/claude_desktop_config.json\` (macOS) or \`%APPDATA%\\Claude\\claude_desktop_config.json\` (Windows):

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}
\`\`\`

Restart Claude Desktop after editing. See [Claude MCP docs](https://modelcontextprotocol.io/quickstart/user) for details.

### Claude Code

\`\`\`bash
claude mcp add --transport http webcrawl https://webcrawl.app/mcp
\`\`\`

### VS Code

Install the Model Context Protocol extension from the marketplace, then add:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}
\`\`\`

One-click install: [vscode:extension/modelcontextprotocol.mcp?url=https://webcrawl.app/mcp](vscode:extension/modelcontextprotocol.mcp?url=https://webcrawl.app/mcp)

### Codex

Add hosted MCP in Codex settings under Integrations → MCP Servers:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}
\`\`\`

### Windsurf

Add to \`~/.windsurf/mcp_settings.json\`:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}
\`\`\`

### Zed

Add to your Zed MCP config:

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "url": "https://webcrawl.app/mcp"
    }
  }
}
\`\`\`

### ChatGPT

1. Go to Settings → Connectors
2. Enable developer mode
3. Add \`https://webcrawl.app/mcp\` as a connector
4. Complete OAuth when prompted

## Local MCP with API key

Run the MCP server locally with your Webcrawl API key. Get a key from [webcrawl.app](https://webcrawl.app) after signing in.

### Cursor

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": {
        "WEBCRAWL_API_KEY": "your_api_key_here"
      }
    }
  }
}
\`\`\`

### Claude Desktop

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": {
        "WEBCRAWL_API_KEY": "your_api_key_here"
      }
    }
  }
}
\`\`\`

### VS Code

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": {
        "WEBCRAWL_API_KEY": "your_api_key_here"
      }
    }
  }
}
\`\`\`

### Codex

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": {
        "WEBCRAWL_API_KEY": "your_api_key_here"
      }
    }
  }
}
\`\`\`

### Windsurf

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": {
        "WEBCRAWL_API_KEY": "your_api_key_here"
      }
    }
  }
}
\`\`\`

### Zed

\`\`\`json
{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": {
        "WEBCRAWL_API_KEY": "your_api_key_here"
      }
    }
  }
}
\`\`\`

## Automated setup

Use the Webcrawl CLI to set up MCP automatically:

\`\`\`bash
npx webcrawl setup
\`\`\`

This registers the MCP server for Claude Code, Cursor, Codex and other supported IDEs.

## Available tools

Once connected, your assistant can:

- **Search the web**: \`search\` tool with optional categories (news, shopping, CVEs)
- **Scrape pages**: \`scrape\` tool for clean Markdown from any URL
- **Crawl sites**: \`crawl\` tool for multi-page reads
- **Map URLs**: \`map\` tool to list a site's pages
- **Extract data**: \`extract\` tool for structured data with prompts or schemas
- **Parse files**: \`parse\` tool for PDFs, Office docs, YouTube transcripts
- **Rerank results**: \`rerank\` tool for relevance scoring

Every call uses credits from your Webcrawl account. See [/pricing](/pricing) for credit costs.

## Related

- [MCP server](/docs/mcp): MCP server overview
- [Quickstart](/docs): first scrape and search requests
- [API reference](/docs/api): REST endpoints and credit costs
- [Integrations](/integrations): setup guides for all supported platforms
`,
  },
  {
    slug: "self-hosting",
    href: "/docs/self-hosting",
    title: "Self-hosting",
    heading: "Self-hosting",
    description:
      "Self-host the MIT-licensed Webcrawl engine from github.com/brainfish-ai/webcrawl and the npm packages webcrawl, @webcrawl/mcp and @webcrawl/client.",
    markdown: `# Self-hosting

The open-source engine, CLI and MCP server live in [brainfish-ai/webcrawl](${GITHUB_ENGINE}) (MIT). Install from npm with \`webcrawl\`, \`@webcrawl/mcp\` and \`@webcrawl/client\`. Follow the repo README and contributing guide to run locally or deploy your own instance.

\`\`\`bash
git clone ${GITHUB_ENGINE}
cd webcrawl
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
