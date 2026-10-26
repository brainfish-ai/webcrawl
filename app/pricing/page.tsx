import type { Metadata } from "next";
import { DEFAULT_OVERAGE_CAP_MULTIPLIER, FREE_MONTHLY_CREDITS } from "../../src/billing/plans";
import { billingAvailableFor } from "../../src/billing/stripe";
import { FeatureFigure } from "../_landing/Figures";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { getSsrUser } from "../session";
import PricingExplorer from "./PricingExplorer";
import "../landing.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing — webcrawl",
  description: `Start free with ${FREE_MONTHLY_CREDITS.toLocaleString("en")} credits a month. Pro is $2 per 1,000 credits, with up to 40% bonus credits on bigger plans.`,
};

const RATES = [
  { fig: "search", cost: "1", unit: "credit", what: "A search", note: "Ranked results with clean content from each page." },
  { fig: "scrape", cost: "1", unit: "credit", what: "A page", note: "Any URL as Markdown or JSON, scraped, mapped or crawled." },
  { fig: "map", cost: "3", unit: "credits", what: "A structured answer", note: "Prices, fares, stays and listings, already parsed." },
  { fig: "crawl", cost: "1", unit: "credit", what: "Ten file pages", note: "PDF and Office text. Scans are 1 a page, images 2, audio and video 1 a minute." },
] as const;

const FAQ = [
  [
    "What happens when I run out of credits?",
    `On Free, requests stop until next month. On Pro, you keep going at $2 per 1,000 credits, and the extra shows up on your next bill. The default limit on extra usage is ${DEFAULT_OVERAGE_CAP_MULTIPLIER}× your plan, and you can lower it or turn it off.`,
  ],
  [
    "Why do bigger plans get more credits?",
    "Pro starts at $2 per 1,000 credits. The $50 plan adds 10% bonus credits, $100 adds 20%, $250 adds 30% and $500 adds 40%, so the more you commit to, the less each credit costs. Extra usage past your plan is always $2 per 1,000.",
  ],
  ["Do unused credits roll over?", "No. Your credits reset at the start of each billing month."],
  [
    "Can I change plans?",
    "Yes, anytime from Billing in your dashboard. A bigger plan raises your credits right away; you keep what you've already used this month.",
  ],
  ["How do I cancel?", "Open Billing and choose Manage subscription. Pro stays on until the end of the month you paid for, then you move to Free."],
  ["Do you offer invoicing?", "Yes, on Custom. Email hello@ballet.dev and tell us roughly how much you crawl each month."],
];

export default async function PricingPage() {
  const user = await getSsrUser();
  const cta = user ? { href: "/app", label: "Dashboard" } : { href: "/signup", label: "Start for free" };
  const proHref = user ? "/app/billing" : "/login?next=%2Fapp%2Fbilling";

  return (
    <div className="lp">
      <SiteHeader signedIn={!!user} />
      <main>
        <PricingExplorer cta={cta} proHref={proHref} proAvailable={billingAvailableFor(user?.email)} />

        <section className="section" id="credits">
          <div className="frame">
            <h2>What a credit buys</h2>
            <p className="muted-p">Every tool draws from the same credits, on every plan.</p>
            <div className="figs">
              {RATES.map((r, k) => (
                <div className="fig" key={r.what}>
                  <span className="fig-no">FIG 0.{k + 1}</span>
                  <div className="fig-art">
                    <FeatureFigure name={r.fig} />
                  </div>
                  <p className="pr-cost">
                    {r.cost} <small>{r.unit}</small>
                  </p>
                  <h3>{r.what}</h3>
                  <p>{r.note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="frame split">
            <h2>Billing questions</h2>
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
            <a href={cta.href} className="btn btn-violet">
              {cta.label}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
