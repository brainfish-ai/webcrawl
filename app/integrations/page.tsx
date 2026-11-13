import type { Metadata } from "next";
import { SeoCrumbs, SeoShell } from "../_seo/SeoChrome";
import { INTEGRATIONS, INTEGRATIONS_HUB } from "../../src/content/integrations";
import { breadcrumbJsonLd, webPageJsonLd } from "../../src/seo/jsonld";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "../tools/tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: `${INTEGRATIONS_HUB.title} | Webcrawl`,
  description: INTEGRATIONS_HUB.description,
  path: "/integrations",
  markdownAlternate: true,
});

export default function IntegrationsHubPage() {
  return (
    <SeoShell
      wide
      jsonLd={[
        webPageJsonLd({
          title: INTEGRATIONS_HUB.title,
          description: INTEGRATIONS_HUB.description,
          path: "/integrations",
        }),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Integrations", path: "/integrations" },
        ]),
      ]}
    >
      <header className="seo-head">
        <SeoCrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Integrations", href: "/integrations" },
          ]}
        />
        <h1>{INTEGRATIONS_HUB.title}</h1>
        <p>{INTEGRATIONS_HUB.intro}</p>
      </header>

      <div className="seo-grid">
        {INTEGRATIONS.map((item) => (
          <a key={item.slug} className="seo-card" href={item.href}>
            <h2>{item.name}</h2>
            <p>{item.blurb}</p>
            <span className="seo-meta">{item.packages.join(" · ")}</span>
          </a>
        ))}
      </div>

      <section className="seo-section">
        <h2>Packages we actually ship</h2>
        <ul>
          <li>
            <code>webcrawl</code> CLI (includes <code>npx webcrawl setup</code> with per-agent flags)
          </li>
          <li>
            <code>@webcrawl/mcp</code> local MCP server
          </li>
          <li>
            <code>@webcrawl/client</code> TypeScript SDK
          </li>
          <li>Hosted REST + MCP at webcrawl.app</li>
        </ul>
        <p>
          We do not publish official LangChain, LlamaIndex, Mastra, OpenAI Agents SDK, CrewAI, n8n, Make, or Zapier
          packages. Those pages show honest wrappers and HTTP examples instead.
        </p>
      </section>
    </SeoShell>
  );
}
