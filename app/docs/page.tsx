import type { Metadata } from "next";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "./docs.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Docs | Webcrawl",
  description:
    "Quickstart, REST API endpoints, MCP setup for Claude, Cursor and ChatGPT, and self-hosting the MIT-licensed webcrawl engine.",
  path: "/docs",
});

const ENDPOINTS = [
  ["POST /v1/search", "1 credit base; +2 for structured verticals", "Live web search with optional structured categories."],
  ["POST /v1/scrape", "1 credit per page; +2 structured", "Fetch a URL as clean markdown or JSON."],
  ["POST /v1/crawl", "1 credit per page crawled", "Crawl a site from a start URL."],
  ["POST /v1/map", "1 credit", "Discover URLs on a site without reading page bodies."],
  ["POST /v1/extract", "3 credits (1 page + 2 structured)", "Prompt or schema extraction from a page."],
  ["POST /v1/parse", "Usage-based parse credits", "Parse PDFs, Office files, images, audio and video."],
  ["POST /v1/interact", "3 credits first browser minute; +2 per extra minute", "Browser automation via Vercel Sandbox."],
  ["POST /v1/rerank", "1 credit", "Rank documents against a query."],
  ["GET /health", "Free", "Service status, version and creditSchedule."],
] as const;

export default function DocsPage() {
  return (
    <div className="lp">
      <SiteHeader />
      <main className="docs">
        <header className="docs-head">
          <p className="eyebrow">Docs</p>
          <h1>Build with Webcrawl</h1>
          <p>
            Webcrawl is Brainfish&apos;s open-source, MIT-licensed Firecrawl alternative. Use the hosted API at
            webcrawl.app, connect over MCP, or self-host the engine from{" "}
            <a href="https://github.com/brainfish-ai/webcrawl-anything">webcrawl-anything</a>.
          </p>
        </header>

        <nav className="docs-toc" aria-label="On this page">
          <a href="#quickstart">Quickstart</a>
          <a href="#rest">REST API</a>
          <a href="#mcp">MCP setup</a>
          <a href="#self-host">Self-hosting</a>
          <a href="#credits">Credits</a>
        </nav>

        <section className="docs-section" id="quickstart">
          <h2>Quickstart</h2>
          <p>Install the CLI, or call the hosted API with an API key from your dashboard.</p>
          <pre><code>{`# CLI
npx webcrawl
npx webcrawl setup
npx webcrawl login

# TypeScript client
npm install @webcrawl/client

# Local MCP server package
npx -y @webcrawl/mcp`}</code></pre>
          <p>
            Hosted base URL: <code>https://webcrawl.app</code>. Authenticate with{" "}
            <code>Authorization: Bearer YOUR_API_KEY</code> or <code>X-API-Key</code>. OpenAPI:{" "}
            <a href="/openapi.yml">/openapi.yml</a>.
          </p>
          <pre><code>{`curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com"}'`}</code></pre>
        </section>

        <section className="docs-section" id="rest">
          <h2>REST endpoints</h2>
          <p>
            Primary paths live under <code>/v1/*</code>. Matching <code>/v2/*</code> aliases exist for scrape, crawl,
            map, extract, search, rerank, parse and interact. Live credit costs are also listed on{" "}
            <a href="/health">GET /health</a> as <code>creditSchedule</code>.
          </p>
          <div className="docs-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Endpoint</th>
                  <th>Credits</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                {ENDPOINTS.map(([path, credits, purpose]) => (
                  <tr key={path}>
                    <td><code>{path}</code></td>
                    <td>{credits}</td>
                    <td>{purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="docs-section" id="mcp">
          <h2>MCP setup</h2>
          <p>
            Hosted MCP URL: <code>https://webcrawl.app/mcp</code>. Sign in with email when your client asks. See also{" "}
            <a href="/agents">/agents</a>.
          </p>
          <h3>Hosted (Cursor, Claude, ChatGPT and other MCP clients)</h3>
          <pre><code>{`{
  "mcpServers": {
    "webcrawl": { "url": "https://webcrawl.app/mcp" }
  }
}`}</code></pre>
          <h3>Claude CLI</h3>
          <pre><code>{`claude mcp add --transport http webcrawl https://webcrawl.app/mcp`}</code></pre>
          <h3>Local MCP with an API key</h3>
          <pre><code>{`{
  "mcpServers": {
    "webcrawl": {
      "command": "npx",
      "args": ["-y", "@webcrawl/mcp"],
      "env": { "WEBCRAWL_API_KEY": "YOUR_API_KEY" }
    }
  }
}`}</code></pre>
          <p>
            ChatGPT: add the hosted MCP URL under Connectors in developer mode and complete OAuth. Cursor also supports
            a one-click MCP install deeplink from the agents page.
          </p>
        </section>

        <section className="docs-section" id="self-host">
          <h2>Self-hosting</h2>
          <p>
            The open-source engine, CLI and MCP server live in{" "}
            <a href="https://github.com/brainfish-ai/webcrawl-anything">brainfish-ai/webcrawl-anything</a> (MIT). Install
            from npm with <code>webcrawl</code>, <code>@webcrawl/mcp</code> and <code>@webcrawl/client</code>. Follow the
            repo README and contributing guide to run locally or deploy your own instance.
          </p>
          <pre><code>{`git clone https://github.com/brainfish-ai/webcrawl-anything
cd webcrawl-anything
# follow the repo README for install and run steps`}</code></pre>
        </section>

        <section className="docs-section" id="credits">
          <h2>Credits and pricing</h2>
          <ul>
            <li>Free: 1,000 credits a month, no card.</li>
            <li>Pro: starts at $20 a month for 10,000 credits, at $2 per 1,000 credits.</li>
            <li>Bigger Pro plans include up to 40% bonus credits.</li>
            <li>Overage on Pro: $2 per 1,000 credits, with a cap you control.</li>
          </ul>
          <p>
            Full plan table: <a href="/pricing">/pricing</a>. Free tools:{" "}
            <a href="/tools">/tools</a>. Integrations: <a href="/integrations">/integrations</a>. Glossary:{" "}
            <a href="/glossary">/glossary</a>. Alternatives hub: <a href="/alternatives">/alternatives</a>.
            Side-by-side with Firecrawl: <a href="/compare/firecrawl">/compare/firecrawl</a>. Agent-readable
            summary: <a href="/llms.txt">/llms.txt</a>.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
