/**
 * Product landing pages at /scrape, /crawl, /search, /map.
 * Facts only from billing plans, docs and OpenAPI. No invented benchmarks.
 */

import { FREE_MONTHLY_CREDITS } from "../billing/plans";
import { GITHUB_ENGINE } from "../seo/site";

export type ProductLander = {
  slug: "scrape" | "crawl" | "search" | "map";
  href: string;
  docsHref: string;
  fig: "scrape" | "crawl" | "search" | "map";
  name: string;
  title: string;
  description: string;
  eyebrow: string;
  headline: string;
  lead: string;
  valueProps: string[];
  exampleTitle: string;
  example: string;
  endpoint: string;
  credits: string;
  faqs: { question: string; answer: string }[];
};

const freeCredits = FREE_MONTHLY_CREDITS.toLocaleString("en-US");

export const PRODUCT_LANDERS: ProductLander[] = [
  {
    slug: "scrape",
    href: "/scrape",
    docsHref: "/docs/scrape",
    fig: "scrape",
    name: "Scrape",
    title: "Scrape API for AI agents | Webcrawl",
    description: `Turn any URL into clean Markdown or JSON for agent context. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    eyebrow: "Scrape",
    headline: "Any URL, ready for your agent.",
    lead: `Agents perform better with live web access than guessing from training data. Webcrawl scrape returns clean Markdown or JSON from a single page so your agent can cite what is on the web right now. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    valueProps: [
      "POST /v1/scrape returns main content as Markdown for LLM context",
      "Optional prompt or schema extraction on the same request (+2 credits)",
      "Same engine over REST, MCP, CLI and @webcrawl/client",
    ],
    exampleTitle: "Scrape a page",
    example: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'`,
    endpoint: "POST /v1/scrape",
    credits: "1 credit per page; +2 when structured extraction is requested",
    faqs: [
      {
        question: "What does scrape return?",
        answer:
          "A successful response includes the page URL, title, Markdown of the main content, links found on the page, cache status and credits charged.",
      },
      {
        question: "How do credits work for scrape?",
        answer:
          "Scrape costs 1 credit per page. Adding prompt, schema or extract fields adds 2 credits for structured data.",
      },
      {
        question: "Is Webcrawl open source?",
        answer: `Yes. The engine is MIT licensed at ${GITHUB_ENGINE}. The same code powers the CLI, @webcrawl/mcp and the hosted API.`,
      },
      {
        question: "How do I get started?",
        answer: `Create a free account for ${freeCredits} credits a month with no card, or connect the hosted MCP URL at https://webcrawl.app/mcp.`,
      },
      {
        question: "Looking for URL to Markdown or a full web scraping API?",
        answer:
          "See /url-to-markdown for website to Markdown and RAG, /glossary/html-to-markdown for HTML to Markdown conversion details, /web-scraping-api for scrape, crawl, map, search and extract in one API, and /compare/firecrawl for a sourced Firecrawl comparison.",
      },
    ],
  },
  {
    slug: "crawl",
    href: "/crawl",
    docsHref: "/docs/crawl",
    fig: "crawl",
    name: "Crawl",
    title: "Crawl API for AI agents | Webcrawl",
    description: `Crawl a docs site or catalogue into LLM-ready pages. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    eyebrow: "Crawl",
    headline: "Whole sites, agent-ready.",
    lead: `Agents perform better with live web access than guessing from training data. Webcrawl crawl reads many pages from a start URL so your agent can load a docs tree or catalogue into context. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    valueProps: [
      "POST /v1/crawl reads pages from a start URL at 1 credit per page",
      "Path include and exclude filters keep crawls scoped",
      "Async mode returns a run id you can poll with GET /v1/runs/{id}",
    ],
    exampleTitle: "Crawl a docs section",
    example: `curl -s -X POST https://webcrawl.app/v1/crawl \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://docs.example.com/guides","maxPages":25}'`,
    endpoint: "POST /v1/crawl",
    credits: "1 credit per page crawled",
    faqs: [
      {
        question: "When should I crawl instead of scrape?",
        answer:
          "Use scrape for one known URL. Use crawl when you want many pages discovered and read from a start URL.",
      },
      {
        question: "Can crawls run asynchronously?",
        answer:
          "Yes. Pass async: true to return a run id immediately, or poll GET /v1/runs/{id} when a long crawl returns 202.",
      },
      {
        question: "How are crawl credits charged?",
        answer: "Crawl costs 1 credit per page read. Path filters help you avoid pages you do not need.",
      },
      {
        question: "Is there a free tier?",
        answer: `Yes. Free includes ${freeCredits} credits a month with no card. See /pricing for Pro plans.`,
      },
      {
        question: "Need scrape, map, search or a full web scraping API?",
        answer:
          "See /scrape for a single URL, /map to discover URLs, /search for live web search, and /web-scraping-api for scrape, crawl, map, search and extract in one API.",
      },
    ],
  },
  {
    slug: "search",
    href: "/search",
    docsHref: "/docs/search",
    fig: "search",
    name: "Search",
    title: "Web search API for AI agents | Webcrawl",
    description: `Live web search with ranked results and optional structured categories. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    eyebrow: "Search",
    headline: "Live search for agents.",
    lead: `Agents perform better with live web access than guessing from training data. Webcrawl search ranks live results and can read each page so your agent works from current sources. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    valueProps: [
      "POST /v1/search returns ranked live results",
      "Optional structured categories for offers, listings, flights, hotels and businesses",
      "Optional scrapeOptions to read each result page into Markdown",
    ],
    exampleTitle: "Search the live web",
    example: `curl -s -X POST https://webcrawl.app/v1/search \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"query":"open source web crawl API","limit":5}'`,
    endpoint: "POST /v1/search",
    credits: "1 credit base; +2 when structured verticals return results",
    faqs: [
      {
        question: "Is this local search or live web search?",
        answer:
          "Webcrawl search queries the live web. List available structured categories with GET /v1/search/categories.",
      },
      {
        question: "How do search credits work?",
        answer:
          "Search costs 1 credit. When a structured category returns results, an extra 2 credits apply.",
      },
      {
        question: "Can I scrape the result pages too?",
        answer:
          "Yes. Pass scrapeOptions on the search request to read each result page in the same call.",
      },
      {
        question: "How do agents connect?",
        answer:
          "Use the hosted MCP URL https://webcrawl.app/mcp, run npx @webcrawl/mcp with an API key, or call REST with @webcrawl/client. Setup details for Claude Desktop and Cursor are on /mcp/web-search.",
      },
      {
        question: "Looking for a full web scraping API?",
        answer:
          "See /web-scraping-api for scrape, crawl, map, search and extract in one API, /url-to-markdown for website to Markdown, and /docs for the REST reference.",
      },
      {
        question: "Comparing web search APIs like Tavily?",
        answer:
          "See /alternatives/tavily for Tavily alternatives aimed at agent web search and page content, and /compare/tavily for a sourced side-by-side with Webcrawl.",
      },
      {
        question: "Looking for SerpAPI alternatives?",
        answer:
          "See /alternatives/serpapi for SerpAPI alternatives that combine search with page content as markdown for agents, and /compare/serpapi for a sourced side-by-side with Webcrawl.",
      },
      {
        question: "Comparing web search APIs like Exa?",
        answer:
          "See /alternatives/exa for Exa alternatives aimed at agent web search plus scrape to markdown, and /compare/exa for a sourced side-by-side with Webcrawl.",
      },
    ],
  },
  {
    slug: "map",
    href: "/map",
    docsHref: "/docs/map",
    fig: "map",
    name: "Map",
    title: "Site map API for AI agents | Webcrawl",
    description: `Discover every URL on a site without reading page bodies. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    eyebrow: "Map",
    headline: "Find the URLs that matter.",
    lead: `Agents perform better with live web access than guessing from training data. Webcrawl map lists page URLs on a site so your agent can choose what to scrape or crawl next. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    valueProps: [
      "POST /v1/map returns URLs without reading full page bodies",
      "1 credit per map call, with path and domain filters",
      "Pair with scrape or crawl for RAG and docs ingestion",
    ],
    exampleTitle: "Map a site",
    example: `curl -s -X POST https://webcrawl.app/v1/map \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com","limit":200,"includePaths":["/docs/*"]}'`,
    endpoint: "POST /v1/map",
    credits: "1 credit",
    faqs: [
      {
        question: "How is map different from crawl?",
        answer:
          "Map discovers URLs without reading page bodies. Crawl reads the pages. Map first when you want to pick which URLs to spend scrape or crawl credits on.",
      },
      {
        question: "What does a map response include?",
        answer:
          "A successful response includes a links array of page URLs, plus metadata such as source, cache status and pages crawled when a sitemap is missing.",
      },
      {
        question: "Is there a free tool for this?",
        answer:
          "Yes. The free website URL extractor at /tools/website-url-extractor uses the same map capability with a capped preview.",
      },
      {
        question: "Is Webcrawl open source?",
        answer: `Yes. Self-host from ${GITHUB_ENGINE} or use the hosted API with ${freeCredits} free credits a month.`,
      },
    ],
  },
];

export function getProductLander(slug: string): ProductLander | undefined {
  return PRODUCT_LANDERS.find((p) => p.slug === slug);
}
