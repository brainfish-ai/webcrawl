/**
 * Copy and ordering for the /alternatives hub.
 * FAQ answers only restate facts already published on vendor alternative pages.
 */

import { COMPETITORS, type Competitor } from "./competitors";

export const ALTERNATIVES_HUB_TITLE = "Open-source alt to ScraperAPI, Zyte & more | Webcrawl";

export const ALTERNATIVES_HUB_DESCRIPTION =
  "Free open-source alternative to paid scrapers and search APIs like ScraperAPI, Zyte, Diffbot, Firecrawl and Serper, with side-by-side comparisons.";

export const ALTERNATIVES_HUB_H1 = "Free open-source alternative to paid scraping APIs";

export const ALTERNATIVES_HUB_INTRO =
  "Webcrawl is a free, open-source alternative to paid scraping and search APIs. Compare us side by side with ScraperAPI, Zyte, Diffbot, Firecrawl, Serper and others. Every competitor fact links to that vendor's public docs or pricing. We do not invent benchmarks or unpublished prices.";

/** GSC competitor brand queries first, then Firecrawl, then the rest in catalog order. */
export const ALTERNATIVES_HUB_PRIORITY_SLUGS = [
  "scraperapi",
  "zyte",
  "diffbot",
  "crawl4ai",
  "serper",
  "firecrawl",
  "tavily",
  "serpapi",
  "exa",
  "jina-reader",
] as const;

export type AlternativesHubFaq = {
  question: string;
  answer: string;
  links: readonly { href: string; label: string }[];
};

export const ALTERNATIVES_HUB_FAQS: AlternativesHubFaq[] = [
  {
    question: "What is a free alternative to ScraperAPI?",
    answer:
      "Webcrawl is an open-source ScraperAPI alternative for teams that want scrape to markdown, crawl, search, extract and MIT self-hosting. The hosted API includes 1,000 free credits a month. ScraperAPI remains a better fit for proxy-centric HTML scraping with their concurrency and domain pricing model.",
    links: [{ href: "/alternatives/scraperapi", label: "ScraperAPI alternatives" }],
  },
  {
    question: "Is Webcrawl a free Zyte alternative?",
    answer:
      "Yes for agent-oriented scrape and crawl APIs. Zyte offers a $5 free trial credit on Zyte API. Webcrawl offers 1,000 free credits every month on the hosted product. Zyte is often better when you need their website-tier unblocking pricing model.",
    links: [{ href: "/alternatives/zyte", label: "Zyte alternative" }],
  },
  {
    question: "What is an open-source Diffbot alternative?",
    answer:
      "Webcrawl is MIT-licensed for search, scrape, crawl, map and extract when you want simple credits and self-hosting. Diffbot is a proprietary platform and remains preferable for Knowledge Graph and its automatic extract product line.",
    links: [{ href: "/alternatives/diffbot", label: "Diffbot alternative" }],
  },
  {
    question: "Is Webcrawl a Crawl4AI or Serper alternative?",
    answer:
      "Yes for Crawl4AI: both are open-source crawlers aimed at LLM and agent use; language ecosystem and license (MIT vs Apache-2.0) are the main forks. Partially for Serper: Webcrawl includes web search, but Serper is specialized for Google SERP JSON shapes.",
    links: [
      { href: "/alternatives/crawl4ai", label: "Crawl4AI alternative" },
      { href: "/alternatives/serper", label: "Serper alternative" },
    ],
  },
  {
    question: "What are good Exa alternatives or a Jina Reader alternative?",
    answer:
      "For Exa alternatives, Webcrawl covers search, scrape to markdown, crawl and MCP under MIT with 1,000 free credits a month. For a Jina Reader alternative, use Webcrawl scrape to turn URLs into markdown for agents, plus crawl, search and MCP on the same stack.",
    links: [
      { href: "/alternatives/exa", label: "Exa alternatives" },
      { href: "/alternatives/jina-reader", label: "Jina Reader alternative" },
    ],
  },
];

const HUB_PRIORITY = new Set<string>(ALTERNATIVES_HUB_PRIORITY_SLUGS);

export function alternativesHubCompetitors(): Competitor[] {
  const bySlug = new Map(COMPETITORS.map((c) => [c.slug, c]));
  const priority: Competitor[] = [];
  for (const slug of ALTERNATIVES_HUB_PRIORITY_SLUGS) {
    const c = bySlug.get(slug);
    if (c) priority.push(c);
  }
  const rest = COMPETITORS.filter((c) => !HUB_PRIORITY.has(c.slug));
  return [...priority, ...rest];
}

export function alternativesHubListItems(): { name: string; path: string }[] {
  const items: { name: string; path: string }[] = [];
  for (const c of alternativesHubCompetitors()) {
    items.push({ name: `${c.name} alternative`, path: `/alternatives/${c.slug}` });
    items.push({ name: `Webcrawl vs ${c.name}`, path: `/compare/${c.slug}` });
  }
  return items;
}

export function alternativesHubFaqPairs(): readonly [string, string][] {
  return ALTERNATIVES_HUB_FAQS.map((f) => {
    const see = f.links.map((l) => `${l.label}: https://webcrawl.app${l.href}`).join("; ");
    return [f.question, `${f.answer} See ${see}.`] as const;
  });
}
