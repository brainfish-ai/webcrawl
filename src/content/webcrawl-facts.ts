/**
 * Hosted Webcrawl product facts used by alternatives/compare pages.
 * Values are derived from this repo's billing plans, creditSchedule, docs and SEO constants.
 */

import {
  FREE_MONTHLY_CREDITS,
  PRO_TIERS,
  OVERAGE_CENTS_PER_CREDIT,
} from "../billing/plans";
import {
  GITHUB_ENGINE,
  MCP_URL,
  NPM_WEBCRAWL,
  SITE_URL,
} from "../seo/site";

const overagePer1k = Number(OVERAGE_CENTS_PER_CREDIT) * 10; // 0.2 cents * 10 = $2 / 1k

export const WEBCRAWL = {
  name: "Webcrawl",
  website: SITE_URL,
  whatItIs:
    "Open-source, MIT-licensed web access API for AI agents: search, scrape, crawl, map, extract, parse, interact, monitors and rerank, with a hosted API and MCP server.",
  openSource: "Yes (MIT)",
  openSourceDetail:
    "The engine, CLI and MCP package ship from the webcrawl-anything repo under the MIT license.",
  selfHostable: "Yes",
  selfHostableDetail:
    "Self-host from https://github.com/brainfish-ai/webcrawl-anything and the npm packages webcrawl, @webcrawl/mcp and @webcrawl/client.",
  mcp: `Hosted at ${MCP_URL}; local via npx @webcrawl/mcp`,
  freeCredits: `${FREE_MONTHLY_CREDITS.toLocaleString("en-US")} credits a month, no card`,
  paidPlans: `Pro from $${PRO_TIERS[0].priceCents / 100} / ${PRO_TIERS[0].includedCredits.toLocaleString("en-US")} credits; larger tiers up to $${PRO_TIERS[PRO_TIERS.length - 1].priceCents / 100} / ${PRO_TIERS[PRO_TIERS.length - 1].includedCredits.toLocaleString("en-US")} credits (up to 40% bonus credits)`,
  creditExamples:
    "Scrape/map/crawl page or search: 1 credit; extract: 3 credits; structured surcharge +2; interact: 3 for the first browser minute then +2 per extra minute",
  endpoints:
    "search, scrape, crawl, map, extract, parse, interact, monitors, rerank",
  npmPackages: "webcrawl, @webcrawl/mcp, @webcrawl/client",
  github: GITHUB_ENGINE,
  npm: NPM_WEBCRAWL,
  pricingPath: "/pricing",
  healthPath: "/health",
  docsPath: "/docs",
  overage: `$${overagePer1k} per 1,000 credits on Pro`,
  pricingChecked: "2026-11-13",
} as const;

export const WEBCRAWL_SWITCH_CURL = `curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'`;

export const WEBCRAWL_SWITCH_SEARCH_CURL = `curl -s -X POST https://webcrawl.app/v1/search \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"query":"open source web crawl API"}'`;

export const WEBCRAWL_MCP_HOSTED = `{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}`;

export const WEBCRAWL_MCP_LOCAL = `{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": { "WEBCRAWL_API_KEY": "YOUR_API_KEY" }
    }
  }
}`;

export const WEBCRAWL_SOURCES = [
  { label: "Webcrawl pricing", url: "https://webcrawl.app/pricing" },
  { label: "Webcrawl health creditSchedule", url: "https://webcrawl.app/health" },
  { label: "Webcrawl docs", url: "https://webcrawl.app/docs" },
  { label: "Webcrawl open-source engine", url: GITHUB_ENGINE },
  { label: "npm webcrawl", url: NPM_WEBCRAWL },
] as const;
