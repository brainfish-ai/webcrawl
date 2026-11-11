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
];

export function getUseCasePage(slug: string): UseCasePage | undefined {
  return USE_CASE_PAGES.find((u) => u.slug === slug);
}
