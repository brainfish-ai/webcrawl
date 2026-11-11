import type { Metadata } from "next";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import JsonLd from "../_landing/JsonLd";
import { AlternativesHubHero } from "../_compare/CompareHero";
import { COMPETITORS } from "../../src/content/competitors";
import { breadcrumbJsonLd, webPageJsonLd } from "../../src/seo/jsonld";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "../compare/compare.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Webcrawl alternatives and comparisons | Webcrawl",
  description:
    "Citeable alternatives and Webcrawl vs competitor pages for Firecrawl, Apify, ScrapingBee, Tavily, Exa, Crawl4AI and more. Facts sourced from each vendor's public site.",
  path: "/alternatives",
});

export default function AlternativesIndexPage() {
  const title = "Webcrawl alternatives and comparisons | Webcrawl";
  const description =
    "Citeable alternatives and Webcrawl vs competitor pages with sourced pricing, license and MCP facts.";

  return (
    <div className="lp">
      <JsonLd
        data={[
          webPageJsonLd({ title, description, path: "/alternatives" }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Alternatives", path: "/alternatives" },
          ]),
        ]}
      />
      <SiteHeader />
      <main className="cmp">
        <header className="cmp-head cmp-head-split">
          <div className="cmp-head-copy">
            <p className="eyebrow">Alternatives</p>
            <h1>Open-source alternatives and comparisons</h1>
            <p>
              High-quality, citeable pages for teams evaluating Webcrawl against other web data, scraping and agent
              search products. Every competitor fact links to that vendor&apos;s public docs or pricing. We do not invent
              benchmarks or unpublished prices.
            </p>
          </div>
          <AlternativesHubHero />
        </header>

        <div className="cmp-table-wrap cmp-hub-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Category</th>
                <th scope="col">Pages</th>
              </tr>
            </thead>
            <tbody>
              {COMPETITORS.map((c) => (
                <tr key={c.slug}>
                  <th scope="row">{c.name}</th>
                  <td>{c.category}</td>
                  <td>
                    <a href={`/alternatives/${c.slug}`}>{c.name} alternative</a>
                    {" · "}
                    <a href={`/compare/${c.slug}`}>Webcrawl vs {c.name}</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="cmp-section">
          <h2>How we write these pages</h2>
          <ul>
            <li>Pricing numbers come from the vendor&apos;s public pricing page, with a checked date.</li>
            <li>License and self-host claims come from GitHub LICENSE files or official docs.</li>
            <li>Each page includes an honest &quot;when to choose them instead&quot; section.</li>
            <li>
              Webcrawl claims come from this product&apos;s <a href="/docs">docs</a>, <a href="/pricing">pricing</a>,{" "}
              <a href="/health">/health creditSchedule</a> and{" "}
              <a href="https://github.com/brainfish-ai/webcrawl-anything">MIT engine repo</a>.
            </li>
          </ul>
        </section>

        <p className="cmp-more">
          <a href="/docs" className="btn btn-ghost">
            Docs
          </a>
          <a href="/pricing" className="btn btn-ghost">
            Pricing
          </a>
          <a href="/signup" className="btn btn-violet">
            Start for free
          </a>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
