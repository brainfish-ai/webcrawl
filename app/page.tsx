import type { Metadata } from "next";
import { AuthCta } from "./_landing/authClient";
import FinalCta from "./_landing/FinalCta";
import { FeatureFigure } from "./_landing/Figures";
import HeroDemo from "./_landing/HeroDemo";
import JsonLd from "./_landing/JsonLd";
import ResultObject from "./_landing/Objects";
import PlanCells from "./_landing/PlanCells";
import SiteFooter from "./_landing/SiteFooter";
import SiteHeader from "./_landing/SiteHeader";
import { SAMPLES } from "./_landing/samples";
import { billingAvailableFor } from "../src/billing/stripe";
import {
  faqPageJsonLd,
  organizationJsonLd,
  softwareApplicationJsonLd,
  websiteJsonLd,
} from "../src/seo/jsonld";
import { HOME_DESCRIPTION, HOME_TITLE, pageMetadata } from "../src/seo/site";
import "./landing.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
  markdownAlternate: true,
});

const CAPABILITIES = [
  { name: "Search", fig: "search", href: "/search", desc: "Ranked results from the live web, with clean content from each page." },
  { name: "Scrape", fig: "scrape", href: "/scrape", desc: "Any URL as clean markdown or JSON for your agent context." },
  { name: "Map", fig: "map", href: "/map", desc: "Every URL on a site in one call, even without a sitemap." },
  { name: "Crawl", fig: "crawl", href: "/crawl", desc: "A whole docs site or catalogue, ready for your agent's context." },
] as const;

const CATEGORIES = [
  ["Shopping", "Prices and stock across stores"],
  ["Flights", "Fares, routes and airlines"],
  ["Hotels", "Nightly rates and ratings"],
  ["Homes", "Listings for sale or rent"],
  ["Local", "Businesses, hours and contacts"],
  ["News", "Today's stories, deduplicated"],
  ["Research", "Papers and citations"],
  ["Tech", "Docs, repos and changelogs"],
];

const DESK = [
  { id: "shopping", label: "Shopping" },
  { id: "flights", label: "Flights" },
  { id: "hotels", label: "Hotels" },
  { id: "real-estate", label: "Homes" },
  { id: "news", label: "News" },
  { id: "business", label: "Local" },
] as const;

/** Trim sample cards for the static desk so the homepage HTML stays smaller. */
function deskCards(id: string) {
  const sample = SAMPLES[id];
  if (!sample) return null;
  return {
    query: sample.query,
    cards: sample.cards.slice(0, 4).map((c) => ({
      kind: c.kind,
      title: c.title,
      subtitle: c.subtitle,
      price: c.price,
      priceValue: c.priceValue,
      meta: c.meta?.slice(0, 3),
      url: c.url,
      source: c.source,
      best: c.best,
      image: c.image,
    })) as typeof sample.cards,
  };
}

const FAQ = [
  ["Who is Webcrawl for?", "AI agents and the developers who build them. Give your agent one tool for anything that needs live web data."],
  [
    "Is Webcrawl open source?",
    "Yes. The engine is MIT licensed at github.com/brainfish-ai/webcrawl-anything. The same code powers the CLI, the MCP server and the hosted API at webcrawl.app.",
  ],
  [
    "How do I add it to ChatGPT, Cursor or Claude?",
    "Add the URL https://webcrawl.app/mcp as an MCP server and sign in with your email when asked. Cursor also has a one-click button above. Or run npx webcrawl setup. The REST API works today.",
  ],
  ["Do you respect robots.txt?", "Yes. We follow robots.txt and only read publicly available pages."],
  [
    "Can it read PDFs, slides and recordings?",
    "Yes. Give it a link to a PDF, Word, Excel or PowerPoint file, an image, or audio and video, and you get Markdown back. Scanned pages are read with OCR, and recordings come back as a timestamped transcript. Any page it couldn't read is listed in the response, never guessed.",
  ],
  [
    "What does it cost?",
    "Free gives you 1,000 credits a month with no card. Pro starts at $20 a month for 10,000 credits, at $2 per 1,000 credits, and bigger plans include up to 40% bonus credits. If you run past your credits, extra ones cost $2 per 1,000 and show up on your next bill, up to a cap you control. One page or search is 1 credit; structured answers like prices and fares are 3. Files are charged by what they need: 1 credit per 10 text pages, per scanned page, or per minute of audio.",
  ],
] as const;

export default function HomePage() {
  const proAvailable = billingAvailableFor(null);

  return (
    <div className="lp">
      <JsonLd
        data={[
          organizationJsonLd(),
          websiteJsonLd(),
          softwareApplicationJsonLd(HOME_DESCRIPTION),
          faqPageJsonLd(FAQ),
        ]}
      />
      <SiteHeader />

      <main>
        <section className="hero">
          <div className="frame hero-grid">
            <div className="hero-copy">
              <a href="/blog/open-source-firecrawl-alternative" className="pill">
                <span className="pill-dot" aria-hidden="true" /> Open-source MIT Firecrawl alternative. Read why we built it
              </a>
              <h1>Webcrawl: the web, as a tool for your agents.</h1>
              <p className="lead">
                Search, scrape, crawl, map and extract through one API or MCP server. Webcrawl is Brainfish&apos;s
                open-source, MIT-licensed Firecrawl alternative for live web access.
              </p>
              <div className="ctas">
                <AuthCta className="btn btn-violet" />
                <a href="/agents" className="btn btn-ghost">Connect your agent</a>
              </div>
              <p className="hero-note">
                1,000 free credits a month. No card.{" "}
                <a href="/compare/firecrawl" className="fine-link">Compare to Firecrawl</a>
                {" · "}
                <a href="/alternatives" className="fine-link">Alternatives</a>
                {" · "}
                <a href="/tools" className="fine-link">Free tools</a>
                {" · "}
                <a href="/docs" className="fine-link">Docs</a>
              </p>
            </div>
            <div className="hero-art">
              <HeroDemo />
            </div>
          </div>
        </section>

        <section className="section" id="product">
          <div className="frame">
            <p className="eyebrow">Product</p>
            <h2>Four tools. Everything on the web.</h2>
            <div className="figs">
              {CAPABILITIES.map((c, k) => (
                <a key={c.name} id={c.fig} className="fig" href={c.href}>
                  <span className="fig-no">FIG 0.{k + 1}</span>
                  <div className="fig-art">
                    <FeatureFigure name={c.fig} />
                  </div>
                  <h3>{c.name}</h3>
                  <p>{c.desc}</p>
                </a>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="categories">
          <div className="frame">
            <p className="eyebrow">Categories</p>
            <h2>Answers, not just links.</h2>
            <p className="muted-p">
              Ask for headphones and get a receipt with the best price. Ask for a flight and get the fare. Every
              object below is a real result from Webcrawl.
            </p>
            <div className="desk">
              {DESK.map((d) => {
                const s = deskCards(d.id);
                if (!s) return null;
                return (
                  <figure key={d.id} className={`desk-item desk-${d.id}`}>
                    <ResultObject category={d.id} query={s.query} cards={s.cards} compact />
                    <figcaption>
                      <b>{d.label}</b> “{s.query}”
                    </figcaption>
                  </figure>
                );
              })}
            </div>
            <p className="desk-more">
              <a href="/use-cases" className="btn btn-ghost">Try every use case live</a>
            </p>
            <ul className="also" aria-label="More categories">
              {CATEGORIES.filter(([n]) => !DESK.some((d) => d.label === n)).map(([n, d]) => (
                <li key={n}>
                  <b>{n}</b> {d}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section" id="pricing">
          <div className="frame">
            <p className="eyebrow">Pricing</p>
            <h2>Start free. Pay as you grow.</h2>
            <PlanCells proAvailable={proAvailable} />
            <p className="fine">
              1 credit = 1 page or 1 search. Structured answers (prices, fares, listings) = 3 credits.{" "}
              <a href="/pricing" className="fine-link">See full pricing</a>
            </p>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="frame split">
            <h2>Questions</h2>
            <div className="faq">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <FinalCta />
      </main>

      <SiteFooter />
    </div>
  );
}
