import type { Metadata } from "next";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../compare.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Webcrawl vs Firecrawl | Webcrawl",
  description:
    "Factual comparison of Webcrawl and Firecrawl: open-source license, self-hosting, MCP server, pricing model and API endpoints, with sources.",
  path: "/compare/firecrawl",
});

const ROWS = [
  {
    topic: "Open source license",
    webcrawl: "MIT (engine, CLI and MCP in webcrawl-anything)",
    firecrawl: "Core server AGPL-3.0; SDKs and some UI components MIT; MCP server package MIT",
  },
  {
    topic: "Self-hostable",
    webcrawl: "Yes, from the MIT engine repo and npm packages",
    firecrawl: "Yes; self-host guide covers core scrape, crawl, map and search. Cloud-only surfaces include Agent, Browser/Interact, managed dashboards and enterprise controls",
  },
  {
    topic: "MCP server",
    webcrawl: "Hosted at https://webcrawl.app/mcp; local via npx @webcrawl/mcp",
    firecrawl: "Hosted at https://mcp.firecrawl.dev/v2/mcp; local via npx firecrawl-mcp",
  },
  {
    topic: "Hosted free credits",
    webcrawl: "1,000 credits a month, no card",
    firecrawl: "1,000 credits a month, no card",
  },
  {
    topic: "Paid plans (monthly)",
    webcrawl: "Pro from $20 / 10,000 credits; larger tiers up to $500 / 350,000 credits (up to 40% bonus credits)",
    firecrawl: "Hobby $19 / 5,000; Standard $99 / 100,000; Growth $399 / 500,000; Scale $749 / 1,000,000",
  },
  {
    topic: "Base credit rate examples",
    webcrawl: "Scrape/map/crawl page or search: 1 credit; extract: 3 credits; structured surcharge +2",
    firecrawl: "Scrape/crawl: 1 credit per page; map: 1 per call; search: 2 credits per 10 results; JSON format +4",
  },
  {
    topic: "Core endpoints",
    webcrawl: "search, scrape, crawl, map, extract, parse, interact, rerank, monitors",
    firecrawl: "search, scrape, crawl, map, extract/agent, parse, interact, monitor",
  },
] as const;

const SOURCES = [
  ["Webcrawl pricing", "https://webcrawl.app/pricing"],
  ["Webcrawl health creditSchedule", "https://webcrawl.app/health"],
  ["Webcrawl open-source engine", "https://github.com/brainfish-ai/webcrawl-anything"],
  ["Firecrawl pricing", "https://www.firecrawl.dev/pricing"],
  ["Firecrawl open source vs cloud", "https://docs.firecrawl.dev/contributing/open-source-or-cloud"],
  ["Firecrawl GitHub license notes", "https://github.com/firecrawl/firecrawl"],
  ["Firecrawl MCP server", "https://github.com/firecrawl/firecrawl-mcp-server"],
  ["Firecrawl docs introduction / MCP", "https://docs.firecrawl.dev/"],
] as const;

export default function CompareFirecrawlPage() {
  return (
    <div className="lp">
      <SiteHeader />
      <main className="cmp">
        <header className="cmp-head">
          <p className="eyebrow">Compare</p>
          <h1>Webcrawl vs Firecrawl</h1>
          <p>
            A citeable, factual side-by-side. Webcrawl is Brainfish&apos;s open-source, MIT-licensed Firecrawl
            alternative for AI agents. Firecrawl facts below are taken from Firecrawl&apos;s public docs, pricing page
            and GitHub READMEs. If a claim is not clearly published there, we omit it.
          </p>
        </header>

        <div className="cmp-table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col">Webcrawl</th>
                <th scope="col">Firecrawl</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.topic}>
                  <th scope="row">{row.topic}</th>
                  <td>{row.webcrawl}</td>
                  <td>{row.firecrawl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="cmp-section">
          <h2>Notes</h2>
          <ul>
            <li>
              Both products expose search, scrape, crawl and map style APIs and ship MCP integrations for agent
              clients.
            </li>
            <li>
              Webcrawl&apos;s hosted free tier and Pro pricing are documented on{" "}
              <a href="/pricing">webcrawl.app/pricing</a>. Endpoint credit costs are published on{" "}
              <a href="/health">/health</a>.
            </li>
            <li>
              Firecrawl publishes plan prices and per-endpoint credit costs on{" "}
              <a href="https://www.firecrawl.dev/pricing">firecrawl.dev/pricing</a>.
            </li>
            <li>
              For a timed scrape race on 20 public pages against this hosted deploy, see{" "}
              <a href="/blog/open-source-firecrawl-alternative">our open-source Firecrawl alternative post</a>.
            </li>
          </ul>
        </section>

        <section className="cmp-section">
          <h2>Sources</h2>
          <ol className="cmp-sources">
            {SOURCES.map(([label, href]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </section>

        <p className="cmp-more">
          <a href="/docs" className="btn btn-ghost">Read the docs</a>
          <a href="/signup" className="btn btn-violet">Start for free</a>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
