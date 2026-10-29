// Use cases shown on /use-cases and linked from the footer. Each one is a preset
// for the live /v1/demo endpoint, so the page runs the real API, not a mock.

export type UseCaseMode = "search" | "scrape" | "map";

export interface UseCase {
  id: string;
  title: string;
  /** One line on what the agent gets back. */
  blurb: string;
  tool: "Search" | "Scrape" | "Map";
  mode: UseCaseMode;
  /** /v1/demo search category; also picks the result object (receipt, boarding pass, ...). */
  category?: string;
  query?: string;
  url?: string;
}

export const USE_CASES: UseCase[] = [
  {
    id: "price-comparison",
    title: "Price comparison",
    blurb: "Live prices across stores, cheapest first.",
    tool: "Search",
    mode: "search",
    category: "shopping",
    query: "Sony WH-1000XM5",
  },
  {
    id: "flight-search",
    title: "Flight search",
    blurb: "Fares, airlines and routes for a trip.",
    tool: "Search",
    mode: "search",
    category: "flights",
    query: "Sydney to Singapore",
  },
  {
    id: "hotel-search",
    title: "Hotel search",
    blurb: "Nightly rates and ratings for an area.",
    tool: "Search",
    mode: "search",
    category: "hotels",
    query: "hotels in Shibuya Tokyo",
  },
  {
    id: "property-listings",
    title: "Property listings",
    blurb: "Homes for sale or rent, with prices.",
    tool: "Search",
    mode: "search",
    category: "real-estate",
    query: "2 bedroom apartment Surry Hills",
  },
  {
    id: "local-business",
    title: "Local business lookup",
    blurb: "Addresses, hours and contacts.",
    tool: "Search",
    mode: "search",
    category: "business",
    query: "coffee roasters Melbourne",
  },
  {
    id: "cve-lookup",
    title: "CVE lookup",
    blurb: "CVSS, affected and fixed versions, KEV status.",
    tool: "Search",
    mode: "search",
    category: "security",
    query: "openssl vulnerabilities",
  },
  {
    id: "news-monitoring",
    title: "News monitoring",
    blurb: "Today's stories on a topic, deduplicated.",
    tool: "Search",
    mode: "search",
    category: "news",
    query: "AI agents",
  },
  {
    id: "research",
    title: "Research and citations",
    blurb: "Papers and sources your agent can cite.",
    tool: "Search",
    mode: "search",
    category: "academic",
    query: "retrieval augmented generation evaluation",
  },
  {
    id: "developer-docs",
    title: "Developer docs lookup",
    blurb: "Docs, repos and changelogs for a library.",
    tool: "Search",
    mode: "search",
    category: "tech",
    query: "Next.js 15 caching changes",
  },
  {
    id: "docs-for-rag",
    title: "Docs for RAG",
    blurb: "Any page as clean markdown for your agent's context.",
    tool: "Scrape",
    mode: "scrape",
    url: "https://nextjs.org/docs",
  },
  {
    id: "site-map",
    title: "Site maps and audits",
    blurb: "Every page on a site in one call.",
    tool: "Map",
    mode: "map",
    url: "https://ballet.dev",
  },
];

export const useCaseHref = (id: string) => `/use-cases?case=${id}`;
