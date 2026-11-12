/** Long-form use-case SEO pages (subset of real product capabilities). */

export type UseCasePage = {
  slug: string;
  href: string;
  title: string;
  description: string;
  intro: string;
  steps: { title: string; body: string }[];
  exampleTitle: string;
  example: string;
  faqs: { question: string; answer: string }[];
};

export const USE_CASE_PAGES: UseCasePage[] = [
  {
    slug: "rag-knowledge-base",
    href: "/use-cases/rag-knowledge-base",
    title: "Build a RAG knowledge base from the web",
    description:
      "Use Webcrawl map, scrape, and crawl to collect LLM-ready Markdown for retrieval-augmented generation. MIT engine, hosted API, and MCP.",
    intro:
      "RAG quality tracks source quality. We help you discover the right URLs, fetch clean Markdown, and refresh pages without inventing a separate document pipeline.",
    steps: [
      {
        title: "Map the docs site",
        body: "Start with POST /v1/map on your docs origin so you get a URL list before you spend crawl credits on every asset.",
      },
      {
        title: "Scrape or crawl Markdown",
        body: "Call POST /v1/scrape for priority pages, or POST /v1/crawl when you want multiple pages from one start URL. Store the Markdown your retriever already understands.",
      },
      {
        title: "Extract fields when you need JSON",
        body: "Use POST /v1/extract with a prompt or schema for changelogs, version numbers, or pricing tables that should land as structured records.",
      },
      {
        title: "Keep agents connected",
        body: "Expose the same capabilities over MCP (hosted or @webcrawl/mcp) so coding agents can refresh a page during a task instead of relying on stale chunks alone.",
      },
    ],
    exampleTitle: "Scrape a docs page for your index",
    example: `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs/getting-started"}'`,
    faqs: [
      {
        question: "Does Webcrawl embed documents for me?",
        answer:
          "No. We return Markdown and structured extracts you can embed with your own vector store or search stack.",
      },
      {
        question: "Can I include PDFs in the knowledge base?",
        answer:
          "Yes. POST /v1/parse (or scrape of a PDF URL) converts PDF text to Markdown for the same chunking path as HTML pages.",
      },
      {
        question: "How do credits work for RAG ingestion?",
        answer:
          "Map is 1 credit. Scrape and crawl charge per page. Extract is 3 credits. Check GET /health creditSchedule for the live table.",
      },
    ],
  },
  {
    slug: "price-monitoring",
    href: "/use-cases/price-monitoring",
    title: "Price monitoring with Webcrawl",
    description:
      "Watch product and pricing pages with Webcrawl monitors, scrapes, and webhook or email alerts. Built on the same MIT web access API agents use.",
    intro:
      "Price monitoring is recurring scrape plus a trigger. We already ship monitors with intervals, conditions, email alerts, and webhooks, so you do not need a side scraper’s cron.",
    steps: [
      {
        title: "Scrape the pricing page once",
        body: "Use POST /v1/scrape or /v1/extract to confirm the Markdown or JSON fields you care about (plan names, amounts, availability).",
      },
      {
        title: "Create a monitor",
        body: "Create a monitor on the URL (CLI: npx webcrawl monitor create, or the monitors REST API) with an interval and an optional condition such as a price threshold or text match.",
      },
      {
        title: "Alert over email or webhook",
        body: "Attach notify email and/or a webhook URL. When a check triggers, we POST a JSON event your automation (n8n, custom worker) can consume.",
      },
      {
        title: "Act from an agent",
        body: "Agents can also scrape on demand over MCP when a human asks “did pricing change?” without waiting for the next interval.",
      },
    ],
    exampleTitle: "Create a monitor from the CLI",
    example: `npx webcrawl login
npx webcrawl monitor create https://example.com/pricing \\
  --interval 60 \\
  --watch-for "Pricing tiers and discounts" \\
  --condition 'content contains "$20"' \\
  --notify-email true \\
  --webhook https://example.com/hooks/webcrawl`,
    faqs: [
      {
        question: "Do monitors exist in Webcrawl today?",
        answer:
          "Yes. Hosted Webcrawl supports monitors over the API, CLI, and dashboard, with email and webhook notifications.",
      },
      {
        question: "Is browser automation required for price checks?",
        answer:
          "Many pricing pages work with scrape/extract. Interact exists for browser automation jobs, but start with scrape before spending browser minutes.",
      },
      {
        question: "Can I export history to a warehouse?",
        answer:
          "Use webhook payloads or periodic scrape results in your own store. Webcrawl focuses on fetch, diff, and notify rather than owning your analytics warehouse.",
      },
    ],
  },
  {
    slug: "lead-enrichment",
    href: "/use-cases/lead-enrichment",
    title: "Lead enrichment from public web pages",
    description:
      "Enrich leads with public company and product pages using Webcrawl search, scrape, and extract. MIT engine, hosted API, and MCP for agents.",
    intro:
      "Lead enrichment is finding the right public URL, reading it as Markdown or JSON fields, and writing those fields into your CRM. We give you search, scrape, and extract so your pipeline owns the merge logic.",
    steps: [
      {
        title: "Search for the company or product page",
        body: "Use POST /v1/search with the company name plus site or product cues. Store the top URLs your enrichment job trusts.",
      },
      {
        title: "Scrape the page to Markdown",
        body: "Call POST /v1/scrape on the chosen URL. Keep Markdown when a human or agent should review the source.",
      },
      {
        title: "Extract structured fields",
        body: "Call POST /v1/extract with a prompt or schema for fields such as product name, pricing blurb, careers URL, or tech stack mentions that appear on public pages.",
      },
      {
        title: "Automate from Zapier, Make, or n8n",
        body: "Trigger enrichment from a new CRM row via HTTP. See the Zapier, Make, and n8n integration guides for REST patterns.",
      },
    ],
    exampleTitle: "Extract public company facts",
    example: `curl -s -X POST https://webcrawl.app/v1/extract \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"urls":["https://example.com"],"prompt":"Return company name, one-line product summary, and pricing page URL if present."}'`,
    faqs: [
      {
        question: "Does Webcrawl replace a CRM enrichment vendor?",
        answer:
          "No. We fetch and structure public web pages. Your CRM, warehouse, or agent decides how to merge and store the fields.",
      },
      {
        question: "Can agents enrich a lead during a chat?",
        answer:
          "Yes. Connect hosted MCP or @webcrawl/mcp and ask the agent to search then scrape the company site.",
      },
      {
        question: "How many credits does enrichment use?",
        answer:
          "Search is 1 credit. Scrape is 1 credit per page. Extract is 3 credits. Check GET /health creditSchedule for the live table.",
      },
    ],
  },
  {
    slug: "competitor-monitoring",
    href: "/use-cases/competitor-monitoring",
    title: "Competitor monitoring with Webcrawl",
    description:
      "Watch competitor pricing, changelog, and feature pages with Webcrawl scrapes, monitors, and webhook alerts. Built on the same MIT web access API.",
    intro:
      "Competitor monitoring is recurring reads of public pages you already care about. Use scrape and extract for a baseline, then monitors for interval checks and alerts.",
    steps: [
      {
        title: "Pick the pages that matter",
        body: "Map a competitor docs or marketing origin with POST /v1/map, then shortlist pricing, changelog, and feature URLs.",
      },
      {
        title: "Baseline with scrape or extract",
        body: "Scrape Markdown for human review, or extract JSON fields when you want a stable schema for diffs.",
      },
      {
        title: "Create monitors",
        body: "Create a monitor per URL (CLI: npx webcrawl monitor create, or the monitors REST API) with an interval and optional text or condition match.",
      },
      {
        title: "Route alerts into automation",
        body: "Attach email and/or webhook notifications. Feed webhooks into n8n, Make, or Zapier when a page changes.",
      },
    ],
    exampleTitle: "Monitor a competitor pricing page",
    example: `npx webcrawl login
npx webcrawl monitor create https://example.com/pricing \\
  --interval 360 \\
  --watch-for "Plan names, prices, and featured discounts" \\
  --notify-email true \\
  --webhook https://example.com/hooks/competitor`,
    faqs: [
      {
        question: "How is this different from price monitoring?",
        answer:
          "Same building blocks. Price monitoring focuses on your SKUs or market prices. Competitor monitoring usually covers pricing plus changelog and feature pages across several domains.",
      },
      {
        question: "Can I watch a whole docs section?",
        answer:
          "Map the section first, then create monitors for the URLs you care about, or crawl on a schedule and store Markdown hashes in your own system.",
      },
      {
        question: "Do monitors support webhooks today?",
        answer:
          "Yes. Hosted monitors can notify by email and webhook. See the price monitoring guide for the same alert pattern.",
      },
    ],
  },
  {
    slug: "ai-agent-web-access",
    href: "/use-cases/ai-agent-web-access",
    title: "Give AI agents live web access",
    description:
      "Connect Claude Code, Cursor, Codex, and other agents to live web search and scrape with Webcrawl MCP, CLI, and REST. Free tier and MIT self-host.",
    intro:
      "Agents guess when they cannot fetch. Webcrawl gives them search, scrape, crawl, map, and extract over MCP or REST so answers can cite live pages.",
    steps: [
      {
        title: "Install MCP for your coding agent",
        body: "Run npx webcrawl setup with the agent flag for Claude, Cursor, or Codex, or point the client at https://webcrawl.app/mcp.",
      },
      {
        title: "Verify with doctor and a scrape",
        body: "Run npx webcrawl doctor and ask the agent to scrape a public docs URL. Confirm Markdown comes back before you build workflows on top.",
      },
      {
        title: "Wrap REST when the runtime is not MCP",
        body: "For LangChain, LlamaIndex, Mastra, CrewAI, or the OpenAI Agents SDK, call @webcrawl/client or REST from tools you own.",
      },
      {
        title: "Self-host when you need the engine in your VPC",
        body: "The MIT webcrawl-anything engine, webcrawl CLI, and @webcrawl/mcp package run locally. Point clients at your base URL when you self-host.",
      },
    ],
    exampleTitle: "Hosted MCP config",
    example: `{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}`,
    faqs: [
      {
        question: "Is there a free way to try agent web access?",
        answer:
          "Yes. Hosted accounts get 1,000 credits a month with no card, and the MIT engine can run locally via the webcrawl CLI and @webcrawl/mcp.",
      },
      {
        question: "Which clients have setup helpers?",
        answer:
          "The webcrawl setup CLI targets Claude, Cursor, Codex, Gemini, and Windsurf. Other clients can use the hosted MCP URL or REST.",
      },
      {
        question: "Where can I read more?",
        answer:
          "See the blog post on giving agents web access, the MCP glossary entry, and the Cursor, Claude Code, and Codex integration guides.",
      },
    ],
  },
  {
    slug: "documentation-ingestion",
    href: "/use-cases/documentation-ingestion",
    title: "Documentation ingestion: docs site to Markdown",
    description:
      "Turn a docs site into LLM-ready Markdown with Webcrawl map, scrape, crawl, and parse. Built for RAG, agents, and llms.txt drafts.",
    intro:
      "Documentation ingestion is URL discovery plus clean Markdown. Map the docs origin, scrape or crawl the pages you want, and store Markdown your chunker already understands.",
    steps: [
      {
        title: "Map the docs origin",
        body: "POST /v1/map on the docs root (or use the free URL extractor tool) to get candidate paths before you spend crawl credits everywhere.",
      },
      {
        title: "Filter to high-signal pages",
        body: "Keep guides, references, and changelogs. Drop locale duplicates and pure marketing URLs when they do not help the model.",
      },
      {
        title: "Scrape or crawl to Markdown",
        body: "POST /v1/scrape for a curated list, or POST /v1/crawl from a start URL when you want multiple pages in one job. Parse PDFs with POST /v1/parse when needed.",
      },
      {
        title: "Publish an llms.txt index (optional)",
        body: "Draft llms.txt / llms-full.txt so agents can find the canonical docs without scraping the whole domain first. Use the free llms.txt generator or edit by hand.",
      },
    ],
    exampleTitle: "Map then scrape a docs page",
    example: `curl -s -X POST https://webcrawl.app/v1/map \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs"}'

curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/docs/getting-started"}'`,
    faqs: [
      {
        question: "How is this different from the RAG knowledge base guide?",
        answer:
          "Documentation ingestion focuses on docs-site discovery and Markdown export. The RAG guide covers the wider retrieval loop including extract and MCP refresh.",
      },
      {
        question: "Can I try without an API key?",
        answer:
          "Yes for small jobs. Use the free website to Markdown, URL extractor, and llms.txt generator tools (rate limited).",
      },
      {
        question: "Does crawl respect a path prefix?",
        answer:
          "Pass crawl options documented in OpenAPI when you want to limit scope. Start with map when you only need a URL list.",
      },
    ],
  },
];

export function getUseCasePage(slug: string): UseCasePage | undefined {
  return USE_CASE_PAGES.find((u) => u.slug === slug);
}
