import type { Metadata } from "next";
import { FeatureFigure } from "../_landing/Figures";
import { SeoCrumbs, SeoShell } from "../_seo/SeoChrome";
import { TOOLS, TOOLS_HUB } from "../../src/content/tools";
import { breadcrumbJsonLd, webPageJsonLd } from "../../src/seo/jsonld";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "./tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: `${TOOLS_HUB.title} | Webcrawl`,
  description: TOOLS_HUB.description,
  path: "/tools",
});

const FIG = ["scrape", "map", "crawl", "search", "map"] as const;

export default function ToolsHubPage() {
  return (
    <SeoShell
      wide
      jsonLd={[
        webPageJsonLd({
          title: TOOLS_HUB.title,
          description: TOOLS_HUB.description,
          path: "/tools",
        }),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Tools", path: "/tools" },
        ]),
      ]}
    >
      <header className="seo-head">
        <SeoCrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Tools", href: "/tools" },
          ]}
        />
        <h1>{TOOLS_HUB.title}</h1>
        <p>{TOOLS_HUB.intro}</p>
      </header>

      <div className="seo-grid">
        {TOOLS.map((tool, i) => (
          <a key={tool.slug} className="seo-card" href={tool.href}>
            <div className="fig-art">
              <FeatureFigure name={FIG[i % FIG.length]!} />
            </div>
            <h2>{tool.shortTitle}</h2>
            <p>{tool.blurb}</p>
            <span className="seo-meta">{tool.endpoint}</span>
          </a>
        ))}
      </div>

      <section className="seo-section">
        <h2>Why these free tools</h2>
        <p>
          High-intent searches like website to Markdown, llms.txt generator, and{" "}
          <a href="/tools/website-url-extractor">find all URLs on a website</a> should land on a working preview, not a
          brochure. Each tool calls our hosted scrape, map, or parse paths with a server-side house key, then points you
          at signup, MCP, and docs when you outgrow the cap.
        </p>
        <div className="seo-cta">
          <a className="btn btn-violet" href="/signup">
            Start free
          </a>
          <a className="btn btn-ghost" href="/web-scraping-api">
            Web Scraping API for AI
          </a>
          <a className="btn btn-ghost" href="/docs">
            Docs
          </a>
          <a className="btn btn-ghost" href="/integrations">
            Integrations
          </a>
        </div>
      </section>
    </SeoShell>
  );
}
