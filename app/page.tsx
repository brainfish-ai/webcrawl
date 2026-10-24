import { FeatureFigure } from "./_landing/Figures";
import HeroDemo from "./_landing/HeroDemo";
import { AgentConnect } from "./_landing/Interactive";
import ResultObject from "./_landing/Objects";
import SiteFooter from "./_landing/SiteFooter";
import SiteHeader from "./_landing/SiteHeader";
import { SAMPLES } from "./_landing/samples";
import { getSsrUser } from "./session";
import "./landing.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CAPABILITIES = [
  { name: "Search", fig: "search", desc: "Ranked results from the live web, with clean content from each page." },
  { name: "Scrape", fig: "scrape", desc: "Any URL as clean markdown or JSON. Works on sites that block bots." },
  { name: "Map", fig: "map", desc: "Every URL on a site in one call, even without a sitemap." },
  { name: "Crawl", fig: "crawl", desc: "A whole docs site or catalogue, ready for your agent's context." },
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

const FAQ = [
  ["Who is webcrawl for?", "AI agents and the developers who build them. Give your agent one tool for anything that needs live web data."],
  ["Will it work on sites that block bots?", "Yes. webcrawl gets the page where other tools come back empty."],
  ["How do I add it to ChatGPT, Cursor or Claude?", "Add the URL https://webcrawl.app/mcp as an MCP server and sign in with your email when asked. Cursor also has a one-click button above. The CLI is coming soon; the REST API works today."],
  ["Do you respect robots.txt?", "Yes. We follow robots.txt and only read publicly available pages."],
  ["Can it read PDFs, slides and recordings?", "Yes. Give it a link to a PDF, Word, Excel or PowerPoint file, an image, or audio and video, and you get Markdown back. Scanned pages are read with OCR, and recordings come back as a timestamped transcript. Any page it couldn't read is listed in the response, never guessed."],
  ["What does it cost?", "1,000 free credits a month, no card. One page or search is 1 credit; structured answers like prices and fares are 3. Files are charged by what they need: 1 credit per 10 text pages, per scanned page, or per minute of audio."],
];

export default async function HomePage() {
  const user = await getSsrUser();
  const cta = user ? { href: "/app", label: "Dashboard" } : { href: "/signup", label: "Start for free" };

  return (
    <div className="lp">
      <SiteHeader signedIn={!!user} />

      <main>
        <section className="hero">
          <div className="frame hero-grid">
            <div className="hero-copy">
              <a href="#agents" className="pill">
                <span className="pill-dot" aria-hidden="true" /> Hosted MCP is live. Add it to Cursor, Claude or ChatGPT
              </a>
              <h1>The web, as a tool for your agents.</h1>
              <p className="lead">
                Search, scrape and crawl any site. Your agent gets clean, structured data from one API, even on sites
                that block bots.
              </p>
              <div className="ctas">
                <a href={cta.href} className="btn btn-violet">{cta.label}</a>
                <a href="#agents" className="btn btn-ghost">Connect your agent</a>
              </div>
              <p className="hero-note">1,000 free credits a month. No card.</p>
            </div>
            <div className="hero-art">
              <HeroDemo />
            </div>
          </div>
        </section>

        <section className="section" id="agents">
          <div className="frame split">
            <div>
              <p className="eyebrow">Built for agents</p>
              <h2>Plug in once. Your agent does the rest.</h2>
              <p className="muted-p">
                Add one URL to ChatGPT, Cursor or Claude and sign in once. No key to copy. Prefer the terminal or REST? Same account, same results.
              </p>
            </div>
            <AgentConnect />
          </div>
        </section>

        <section className="section" id="product">
          <div className="frame">
            <p className="eyebrow">Product</p>
            <h2>Four tools. Everything on the web.</h2>
            <div className="figs">
              {CAPABILITIES.map((c, k) => (
                <div key={c.name} id={c.fig} className="fig">
                  <span className="fig-no">FIG 0.{k + 1}</span>
                  <div className="fig-art">
                    <FeatureFigure name={c.fig} />
                  </div>
                  <h3>{c.name}</h3>
                  <p>{c.desc}</p>
                </div>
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
              object below is a real result from webcrawl.
            </p>
            <div className="desk">
              {DESK.map((d) => {
                const s = SAMPLES[d.id];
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
            <h2>Start free.</h2>
            <div className="cells cells-2">
              <div className="cell plan">
                <h3>Free</h3>
                <p className="price">$0 <small>/ month</small></p>
                <ul>
                  <li>1,000 credits a month</li>
                  <li>Search, scrape, map and crawl</li>
                  <li>PDFs, Office files, images and recordings</li>
                  <li>No card needed</li>
                </ul>
                <a href={cta.href} className="btn btn-violet">{cta.label}</a>
              </div>
              <div className="cell plan">
                <h3>Scale</h3>
                <p className="price">Custom</p>
                <ul>
                  <li>Volume pricing</li>
                  <li>Higher rate limits</li>
                  <li>Priority support</li>
                </ul>
                <a href="mailto:hello@ballet.dev?subject=webcrawl" className="btn btn-ghost">Contact us</a>
              </div>
            </div>
            <p className="fine">
              1 credit = 1 page or 1 search. Structured answers (prices, fares, listings) = 3 credits. Files: 1 credit per 10
              text pages, 1 per scanned page, 2 per image, 1 per minute of audio or video.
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

        <section className="section final grid-bg">
          <div className="frame center">
            <h2>Give your agent the web.</h2>
            <a href={cta.href} className="btn btn-violet">{cta.label}</a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
