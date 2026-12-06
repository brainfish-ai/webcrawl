import type { Metadata } from "next";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import JsonLd from "../_landing/JsonLd";
import { AlternativesHubHero } from "../_compare/CompareHero";
import {
  ALTERNATIVES_HUB_DESCRIPTION,
  ALTERNATIVES_HUB_FAQS,
  ALTERNATIVES_HUB_H1,
  ALTERNATIVES_HUB_INTRO,
  ALTERNATIVES_HUB_PRIORITY_SLUGS,
  ALTERNATIVES_HUB_TITLE,
  alternativesHubCompetitors,
  alternativesHubFaqPairs,
  alternativesHubListItems,
} from "../../src/content/alternatives-hub";
import { breadcrumbJsonLd, faqPageJsonLd, itemListJsonLd, webPageJsonLd } from "../../src/seo/jsonld";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "../compare/compare.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: ALTERNATIVES_HUB_TITLE,
  description: ALTERNATIVES_HUB_DESCRIPTION,
  path: "/alternatives",
  markdownAlternate: true,
});

export default function AlternativesIndexPage() {
  const competitors = alternativesHubCompetitors();
  const prioritySlugs = new Set<string>(ALTERNATIVES_HUB_PRIORITY_SLUGS);
  const priority = competitors.filter((c) => prioritySlugs.has(c.slug));

  return (
    <div className="lp">
      <JsonLd
        data={[
          webPageJsonLd({
            title: ALTERNATIVES_HUB_TITLE,
            description: ALTERNATIVES_HUB_DESCRIPTION,
            path: "/alternatives",
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Alternatives", path: "/alternatives" },
          ]),
          itemListJsonLd({
            name: "Webcrawl alternatives and comparisons",
            description: ALTERNATIVES_HUB_DESCRIPTION,
            path: "/alternatives",
            items: alternativesHubListItems(),
          }),
          faqPageJsonLd(alternativesHubFaqPairs()),
        ]}
      />
      <SiteHeader />
      <main className="cmp">
        <header className="cmp-head cmp-head-split">
          <div className="cmp-head-copy">
            <p className="eyebrow">Alternatives</p>
            <h1>{ALTERNATIVES_HUB_H1}</h1>
            <p>{ALTERNATIVES_HUB_INTRO}</p>
          </div>
          <AlternativesHubHero />
        </header>

        <section className="cmp-section" aria-labelledby="hub-start">
          <h2 id="hub-start">Start with these comparisons</h2>
          <ul className="cmp-related">
            {priority.map((c) => (
              <li key={c.slug}>
                <a href={`/alternatives/${c.slug}`}>
                  {c.slug === "firecrawl" ? "Firecrawl alternatives" : `${c.name} alternative`}
                </a>
                {" · "}
                <a href={`/compare/${c.slug}`}>Webcrawl vs {c.name}</a>
              </li>
            ))}
          </ul>
        </section>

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
              {competitors.map((c) => (
                <tr key={c.slug}>
                  <th scope="row">{c.name}</th>
                  <td>{c.category}</td>
                  <td>
                    <a href={`/alternatives/${c.slug}`}>
                      {c.slug === "firecrawl" ? "Firecrawl alternatives" : `${c.name} alternative`}
                    </a>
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
              <a href="https://github.com/brainfish-ai/webcrawl">MIT engine repo</a>.
            </li>
          </ul>
        </section>

        <section className="cmp-section" id="faq">
          <h2>FAQ</h2>
          <dl className="cmp-faq">
            {ALTERNATIVES_HUB_FAQS.map((f) => (
              <div key={f.question} className="cmp-faq-item">
                <dt>{f.question}</dt>
                <dd>
                  {f.answer} See{" "}
                  {f.links.map((l, i) => (
                    <span key={l.href}>
                      {i > 0 ? " · " : null}
                      <a href={l.href}>{l.label}</a>
                    </span>
                  ))}
                  .
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <p className="cmp-more">
          <a href="/web-scraping-api" className="btn btn-ghost">
            Web Scraping API
          </a>
          <a href="/blog/best-open-source-web-scraping-tools" className="btn btn-ghost">
            Open source scraping tools
          </a>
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
