import type { Competitor } from "../../src/content/competitors";

export type Mark = "yes" | "no" | "partial";

export type GridRow = {
  topic: string;
  webcrawlMark: Mark;
  webcrawlLabel: string;
  competitorMark: Mark;
  competitorLabel: string;
  webcrawlDetail: string;
  competitorDetail: string;
};

function openSourceMark(text: string): Mark {
  const t = text.toLowerCase();
  if (t.startsWith("no") || t.includes("proprietary platform") || t.includes("proprietary api") || t.includes("treated as proprietary")) {
    return "no";
  }
  if (
    t.includes("agpl") ||
    t.includes("partial") ||
    t.includes("stagehand") ||
    t.includes("many actors") ||
    t.includes("mcp server mit") ||
    t.includes("cc-by-nc") ||
    t.includes("scrapy")
  ) {
    return "partial";
  }
  if (t.includes("mit") || t.includes("apache") || t.includes("bsd") || t.startsWith("yes")) return "yes";
  return "partial";
}

function selfHostMark(text: string): Mark {
  const t = text.toLowerCase();
  if (t.startsWith("no") || t.includes("cloud-first") || t.includes("not a drop-in") || t.includes("not presented as a full self-host")) {
    return "no";
  }
  if (
    t.includes("yes for core") ||
    t.includes("actors can run") ||
    t.includes("code available") ||
    t.includes("scrapy yes") ||
    (t.includes("yes") && (t.includes(";") || t.includes("some") || t.includes("hosted")))
  ) {
    return "partial";
  }
  if (t.startsWith("yes")) return "yes";
  return "partial";
}

function mcpMark(text: string): Mark {
  const t = text.toLowerCase();
  if (t.includes("no first-party") || t.startsWith("no ")) return "no";
  if (t.startsWith("yes") || t.includes("mcp.") || t.includes("npx ") || t.includes("hosted at")) return "yes";
  if (t.includes("confirm") || t.includes("strong agent framework")) return "partial";
  if (t.startsWith("no")) return "no";
  return "partial";
}

function freeTierMark(text: string): Mark {
  const t = text.toLowerCase();
  if (t.includes("no ") && t.includes("free")) return "no";
  if (/\d/.test(t) || t.includes("free") || t.includes("$")) return "yes";
  return "partial";
}

function shortOpenSource(text: string): string {
  if (/MIT/i.test(text) && !/AGPL/i.test(text)) return "MIT";
  if (/Apache/i.test(text)) return "Apache-2.0";
  if (/BSD/i.test(text)) return "BSD-3-Clause";
  if (/AGPL/i.test(text)) return "AGPL core";
  if (/^No/i.test(text)) return "Proprietary";
  if (/Stagehand/i.test(text)) return "Partial";
  return text.length > 28 ? `${text.slice(0, 26)}…` : text;
}

function shortSelfHost(text: string): string {
  if (/^Yes(?!,|\sfor)/i.test(text) && !/;/.test(text.split(",")[0] ?? "")) {
    if (text.toLowerCase().startsWith("yes") && !text.toLowerCase().includes("for core") && !text.toLowerCase().includes("actors")) {
      return text.length < 40 ? "Yes" : "Yes (with notes)";
    }
  }
  if (/^Yes for core/i.test(text)) return "Core only";
  if (/^No/i.test(text)) return "Hosted only";
  if (/Actors can run/i.test(text)) return "Actors only";
  if (/Code available/i.test(text)) return "Code available";
  if (/Scrapy yes/i.test(text)) return "Scrapy yes";
  return text.length > 28 ? `${text.slice(0, 26)}…` : text;
}

function shortMcp(text: string): string {
  if (/No first-party/i.test(text) || /^No\b/i.test(text)) return "Not published";
  if (/Confirm/i.test(text)) return "Confirm in docs";
  if (/^Yes/i.test(text) || /mcp\.|hosted at|npx /i.test(text)) return "Yes";
  return text.length > 28 ? `${text.slice(0, 26)}…` : text;
}

function shortFree(text: string): string {
  return text.length > 36 ? `${text.slice(0, 34)}…` : text;
}

function shortPaid(text: string): string {
  return text.length > 40 ? `${text.slice(0, 38)}…` : text;
}

function shortCaps(text: string): string {
  return text.length > 42 ? `${text.slice(0, 40)}…` : text;
}

/** Summary grid used by the visual comparison table. Details stay indexable in cells. */
export function comparisonGrid(competitor: Competitor): GridRow[] {
  return [
    {
      topic: "Open source",
      webcrawlMark: "yes",
      webcrawlLabel: "MIT",
      competitorMark: openSourceMark(competitor.table.openSource),
      competitorLabel: shortOpenSource(competitor.table.openSource),
      webcrawlDetail: "MIT (engine, CLI and MCP in the webcrawl repo)",
      competitorDetail: competitor.table.openSource,
    },
    {
      topic: "Self-hostable",
      webcrawlMark: "yes",
      webcrawlLabel: "Yes",
      competitorMark: selfHostMark(competitor.table.selfHostable),
      competitorLabel: shortSelfHost(competitor.table.selfHostable),
      webcrawlDetail: "Yes, from the MIT engine repo and npm packages",
      competitorDetail: competitor.table.selfHostable,
    },
    {
      topic: "MCP server",
      webcrawlMark: "yes",
      webcrawlLabel: "Hosted + local",
      competitorMark: mcpMark(competitor.table.mcp),
      competitorLabel: shortMcp(competitor.table.mcp),
      webcrawlDetail: "Hosted at https://webcrawl.app/mcp; local via npx @webcrawl/mcp",
      competitorDetail: competitor.table.mcp,
    },
    {
      topic: "Free usage",
      webcrawlMark: "yes",
      webcrawlLabel: "1,000 credits / mo",
      competitorMark: freeTierMark(competitor.table.freeTier),
      competitorLabel: shortFree(competitor.table.freeTier),
      webcrawlDetail: "1,000 credits a month, no card",
      competitorDetail: competitor.table.freeTier,
    },
    {
      topic: "Pricing model",
      webcrawlMark: "yes",
      webcrawlLabel: "Credit plans",
      competitorMark: "yes",
      competitorLabel: shortPaid(competitor.table.paidPlans),
      webcrawlDetail: "Pro from $20 / 10,000 credits; larger tiers with bonus credits",
      competitorDetail: competitor.table.paidPlans,
    },
    {
      topic: "Endpoints",
      webcrawlMark: "yes",
      webcrawlLabel: "search … rerank",
      competitorMark: "yes",
      competitorLabel: shortCaps(competitor.table.coreCapabilities),
      webcrawlDetail: "search, scrape, crawl, map, extract, parse, interact, monitors, rerank",
      competitorDetail: competitor.table.coreCapabilities,
    },
  ];
}
