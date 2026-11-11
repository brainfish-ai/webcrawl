/** Glossary terms for SEO definition pages. */

export type GlossaryTerm = {
  slug: string;
  href: string;
  term: string;
  title: string;
  description: string;
  /** 150–400 words of plain definition copy (no em dashes). */
  body: string;
  exampleTitle: string;
  example: string;
  related: { term: string; href: string }[];
};

export const GLOSSARY: GlossaryTerm[] = [
  {
    slug: "llms-txt",
    href: "/glossary/llms-txt",
    term: "llms.txt",
    title: "What is llms.txt?",
    description:
      "llms.txt is a Markdown index that helps language models and agents find the important pages on a website. Learn the format and see Webcrawl examples.",
    body: `llms.txt is a proposed convention for publishing a concise, Markdown-formatted index of a website for large language models and AI agents. The file usually lives at the site root (for example https://example.com/llms.txt) and lists the pages that matter most: product docs, API references, pricing, policy pages, and other high-signal URLs.

Unlike robots.txt, which tells crawlers what they may fetch, llms.txt is written for readers that want orientation. A short llms.txt often contains a one-line site summary and a curated link list. A longer companion file, commonly named llms-full.txt, expands those entries with more context so an agent can cite the right page without scraping the entire domain first.

Teams adopt llms.txt when agents keep missing the canonical docs, confusing marketing pages with API references, or burning crawl credits on low-value URLs. Publishing an explicit index is cheaper than hoping a general crawl ranks pages the way humans would. Webcrawl publishes our own index at /llms.txt and /llms-full.txt, and the free llms.txt generator can draft both files from a public site map.

The format is intentionally simple Markdown rather than a new binary protocol. That makes the file easy to review in git, serve as a static asset, and open in any editor. You can generate a first draft with Webcrawl map plus a few scrapes for titles, then edit the list by hand so agents see the same information architecture you would give a new teammate.`,
    exampleTitle: "Minimal llms.txt",
    example: `# Example Corp

> Example Corp builds billing APIs for developers.

## Docs

- [Getting started](https://example.com/docs): Install and first request
- [API reference](https://example.com/docs/api): Endpoints and auth
- [Pricing](https://example.com/pricing): Plans and credits`,
    related: [
      { term: "llms.txt generator", href: "/tools/llms-txt-generator" },
      { term: "LLM-ready Markdown", href: "/glossary/llm-ready-markdown" },
      { term: "Web crawling vs scraping", href: "/glossary/web-crawling-vs-web-scraping" },
    ],
  },
  {
    slug: "web-crawling-vs-web-scraping",
    href: "/glossary/web-crawling-vs-web-scraping",
    term: "Web crawling vs web scraping",
    title: "Web crawling vs web scraping",
    description:
      "Crawling discovers and walks many URLs; scraping extracts content from a page. How Webcrawl splits map, crawl, and scrape for agents.",
    body: `Web crawling and web scraping are related but not the same job. Crawling is the process of discovering URLs and walking a site (or a set of sites) according to rules: start URL, depth, path filters, and budgets. Scraping is the act of fetching a specific URL and turning the response into structured or cleaned content such as Markdown, JSON fields, or links.

In practice, products blur the words because agents usually need both. You crawl (or map) to learn which pages exist, then scrape the ones that matter. A sitemap-style map may list URLs without reading every body. A crawl reads many pages in sequence. A single scrape targets one URL you already know.

Why the distinction matters for AI stacks: discovery without extraction wastes less money when you only need a URL list; extraction without discovery fails when you do not know the right paths. Webcrawl exposes both shapes explicitly. POST /v1/map discovers links. POST /v1/crawl reads multiple pages from a start URL. POST /v1/scrape fetches one URL as clean Markdown (and related parse paths handle PDFs and captioned YouTube URLs). Search finds pages across the public web before you scrape them.

If you are comparing vendors, ask whether “crawl” means URL discovery, multi-page fetch, browser automation, or all three. Clear endpoint names keep credit estimates honest and make MCP tool calls easier for agents to choose correctly.`,
    exampleTitle: "Typical agent sequence",
    example: `# 1) Discover
curl -s -X POST https://webcrawl.app/v1/map -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" -d '{"url":"https://example.com"}'

# 2) Scrape one page
curl -s -X POST https://webcrawl.app/v1/scrape -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" -d '{"url":"https://example.com/docs"}'`,
    related: [
      { term: "URL extractor", href: "/tools/website-url-extractor" },
      { term: "Website to Markdown", href: "/tools/website-to-markdown" },
      { term: "MCP server", href: "/glossary/mcp-server" },
    ],
  },
  {
    slug: "mcp-server",
    href: "/glossary/mcp-server",
    term: "MCP server",
    title: "What is an MCP server?",
    description:
      "An MCP server exposes tools and resources to AI clients over the Model Context Protocol. How Webcrawl MCP works hosted and locally.",
    body: `MCP stands for Model Context Protocol. An MCP server is a process (or HTTP endpoint) that advertises tools and resources an AI client can call during a conversation. Instead of pasting API docs into a prompt, the client discovers operations such as “scrape URL” or “search the web” and invokes them with structured arguments.

For web access, an MCP server is often the difference between an agent that guesses from training data and one that can fetch a live page. Clients like Claude Code, Cursor, Codex, and ChatGPT (via connectors) can attach MCP servers. The server handles auth, validation, and the underlying HTTP calls to your API.

Webcrawl ships MCP in two ways. Hosted MCP lives at https://webcrawl.app/mcp and is meant for interactive sign-in from supported clients. Local MCP runs with npx -y @webcrawl/mcp and typically uses WEBCRAWL_API_KEY against the hosted API or your self-hosted base URL. The webcrawl CLI setup command can register those configs for Claude, Cursor, Codex, Gemini, and Windsurf.

When you evaluate “MCP for web scraping,” check whether the server is official, whether tools map cleanly to scrape/crawl/search, and whether you can self-host. Webcrawl’s engine is MIT licensed; the same tools are available over REST with @webcrawl/client if your runtime does not speak MCP.`,
    exampleTitle: "Hosted MCP config",
    example: `{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}`,
    related: [
      { term: "Best MCP servers for web scraping", href: "/blog/best-mcp-servers-for-web-scraping" },
      { term: "Cursor integration", href: "/integrations/cursor" },
      { term: "Claude Code integration", href: "/integrations/claude-code" },
    ],
  },
  {
    slug: "llm-ready-markdown",
    href: "/glossary/llm-ready-markdown",
    term: "LLM-ready Markdown",
    title: "What is LLM-ready Markdown?",
    description:
      "LLM-ready Markdown is cleaned page text with headings, lists, and links preserved for models. How Webcrawl scrape output is shaped for agents.",
    body: `LLM-ready Markdown is web content converted into Markdown that language models can read without wading through raw HTML, scripts, or layout noise. The goal is not pixel-perfect visual fidelity. The goal is stable headings, paragraphs, lists, tables when present, and links that still point at real URLs.

Agents prefer Markdown because it compresses better than HTML, preserves hierarchy, and matches how many prompts already present documentation. A good converter removes navigation chrome when possible, keeps code fences intact, and avoids dumping every attribute from the DOM into the prompt.

Webcrawl’s scrape path returns Markdown suited for that workflow. Feed a public URL to POST /v1/scrape (or the free website to Markdown tool) and you get text an agent can quote, chunk for RAG, or pass into an extractor. Related parse endpoints turn PDFs and captioned YouTube videos into Markdown as well, so the same downstream chunking logic can handle more than HTML pages.

“LLM-ready” does not mean the model will always answer correctly. It means the input is shaped for reasoning: fewer tokens wasted on boilerplate, clearer section boundaries, and links you can crawl next. Pair Markdown scrape output with map/crawl for coverage, and with extract when you need strict JSON fields instead of prose.`,
    exampleTitle: "Scrape to Markdown",
    example: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs"}'`,
    related: [
      { term: "Website to Markdown", href: "/tools/website-to-markdown" },
      { term: "PDF to Markdown", href: "/tools/pdf-to-markdown" },
      { term: "RAG knowledge base", href: "/use-cases/rag-knowledge-base" },
    ],
  },
];

export function getGlossaryTerm(slug: string): GlossaryTerm | undefined {
  return GLOSSARY.find((g) => g.slug === slug);
}

export const GLOSSARY_HUB = {
  title: "Web crawling glossary",
  description:
    "Short definitions for llms.txt, crawling vs scraping, MCP servers, and LLM-ready Markdown, with runnable Webcrawl examples.",
  intro: "Straight definitions for the words agents and developers keep mixing up, plus a copy-paste example for each term.",
} as const;
