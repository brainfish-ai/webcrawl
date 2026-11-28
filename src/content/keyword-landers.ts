/**
 * Keyword SEO landers at /url-to-markdown, /web-scraping-api, /mcp/web-search.
 * Facts only from billing plans, docs, OpenAPI and @webcrawl/mcp. No invented benchmarks.
 */

import { FREE_MONTHLY_CREDITS } from "../billing/plans";
import { GITHUB_ENGINE, MCP_URL } from "../seo/site";
import {
  CLIENT_SCRAPE_TS,
  MCP_HOSTED_JSON,
  MCP_LOCAL_JSON,
  SETUP_COMMANDS,
} from "./integrations";

export type KeywordLanderExample = {
  title: string;
  code: string;
};

export type KeywordLanderSection = {
  title: string;
  body: string;
};

export type KeywordLander = {
  slug: string;
  href: string;
  docsHref: string;
  fig: "scrape" | "crawl" | "search" | "map";
  name: string;
  title: string;
  description: string;
  eyebrow: string;
  headline: string;
  lead: string;
  whyHeading: string;
  valueProps: string[];
  sections: KeywordLanderSection[];
  examples: KeywordLanderExample[];
  endpointNote: string;
  faqs: { question: string; answer: string }[];
  related: { label: string; href: string }[];
};

const freeCredits = FREE_MONTHLY_CREDITS.toLocaleString("en-US");

const SCRAPE_RESPONSE_EXAMPLE = `{
  "success": true,
  "url": "https://example.com",
  "title": "Example Domain",
  "markdown": "# Example Domain\\n\\nThis domain is for use in illustrative examples in documents.\\n",
  "links": ["https://www.iana.org/domains/example"],
  "structuredData": null,
  "cached": false,
  "credits": { "charged": 1 }
}`;

export const KEYWORD_LANDERS: KeywordLander[] = [
  {
    slug: "url-to-markdown",
    href: "/url-to-markdown",
    docsHref: "/docs/scrape",
    fig: "scrape",
    name: "URL to Markdown",
    title: "URL to Markdown API for LLMs and RAG",
    description: `Get clean, LLM-ready Markdown from any website URL in one API call, plus MCP for agents. POST /v1/scrape, MIT open source, ${freeCredits} free credits a month.`,
    eyebrow: "URL to Markdown API",
    headline: "Convert any website to Markdown for LLMs.",
    lead: `To convert a website or URL to Markdown for an LLM, fetch the page and return clean Markdown you can put in context or a RAG index. Webcrawl does that in one call: POST /v1/scrape returns LLM-ready Markdown from any public URL, and agents can use the same path over MCP with web_read. The hosted API is MIT open source under the hood, with ${freeCredits} free credits a month.`,
    whyHeading: "Why developers use a URL to Markdown API.",
    valueProps: [
      "POST /v1/scrape returns clean Markdown for LLM context and retrieval indexes",
      "Same scrape path over REST, @webcrawl/client, CLI and @webcrawl/mcp (web_read)",
      "Optional prompt or schema extraction on the same request when you need JSON fields",
      "Open source and self-hostable from the MIT webcrawl-anything engine",
    ],
    sections: [
      {
        title: "How to convert a URL to Markdown",
        body: "1. Create a free API key on /signup, or connect hosted MCP at /docs/mcp. 2. Call POST /v1/scrape with a public URL (see the curl example below) and read the markdown field. 3. Pass that Markdown into your LLM prompt, chunker or vector store, and keep the source URL for citations. Optional: use @webcrawl/client scrape, npx webcrawl scrape <url>, or web_read from @webcrawl/mcp. Set onlyMainContent to true to trim chrome; use includeTags, excludeTags and retainImages for tighter control. Matching /v2/scrape and /api/v1/scrape aliases exist. For what HTML to Markdown keeps and strips, see /glossary/html-to-markdown.",
      },
      {
        title: "Convert a whole site with map and crawl",
        body: "Map first with POST /v1/map to list page URLs without reading full bodies (1 credit per call). Then scrape the URLs you need with POST /v1/scrape, or start a multi-page job with POST /v1/crawl from a start URL (1 credit per page). Use path include and exclude filters on crawl when you want a docs subtree. Store each markdown field with its source URL so your RAG pipeline can cite pages later.",
      },
      {
        title: "Built for RAG pipelines",
        body: "Store the markdown field, keep the source URL for citations, and refresh pages on a schedule or from an agent tool call when context goes stale. We return Markdown and optional structured extracts; you own chunking and the vector store. Pair scrape with map or crawl when you need many URLs, and with extract when fields must be JSON instead of prose.",
      },
    ],
    examples: [
      {
        title: "Step 1: scrape a URL to Markdown (curl)",
        code: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'`,
      },
      {
        title: "Step 2: same path with @webcrawl/client",
        code: CLIENT_SCRAPE_TS,
      },
      {
        title: "Step 3: agents via MCP (web_read)",
        code: MCP_HOSTED_JSON,
      },
      {
        title: "Response shape (illustrative)",
        code: SCRAPE_RESPONSE_EXAMPLE,
      },
    ],
    endpointNote: "Endpoint POST /v1/scrape. Credits: 1 per page; +2 when structured extraction is requested. MCP tool: web_read.",
    faqs: [
      {
        question: "What is a URL to Markdown API?",
        answer:
          "A URL to Markdown API fetches a web page and returns clean Markdown instead of raw HTML, so you can feed live pages into an LLM prompt, agent tool or RAG index without writing a custom parser for every site.",
      },
      {
        question: "How is URL to Markdown different from HTML to Markdown?",
        answer:
          "HTML to Markdown is the conversion step that turns page markup into Markdown. URL to Markdown is the product path that fetches a public URL and returns that Markdown in one API or MCP call. See /glossary/html-to-markdown for what the converter keeps and strips.",
      },
      {
        question: "How do I feed the Markdown to an LLM or RAG pipeline?",
        answer:
          "Read the markdown field from POST /v1/scrape (or web_read over MCP). Put it in the prompt for short context, or chunk and embed it with your own retrieval stack. Keep the source URL for citations. Pair with /v1/map or /v1/crawl when you need many pages.",
      },
      {
        question: "Can AI agents convert URLs to Markdown via MCP?",
        answer: `Yes. Point MCP clients at ${MCP_URL}, run npx @webcrawl/mcp with WEBCRAWL_API_KEY, or follow /docs/mcp. Agents call web_read to scrape a URL to Markdown on the same path as POST /v1/scrape.`,
      },
      {
        question: "Is there a free tier, and how does pricing work?",
        answer: `Free includes ${freeCredits} credits a month with no card. Pro starts at $20 for 10,000 credits on /pricing. Live per-endpoint costs are on GET /health as creditSchedule. Scrape is 1 credit per page (+2 when structured extraction is requested).`,
      },
      {
        question: "How is this different from the free website to Markdown tool?",
        answer:
          "The free tool at /tools/website-to-markdown is a capped browser preview of the same scrape capability. The API is for production keys, SDKs, MCP and higher volume.",
      },
    ],
    related: [
      { label: "HTML to Markdown", href: "/glossary/html-to-markdown" },
      { label: "Scrape product", href: "/scrape" },
      { label: "Scrape docs", href: "/docs/scrape" },
      { label: "MCP docs", href: "/docs/mcp" },
      { label: "Website to Markdown tool", href: "/tools/website-to-markdown" },
      { label: "HTML to Markdown tool", href: "/tools/html-to-markdown" },
      { label: "PDF to Markdown tool", href: "/tools/pdf-to-markdown" },
      { label: "DOCX to Markdown tool", href: "/tools/docx-to-markdown" },
      { label: "RAG use case", href: "/use-cases/rag-knowledge-base" },
      { label: "Web scraping API", href: "/web-scraping-api" },
      { label: "How to give an AI agent web access", href: "/blog/how-to-give-ai-agent-web-access" },
      { label: "Compare Firecrawl", href: "/compare/firecrawl" },
      { label: "Jina Reader alternative", href: "/alternatives/jina-reader" },
      { label: "Exa alternatives", href: "/alternatives/exa" },
      { label: "Open source web scraping tools", href: "/blog/best-open-source-web-scraping-tools" },
    ],
  },
  {
    slug: "web-scraping-api",
    href: "/web-scraping-api",
    docsHref: "/docs/api",
    fig: "crawl",
    name: "Web Scraping API",
    title: "Web Scraping API for AI: URL to markdown",
    description: `Web scraping API for AI agents and RAG: turn any URL into clean markdown or JSON via REST or MCP. MIT open source, self-host, ${freeCredits} free credits.`,
    eyebrow: "Web Scraping API for AI",
    headline: "Any URL to clean markdown or JSON for AI.",
    lead: `POST /v1/scrape turns any URL into clean, LLM-ready markdown or JSON in one call. Built as a web scraping API for AI agents and RAG pipelines, the same MIT engine covers scrape, crawl, map, search and extract over REST and hosted MCP. Self-host it, or start free with ${freeCredits} credits a month and no card.`,
    whyHeading: "Why AI developers pick this web scraping API.",
    valueProps: [
      "One POST /v1/scrape call returns LLM-ready Markdown by default, with optional JSON structured extraction",
      "Hosted MCP server (https://webcrawl.app/mcp) plus @webcrawl/mcp so agents can search, read, map, crawl and extract",
      "Scrape, crawl, map, search and extract in one MIT-licensed API surface",
      "Hosted credits with a free monthly allowance, or self-host the same engine",
    ],
    sections: [
      {
        title: "MCP for AI agents",
        body: `Connect Claude Desktop, Cursor, or any MCP client to ${MCP_URL} or run npx @webcrawl/mcp with WEBCRAWL_API_KEY. Agents get web_read, web_search, web_map, web_crawl, and web_extract over the same billing and engine as the REST API.`,
      },
      {
        title: "Scrape",
        body: "POST /v1/scrape turns one URL into Markdown or JSON. 1 credit per page, plus 2 when you add prompt, schema or extract fields. Start here when you already know the URL.",
      },
      {
        title: "Crawl",
        body: "POST /v1/crawl reads many pages from a start URL at 1 credit per page. Use path include and exclude filters, and async mode when you want a run id to poll.",
      },
      {
        title: "Map",
        body: "POST /v1/map lists page URLs without reading full bodies. 1 credit per call. Map first when you want to choose which URLs to scrape or crawl.",
      },
      {
        title: "Search",
        body: "POST /v1/search runs live web search with ranked results. Optional structured categories and scrapeOptions to read each result page in the same workflow.",
      },
      {
        title: "Extract",
        body: "POST /v1/extract pulls structured JSON from a URL with a prompt or schema (3 credits). Or pass prompt/schema on scrape to get Markdown and structured data together.",
      },
    ],
    examples: [
      {
        title: "Scrape a URL to markdown",
        code: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'`,
      },
      {
        title: "Search",
        code: `curl -s -X POST https://webcrawl.app/v1/search \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"query":"open source web scraping API","limit":5}'`,
      },
      {
        title: "TypeScript client",
        code: CLIENT_SCRAPE_TS,
      },
    ],
    endpointNote:
      "Credits from creditSchedule: scrape/map/crawl page or search 1; extract 3; structured surcharge +2. See GET /health.",
    faqs: [
      {
        question: "What is a web scraping API?",
        answer:
          "A web scraping API fetches a page for you and returns structured content your app can use. Webcrawl turns a URL into clean Markdown or JSON over REST and MCP, so agents and RAG pipelines do not parse raw HTML for every site.",
      },
      {
        question: "Is there a free tier, and how does pricing work?",
        answer: `Free includes ${freeCredits} credits a month with no card. Pro starts at $20 for 10,000 credits on /pricing. Live per-endpoint costs are on GET /health as creditSchedule.`,
      },
      {
        question: "What output formats does the API return?",
        answer:
          "Scrape returns Markdown by default, with optional JSON structured extraction via prompt or schema on the same request. Extract returns structured JSON. Search returns ranked results, and you can scrape those pages in the same workflow.",
      },
      {
        question: "Can AI agents use Webcrawl over MCP?",
        answer: `Yes. Point MCP clients at ${MCP_URL}, run npx @webcrawl/mcp with WEBCRAWL_API_KEY, or call REST with @webcrawl/client. The MCP server exposes search, read, crawl, map and extract tools.`,
      },
      {
        question: "Can I self-host this web scraping API?",
        answer: `Yes. The engine is MIT licensed at ${GITHUB_ENGINE}. Use the hosted API, or run the same packages yourself for CLI, MCP and self-hosted deployments.`,
      },
    ],
    related: [
      { label: "URL to Markdown", href: "/url-to-markdown" },
      { label: "Scrape", href: "/scrape" },
      { label: "Crawl", href: "/crawl" },
      { label: "Search", href: "/search" },
      { label: "Docs", href: "/docs" },
      { label: "Compare Firecrawl", href: "/compare/firecrawl" },
      { label: "ScraperAPI alternatives", href: "/alternatives/scraperapi" },
      { label: "Tavily alternatives", href: "/alternatives/tavily" },
      { label: "SerpAPI alternatives", href: "/alternatives/serpapi" },
      { label: "Exa alternatives", href: "/alternatives/exa" },
      { label: "Jina Reader alternative", href: "/alternatives/jina-reader" },
      { label: "Alternatives", href: "/alternatives" },
      { label: "Best web scraping APIs for LLMs", href: "/blog/best-web-scraping-apis-for-llms" },
      { label: "Open source web scraping tools", href: "/blog/best-open-source-web-scraping-tools" },
    ],
  },
  {
    slug: "mcp-web-search",
    href: "/mcp/web-search",
    docsHref: "/docs/mcp",
    fig: "search",
    name: "Web search MCP",
    title: "Web search MCP server",
    description: `Web search MCP server for Claude Desktop, Cursor and other clients. @webcrawl/mcp exposes web_search plus scrape, crawl, map and extract tools. Open source alternative to Tavily MCP and Exa MCP.`,
    eyebrow: "Web search MCP server",
    headline: "Live web search for your MCP client.",
    lead: `Agents do better with live web access than guessing from training data, and paid search APIs add cost on every call. Webcrawl ships a web search MCP server via @webcrawl/mcp and hosted ${MCP_URL}, with web_search plus read, crawl, map and extract tools your agent can call directly.`,
    whyHeading: "Why developers run a web search MCP server.",
    valueProps: [
      "web_search finds live pages; web_read turns a URL into Markdown in the same MCP server",
      "Works with Claude Desktop, Cursor, Claude CLI and other MCP clients",
      "Hosted URL or local npx @webcrawl/mcp with WEBCRAWL_API_KEY",
      "Open-source MIT engine you can self-host instead of locking into a proprietary search MCP",
    ],
    sections: [
      {
        title: "Tools @webcrawl/mcp exposes",
        body: "The package registers: web_search, web_read, web_parse, web_parse_status, web_map, web_crawl, web_extract, web_rerank, web_monitor and search_categories. web_search maps to POST /v1/search. web_read maps to POST /v1/scrape with Markdown. Use search_categories to list structured search categories the API supports.",
      },
      {
        title: "Compared with Tavily MCP and Exa MCP",
        body: "Tavily and Exa publish MCP integrations aimed at agent web search. Webcrawl also exposes web_search over MCP, and adds scrape, crawl, map and extract on the same server, with an MIT self-hostable engine. See /alternatives/tavily, /alternatives/exa, /compare/tavily and /compare/exa for sourced pricing and license facts.",
      },
      {
        title: "Claude Desktop and Cursor setup",
        body: "Add the hosted MCP URL, or run the local package with an API key. For one-command installs, use the webcrawl setup CLI targeting your agent.",
      },
    ],
    examples: [
      {
        title: "Hosted MCP (Claude Desktop, Cursor and other clients)",
        code: MCP_HOSTED_JSON,
      },
      {
        title: "Claude CLI",
        code: SETUP_COMMANDS.claudeMcpHosted,
      },
      {
        title: "Local @webcrawl/mcp with API key",
        code: MCP_LOCAL_JSON,
      },
      {
        title: "One-command setup",
        code: `${SETUP_COMMANDS.cursor}
${SETUP_COMMANDS.claude}
npx webcrawl setup --agent claude --agent cursor --agent codex`,
      },
    ],
    endpointNote: `Hosted MCP: ${MCP_URL}. Package: @webcrawl/mcp. Search credits follow POST /v1/search on creditSchedule.`,
    faqs: [
      {
        question: "What is a web search MCP server?",
        answer:
          "An MCP server that lets an agent call live web search (and usually page read) as tools, instead of guessing from training data or pasting URLs by hand.",
      },
      {
        question: "Which tools does @webcrawl/mcp expose?",
        answer:
          "web_search, web_read, web_parse, web_parse_status, web_map, web_crawl, web_extract, web_rerank, web_monitor and search_categories.",
      },
      {
        question: "How do I add Webcrawl to Claude Desktop or Cursor?",
        answer:
          "Paste the hosted MCP JSON into your client config, run the Claude mcp add command, or use the webcrawl setup CLI targeting the claude or cursor agent.",
      },
      {
        question: "Is this a Tavily MCP or Exa MCP alternative?",
        answer:
          "Yes when you want open-source, self-hostable web search plus scrape/crawl/map/extract on one MCP server. Compare facts on /alternatives/exa, /compare/tavily and /compare/exa.",
      },
      {
        question: "Do I need an API key for hosted MCP?",
        answer:
          "Hosted MCP at https://webcrawl.app/mcp uses interactive sign-in when the client asks. For local npx @webcrawl/mcp, set WEBCRAWL_API_KEY.",
      },
    ],
    related: [
      { label: "MCP docs", href: "/docs/mcp" },
      { label: "Agents", href: "/agents" },
      { label: "Search API", href: "/search" },
      { label: "Cursor integration", href: "/integrations/cursor" },
      { label: "Claude Code integration", href: "/integrations/claude-code" },
      { label: "Tavily alternatives", href: "/alternatives/tavily" },
      { label: "Compare Tavily", href: "/compare/tavily" },
      { label: "SerpAPI alternatives", href: "/alternatives/serpapi" },
      { label: "Compare SerpAPI", href: "/compare/serpapi" },
      { label: "Exa alternatives", href: "/alternatives/exa" },
      { label: "Compare Exa", href: "/compare/exa" },
      { label: "Jina Reader alternative", href: "/alternatives/jina-reader" },
    ],
  },
];

export function getKeywordLander(slug: string): KeywordLander | undefined {
  return KEYWORD_LANDERS.find((p) => p.slug === slug);
}

export function getKeywordLanderByHref(href: string): KeywordLander | undefined {
  return KEYWORD_LANDERS.find((p) => p.href === href);
}
