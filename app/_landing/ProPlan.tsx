"use client";

import { useId, useState } from "react";
import { PRO_TIERS, tierBonusPercent, tierRatePer1k } from "../../src/billing/plans";
import { AuthCta } from "./authClient";
import PlanFigure, { PRO_PLATES } from "./PlanFigure";

const fmt = (n: number) => n.toLocaleString("en");

/** Pro plan card with a slider over the committed tiers (same rate at every tier). */
export default function ProPlan({
  href,
  available = true,
  tier,
  onTier,
}: {
  href?: string;
  available?: boolean;
  /** Controlled tier index (e.g. shared with the /pricing hero figure). */
  tier?: number;
  onTier?: (i: number) => void;
}) {
  const [own, setOwn] = useState(0);
  const i = tier ?? own;
  const setI = (n: number) => (onTier ? onTier(n) : setOwn(n));
  const id = useId();
  const t = PRO_TIERS[i];
  return (
    <div className="cell plan plan-pro">
      <div className="plan-stage">
        <span className="plan-no">02</span>
        {tierBonusPercent(t) > 0 && <span className="plan-badge">+{tierBonusPercent(t)}% credits</span>}
        <PlanFigure kind="pro" plates={PRO_PLATES[i] ?? PRO_PLATES[PRO_PLATES.length - 1]} />
      </div>
      <h3>Pro</h3>
      <p className="price">
        ${t.priceCents / 100} <small>/ month</small>
      </p>
      <div className="tier-pick">
        <label htmlFor={id}>
          <b>{fmt(t.includedCredits)}</b> credits a month
          {tierBonusPercent(t) > 0 && <span className="tier-bonus"> includes {tierBonusPercent(t)}% bonus</span>}
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={PRO_TIERS.length - 1}
          step={1}
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          aria-valuetext={`$${t.priceCents / 100} a month for ${fmt(t.includedCredits)} credits`}
        />
        <div className="tier-ticks" aria-hidden="true">
          {PRO_TIERS.map((t) => (
            <span key={t.id}>${t.priceCents / 100}</span>
          ))}
        </div>
      </div>
      <ul>
        <li>{tierRatePer1k(t)} per 1,000 credits on this plan</li>
        <li>Keep going past your credits at $2 per 1,000</li>
        <li>Set a spending cap, or turn extra usage off</li>
        <li>Change or cancel anytime</li>
      </ul>
      {available ? (
        href ? (
          <a href={href} className="btn btn-violet">
            Get Pro
          </a>
        ) : (
          <AuthCta
            className="btn btn-violet"
            signedOutHref="/login?next=%2Fapp%2Fbilling"
            signedInHref="/app/billing"
            signedOutLabel="Get Pro"
            signedInLabel="Get Pro"
          />
        )
      ) : (
        <a href="mailto:hello@ballet.dev?subject=webcrawl%20Pro" className="btn btn-ghost">
          Coming soon. Get notified
        </a>
      )}
    </div>
  );
}
