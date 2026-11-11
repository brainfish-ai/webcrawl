import { FREE_MONTHLY_CREDITS, LARGEST_TIER_CREDITS } from "../../src/billing/plans";
import { AuthCta } from "./authClient";
import PlanFigure from "./PlanFigure";
import ProPlan from "./ProPlan";

const fmt = (n: number) => n.toLocaleString("en");

type Props = {
  /** Free plan CTA (Dashboard when signed in, sign-up otherwise). Optional; defaults to AuthCta. */
  cta?: { href: string; label: string };
  proHref?: string;
  proAvailable: boolean;
  /** Controlled Pro tier index; omit to let the slider manage itself. */
  tier?: number;
  onTier?: (i: number) => void;
};

/** Free / Pro / Custom cells, shared by the home page and /pricing. */
export default function PlanCells({ cta, proHref, proAvailable, tier, onTier }: Props) {
  return (
    <div className="cells cells-3">
      <div className="cell plan">
        <div className="plan-stage">
          <span className="plan-no">01</span>
          <PlanFigure kind="free" />
        </div>
        <h3>Free</h3>
        <p className="price">
          $0 <small>/ month</small>
        </p>
        <ul>
          <li>{fmt(FREE_MONTHLY_CREDITS)} credits a month</li>
          <li>Search, scrape, map and crawl</li>
          <li>PDFs, Office files, images and recordings</li>
          <li>No card needed</li>
        </ul>
        {cta ? (
          <a href={cta.href} className="btn btn-ghost">
            {cta.label}
          </a>
        ) : (
          <AuthCta className="btn btn-ghost" />
        )}
      </div>
      <ProPlan
        href={proHref}
        available={proAvailable}
        tier={tier}
        onTier={onTier}
      />
      <div className="cell plan">
        <div className="plan-stage">
          <span className="plan-no">03</span>
          <PlanFigure kind="custom" />
        </div>
        <h3>Custom</h3>
        <p className="price">Let&apos;s talk</p>
        <ul>
          <li>More than {fmt(LARGEST_TIER_CREDITS)} credits a month</li>
          <li>Higher rate limits</li>
          <li>Invoicing and priority support</li>
        </ul>
        <a href="mailto:hello@ballet.dev?subject=webcrawl" className="btn btn-ghost">
          Contact us
        </a>
      </div>
    </div>
  );
}
