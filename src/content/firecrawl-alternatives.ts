/**
 * Ranked "best Firecrawl alternatives" summary for /alternatives/firecrawl.
 * Distinct from /blog/open-source-firecrawl-alternative (origin story + race)
 * and /compare/firecrawl (head-to-head Webcrawl vs Firecrawl).
 */

import { COMPETITORS, type Competitor } from "./competitors";
import { WEBCRAWL } from "./webcrawl-facts";

export type RankedAlternative = {
  rank: number;
  name: string;
  href: string;
  license: string;
  mcp: string;
  selfHost: string;
  freeTier: string;
  bestFor: string;
  /** Why it appears on a Firecrawl alternatives shortlist. */
  note: string;
};

const BY_SLUG = Object.fromEntries(COMPETITORS.map((c) => [c.slug, c])) as Record<string, Competitor>;

function row(
  rank: number,
  slug: string | "webcrawl",
  bestFor: string,
  note: string,
  hrefOverride?: string
): RankedAlternative {
  if (slug === "webcrawl") {
    return {
      rank,
      name: WEBCRAWL.name,
      href: hrefOverride ?? "/",
      license: WEBCRAWL.openSource,
      mcp: "Hosted + local (@webcrawl/mcp)",
      selfHost: WEBCRAWL.selfHostable,
      freeTier: WEBCRAWL.freeCredits,
      bestFor,
      note,
    };
  }
  const c = BY_SLUG[slug];
  return {
    rank,
    name: c.name,
    href: hrefOverride ?? `/alternatives/${c.slug}`,
    license: c.openSource,
    mcp: c.mcpServer,
    selfHost: c.selfHostable,
    freeTier: c.table.freeTier,
    bestFor,
    note,
  };
}

/** Editorial ranking for teams shopping a Firecrawl-shaped stack in 2026. */
export const FIRECRAWL_ALTERNATIVES_RANKED: RankedAlternative[] = [
  row(
    1,
    "webcrawl",
    "MIT engine, hosted credits, and MCP with a Firecrawl-like surface",
    "Best default when you want scrape/crawl/map/search plus self-host rights without AGPL on the core engine. Head-to-head details live on Webcrawl vs Firecrawl.",
    "/"
  ),
  row(
    2,
    "crawl4ai",
    "Python-first open-source crawling you run yourself",
    "Strong when your team already ships Python crawlers and wants library control more than a hosted credit API."
  ),
  row(
    3,
    "scrapling",
    "BSD-3 Python scraping with a local MCP server",
    "Pick Scrapling when you want an in-process Python framework with fetchers, spiders and self-run MCP, not a hosted credit SaaS."
  ),
  row(
    4,
    "jina-reader",
    "Simple URL-to-Markdown reads",
    "Useful as a thin reader endpoint when you already have URLs and mainly need clean text."
  ),
  row(
    5,
    "spider",
    "Rust-oriented crawl performance",
    "Consider when raw crawl throughput and Spider's stack matter more than an agent MCP-first workflow."
  ),
  row(
    6,
    "apify",
    "Actor marketplace and site-specific scrapers",
    "Pick Apify when a Store Actor already solves your target site and you want platform scheduling around it."
  ),
];

/** Answer-first summary for the ranked section (2 to 3 sentences). */
export const FIRECRAWL_ALTERNATIVES_INTRO =
  "A good Firecrawl alternative keeps scrape, crawl, map and search for agents, then differs on license, self-hosting and price. Webcrawl is our MIT pick with hosted credits and MCP; Crawl4AI, Scrapling and Jina Reader are strong open source options if you want to run more yourself. This table uses publicly sourced facts only.";

export const FIRECRAWL_ALTERNATIVES_OPEN_SOURCE =
  "If you need an open source or self-hosted Firecrawl alternative, start with Webcrawl (MIT engine and npm packages), Crawl4AI (Apache-2.0 Python library and Docker), Scrapling (BSD-3-Clause Python library and Docker) or Jina Reader (Apache-2.0 Reader repo). Firecrawl documents self-hosting for core scrape, crawl, map and search under AGPL-3.0, with some Cloud-only surfaces in their open source vs cloud guide.";

export const FIRECRAWL_ALTERNATIVES_PRICING =
  "On pricing and credits: Webcrawl and Firecrawl both publish 1,000 free credits a month with no card. Webcrawl Pro starts at $20 / 10,000 credits on /pricing, with live endpoint costs on GET /health. Firecrawl publishes Hobby $19 / 5,000, Standard $99 / 100,000, Growth $399 / 500,000 and Scale $749 / 1,000,000 on firecrawl.dev/pricing. Crawl4AI and Scrapling are free to self-host (you pay infra); Crawl4AI Cloud also publishes 1,000 free credits a month.";

export const FIRECRAWL_ALTERNATIVES_CHECKED = "2026-12-06";
