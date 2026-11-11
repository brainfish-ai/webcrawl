"use client";

import { useState } from "react";
import { FREE_MONTHLY_CREDITS, LARGEST_TIER_CREDITS, PRO_TIERS, tierRatePer1k } from "../../src/billing/plans";
import CreditStacks from "../_landing/CreditStacks";
import PlanCells from "../_landing/PlanCells";

const fmt = (n: number) => n.toLocaleString("en");

/** Stack index: 0 = Free, 1..5 = Pro tiers, 6 = Custom. */
const CUSTOM = PRO_TIERS.length + 1;

function readout(sel: number) {
  if (sel === 0) return { plan: "Free", price: "$0", credits: FREE_MONTHLY_CREDITS };
  if (sel === CUSTOM) return { plan: "Custom", price: "Let's talk", credits: null };
  const t = PRO_TIERS[sel - 1];
  return { plan: "Pro", price: `$${t.priceCents / 100}`, credits: t.includedCredits };
}

export default function PricingExplorer({
  cta,
  proHref,
  proAvailable,
}: {
  cta?: { href: string; label: string };
  proHref?: string;
  proAvailable: boolean;
}) {
  // Start on the $50 tier so the figure has a lifted stack mid-staircase.
  const [sel, setSel] = useState(2);
  const tier = Math.min(Math.max(sel - 1, 0), PRO_TIERS.length - 1);
  const r = readout(sel);

  return (
    <>
      <section className="pr-hero">
        <div className="frame pr-hero-grid">
          <div>
            <p className="eyebrow">Pricing</p>
            <h1>Start free. Pay as you grow.</h1>
            <p className="muted-p">
              One credit is one page or one search. Pro is $2 per 1,000 credits, and bigger plans include up to 40%
              more credits, which brings the price down to {tierRatePer1k(PRO_TIERS[PRO_TIERS.length - 1])} per 1,000.
            </p>
            <dl className="pr-readout" aria-live="polite">
              <div>
                <dt>Plan</dt>
                <dd>{r.plan}</dd>
              </div>
              <div>
                <dt>Monthly</dt>
                <dd>{r.price}</dd>
              </div>
              <div>
                <dt>Credits</dt>
                <dd>{r.credits === null ? `${fmt(LARGEST_TIER_CREDITS)}+` : fmt(r.credits)}</dd>
              </div>
              <div>
                <dt>Structured answers</dt>
                <dd>{r.credits === null ? "Custom" : fmt(Math.floor(r.credits / 3))}</dd>
              </div>
            </dl>
          </div>
          <div className="pr-art">
            <CreditStacks selected={sel} onPick={setSel} />
            <p className="pr-art-cap">
              Each stack is a plan. Taller means more credits, and bigger plans include bonus credits.
            </p>
          </div>
        </div>
      </section>

      <section className="section pr-plans" id="plans">
        <div className="frame">
          <PlanCells cta={cta} proHref={proHref} proAvailable={proAvailable} tier={tier} onTier={(i) => setSel(i + 1)} />
        </div>
      </section>
    </>
  );
}
