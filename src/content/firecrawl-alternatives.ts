/**
 * Ranked "best Firecrawl alternatives" summary for /alternatives/firecrawl.
 * Distinct from /blog/open-source-firecrawl-alternative (origin story + race).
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
    "Best default when you want scrape/crawl/map/search plus self-host rights without AGPL on the core engine.",
    "/compare/firecrawl"
  ),
  row(
    2,
    "crawl4ai",
    "Python-first open-source crawling you run yourself",
    "Strong when your team already ships Python crawlers and wants library control more than a hosted credit API."
  ),
  row(
    3,
    "jina-reader",
    "Simple URL-to-Markdown reads",
    "Useful as a thin reader endpoint when you already have URLs and mainly need clean text."
  ),
  row(
    4,
    "spider",
    "Rust-oriented crawl performance",
    "Consider when raw crawl throughput and Spider's stack matter more than an agent MCP-first workflow."
  ),
  row(
    5,
    "apify",
    "Actor marketplace and site-specific scrapers",
    "Pick Apify when a Store Actor already solves your target site and you want platform scheduling around it."
  ),
  row(
    6,
    "scrapingbee",
    "HTML API with proxy convenience",
    "Fits teams that want a hosted fetch API and are less focused on MIT self-host of the full agent toolkit."
  ),
];

export const FIRECRAWL_ALTERNATIVES_INTRO =
  "Looking for the best Firecrawl alternatives in 2026? This page ranks options by license, MCP, self-hosting, and free tier using publicly sourced facts. For how we built Webcrawl and a hosted race against Firecrawl, read the open-source Firecrawl alternative blog post.";

export const FIRECRAWL_ALTERNATIVES_CHECKED = "2026-11-11";
