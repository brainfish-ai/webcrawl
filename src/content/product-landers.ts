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
  /** Optional contextual links (for example scrape → crawl API). */
  related?: { label: string; href: string }[];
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
    description: `Turn any single URL into clean Markdown or JSON for agent context. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
    eyebrow: "Scrape",
    headline: "Any single URL, ready for your agent.",
    lead: `Agents perform better with live web access than guessing from training data. Webcrawl scrape returns clean Markdown or JSON from one known page so your agent can cite what is on the web right now. Use scrape when you already have the URL. MIT-licensed open source with a hosted API, MCP server, and ${freeCredits} free credits a month.`,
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
        question: "Need whole-site or recursive crawling instead?",
        answer:
          "Scrape is for one known URL. For whole-site or recursive crawling from a start URL, use the crawl API at /crawl. See /url-to-markdown for website to Markdown and RAG, and /web-scraping-api for scrape, crawl, map, search and extract in one API.",
      },
    ],
    related: [
      { label: "crawl API", href: "/crawl" },
      { label: "URL to Markdown", href: "/url-to-markdown" },
      { label: "Web scraping API", href: "/web-scraping-api" },
    ],
  },
  {
    slug: "crawl",
    href: "/crawl",
    docsHref: "/docs/crawl",
    fig: "crawl",
    name: "Crawl",
    title: "Crawl API: crawl a whole website to markdown | Webcrawl",
    description: `Crawl a whole website to Markdown with POST /v1/crawl. Recursive crawl from a start URL for agents and RAG. MIT open source, ${freeCredits} free credits a month.`,
    eyebrow: "Crawl API",
    headline: "Crawl API: a web crawler API for whole websites.",
    lead: `A crawl API starts at one URL, follows in-scope links, and returns each page as Markdown so you can load a docs site or catalogue into agent or RAG context. Webcrawl crawl (POST /v1/crawl) is that web crawler API: recursive crawl from a start URL, path include and exclude filters, 1 credit per page, and the same path over REST or MCP web_crawl. MIT-licensed open source with a hosted API and ${freeCredits} free credits a month.`,
    valueProps: [
      "POST /v1/crawl recursively reads pages from a start URL at 1 credit per page",
      "Returns page Markdown ready for LLM context, agents and RAG ingestion",
      "Path include and exclude filters keep whole-site crawls scoped",
      "Async mode returns a run id you can poll with GET /v1/runs/{id}",
    ],
    exampleTitle: "Crawl a docs section",
    example: `curl -s -X POST https://webcrawl.app/v1/crawl \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://docs.example.com/guides","maxPages":25,"excludePaths":["/guides/archive"]}'`,
    endpoint: "POST /v1/crawl",
    credits: "1 credit per page crawled",
    faqs: [
      {
        question: "What is a crawl API?",
        answer:
          "A crawl API takes a start URL, discovers linked pages in scope, and reads each page so you get multi-page content instead of one known URL. Webcrawl crawl (POST /v1/crawl) returns those pages as Markdown for agents, RAG and docs ingestion.",
      },
      {
        question: "Crawl API vs scrape API: what is the difference?",
        answer:
          "Scrape (POST /v1/scrape) fetches one known URL. Crawl (POST /v1/crawl) starts from a URL, follows in-scope links, and reads many pages. Use scrape when you already have the page; use the crawl API for whole-site or recursive crawling.",
      },
      {
        question: "Can I crawl a site recursively?",
        answer:
          "Yes. POST /v1/crawl recursively discovers and reads pages from your start URL. Use maxPages (or limit) to cap how many pages are read, and includePaths or excludePaths to keep the crawl under the paths you care about. With no includePaths, a start URL that has a path stays under that path.",
      },
      {
        question: "How do I use the crawl API from an AI agent or MCP?",
        answer:
          "Point an MCP client at https://webcrawl.app/mcp or run npx @webcrawl/mcp with WEBCRAWL_API_KEY, then call web_crawl. The same job is available over REST as POST /v1/crawl with your API key. Setup details are on /docs/mcp and /docs/crawl.",
      },
      {
        question: "Can crawls run asynchronously?",
        answer:
          "Yes. Pass async: true to return a run id immediately, or poll GET /v1/runs/{id} when a long crawl returns 202.",
      },
      {
        question: "How are crawl credits charged?",
        answer: `Crawl costs 1 credit per page read. Free includes ${freeCredits} credits a month with no card. See /pricing for Pro plans.`,
      },
    ],
    related: [
      { label: "Scrape API", href: "/scrape" },
      { label: "Map API", href: "/map" },
      { label: "Crawl docs", href: "/docs/crawl" },
      { label: "Web scraping API", href: "/web-scraping-api" },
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
