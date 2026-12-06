// Shared Brainfish footer, copied from ballet-website/src/components/SiteFooter.astro
// (compact variant). Ballet's relative links are made absolute so they resolve from webcrawl.app.

import { USE_CASES, useCaseHref } from "./useCases";

const BALLET = "https://ballet.dev";

// webcrawl's own tools. Root-relative anchors so they also work from /login and the 404 page.
const PRODUCT = [
  ["Search", "/search"],
  ["Scrape", "/scrape"],
  ["Map", "/map"],
  ["Crawl", "/crawl"],
  ["Agents (MCP, CLI, API)", "/agents"],
  ["Free tools", "/tools"],
  ["Integrations", "/integrations"],
  ["Docs", "/docs"],
  ["Glossary", "/glossary"],
  ["Alternatives", "/alternatives"],
  ["Firecrawl alternatives", "/alternatives/firecrawl"],
  ["Webcrawl vs Firecrawl", "/compare/firecrawl"],
  ["Pricing", "/pricing"],
  ["Blog", "/blog"],
] as const;

// Footer shows eight so the two-column list stays as tall as the other columns.
const FOOTER_CASES = USE_CASES.filter((u) => u.id !== "hotel-search" && u.id !== "developer-docs");

const TRUST = [
  ["Security", `${BALLET}/security`],
  ["Trust Center", "https://trust.brainfi.sh"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Support", "/support"],
] as const;

export default function SiteFooter() {
  return (
    <footer className="ft ft-compact">
      <div className="ft-wrap ft-info">
        <div className="ft-meta">
          <img className="ft-logo" src="/brainfish-logo-sm.svg" alt="Brainfish" width={109} height={17} />
          <p className="ft-tag">Built by the team behind Brainfish</p>
          <p className="ft-fine">Sydney | San Francisco | Bengaluru | © 2026 Brainfish Pty Ltd</p>
        </div>
        <div className="ft-navs">
          <div className="ft-cols">
            <nav className="ft-col" aria-label="Product">
              <p className="ft-col-head">Product</p>
              {PRODUCT.map(([t, h]) => (
                <a key={h} href={h}>{t}</a>
              ))}
              <a href="https://github.com/brainfish-ai/webcrawl" target="_blank" rel="noopener noreferrer">
                Open source on GitHub
              </a>
            </nav>
            <nav className="ft-col ft-col-wide" aria-label="Use cases">
              <p className="ft-col-head">Use cases</p>
              {FOOTER_CASES.map((u) => (
                <a key={u.id} href={useCaseHref(u.id)}>{u.title}</a>
              ))}
              <a className="ft-col-all" href="/use-cases">All use cases</a>
            </nav>
            <nav className="ft-col" aria-label="Trust">
              <p className="ft-col-head">Trust</p>
              {TRUST.map(([t, h]) => (
                <a key={h} href={h}>{t}</a>
              ))}
            </nav>
          </div>
          <nav className="ft-nav ft-nav-fine" aria-label="More">
            <a href={`${BALLET}/webinars`}>Webinars</a>
            <a href="https://www.brainfishai.com">brainfishai.com</a>
            <a href="/rss.xml">RSS</a>
            <a href="/llms.txt">llms.txt</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
