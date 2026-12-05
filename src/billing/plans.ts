/**
 * Plan catalog and the credit-split rule shared by the API, the Stripe setup
 * script and the webhook. Pro is $2 per 1,000 credits at the base; bigger tiers
 * include bonus credits (+10% to +40%), so the effective rate drops with volume.
 * Overage is always $2 per 1,000.
 */

export const FREE_MONTHLY_CREDITS = 1000;

/** $2 per 1,000 credits = 0.2 cents per credit. */
export const OVERAGE_CENTS_PER_CREDIT = "0.2";
export const OVERAGE_METER_EVENT_NAME = "webcrawl_overage_credits";
export const OVERAGE_PRICE_LOOKUP_KEY = "wc_pro_overage";
export const PRO_PRODUCT_NAME = "Webcrawl Pro";
/** Tags webcrawl's own Customer Portal configuration (the account default is left alone). */
export const PORTAL_METADATA_KEY = "webcrawl_portal";
export const PORTAL_METADATA_VALUE = "pro";

/** Default overage spend cap as a multiple of the tier's included credits. */
export const DEFAULT_OVERAGE_CAP_MULTIPLIER = 2;

export type ProTierId = "pro_20" | "pro_50" | "pro_100" | "pro_250" | "pro_500";

export interface ProTier {
  id: ProTierId;
  /** Monthly price in US cents. */
  priceCents: number;
  /** Credits the price buys at the $2/1k base rate. */
  baseCredits: number;
  /** What the tier actually includes each month (base + volume bonus). */
  includedCredits: number;
  lookupKey: string;
}

export const PRO_TIERS: readonly ProTier[] = [
  { id: "pro_20", priceCents: 2_000, baseCredits: 10_000, includedCredits: 10_000, lookupKey: "wc_pro_20" },
  { id: "pro_50", priceCents: 5_000, baseCredits: 25_000, includedCredits: 27_500, lookupKey: "wc_pro_50" },
  { id: "pro_100", priceCents: 10_000, baseCredits: 50_000, includedCredits: 60_000, lookupKey: "wc_pro_100" },
  { id: "pro_250", priceCents: 25_000, baseCredits: 125_000, includedCredits: 162_500, lookupKey: "wc_pro_250" },
  { id: "pro_500", priceCents: 50_000, baseCredits: 250_000, includedCredits: 350_000, lookupKey: "wc_pro_500" },
];

/** Volume bonus as a whole percent, e.g. 20 for +20%. */
export function tierBonusPercent(t: ProTier): number {
  return Math.round(((t.includedCredits - t.baseCredits) / t.baseCredits) * 100);
}

/** Effective price per 1,000 included credits, e.g. "$1.67". */
export function tierRatePer1k(t: ProTier): string {
  const dollars = t.priceCents / 100 / (t.includedCredits / 1000);
  return `$${dollars.toFixed(2).replace(/\.00$/, "")}`;
}

export const LARGEST_TIER_CREDITS = PRO_TIERS[PRO_TIERS.length - 1].includedCredits;

export function getProTier(id: string | null | undefined): ProTier | undefined {
  return PRO_TIERS.find((t) => t.id === id);
}

export function tierFromLookupKey(lookupKey: string | null | undefined): ProTier | undefined {
  return PRO_TIERS.find((t) => t.lookupKey === lookupKey);
}

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

/** The fields the split rule needs; a subset of DbUser. */
export interface PlanState {
  plan: "free" | "pro" | "enterprise";
  creditsLimit: number;
  creditsUsed: number;
  /** Promo / coupon balance that survives monthly free resets. */
  bonusCredits?: number;
  subscriptionStatus?: string | null;
  overageUsed?: number;
  /** null/undefined = default cap (2x included); 0 = overage off. */
  overageCap?: number | null;
  stripeCustomerId?: string | null;
}

export function defaultOverageCap(includedCredits: number): number {
  return includedCredits * DEFAULT_OVERAGE_CAP_MULTIPLIER;
}

/** Overage is only allowed on a Pro plan with a healthy subscription and a Stripe customer. */
export function overageEnabled(u: PlanState): boolean {
  return (
    u.plan === "pro" &&
    (u.subscriptionStatus === "active" || u.subscriptionStatus === "trialing") &&
    Boolean(u.stripeCustomerId)
  );
}

export function effectiveOverageCap(u: PlanState): number {
  if (!overageEnabled(u)) return 0;
  if (u.overageCap === null || u.overageCap === undefined) {
    return defaultOverageCap(u.creditsLimit);
  }
  return Math.max(0, Math.floor(u.overageCap));
}

export interface DeductionSplit {
  allowed: boolean;
  /** Credits drawn from the monthly allowance. */
  included: number;
  /** Credits drawn from the bonus (coupon) balance. */
  bonus: number;
  /** Credits billed as overage. */
  overage: number;
}

/** Monthly included credits still available this period. */
export function includedCreditsLeft(u: Pick<PlanState, "creditsLimit" | "creditsUsed">): number {
  return Math.max(0, u.creditsLimit - u.creditsUsed);
}

/** Remaining display balance: unused included credits plus bonus credits. */
export function remainingCredits(
  u: Pick<PlanState, "creditsLimit" | "creditsUsed" | "bonusCredits">
): number {
  return includedCreditsLeft(u) + Math.max(0, u.bonusCredits ?? 0);
}

/**
 * How a request of `cost` credits is paid for. Monthly included credits go
 * first, then bonus credits, then overage (Pro only, up to the cap).
 * All-or-nothing: if the request does not fit, nothing is charged.
 */
export function splitDeduction(u: PlanState, cost: number): DeductionSplit {
  const c = Math.max(0, Math.ceil(cost));
  if (u.plan === "enterprise") {
    return { allowed: true, included: c, bonus: 0, overage: 0 };
  }
  const includedLeft = includedCreditsLeft(u);
  const bonusLeft = Math.max(0, u.bonusCredits ?? 0);
  const included = Math.min(c, includedLeft);
  let rest = c - included;
  const bonus = Math.min(rest, bonusLeft);
  rest -= bonus;
  if (rest === 0) return { allowed: true, included, bonus, overage: 0 };
  const overageLeft = Math.max(0, effectiveOverageCap(u) - (u.overageUsed ?? 0));
  if (rest > overageLeft) return { allowed: false, included: 0, bonus: 0, overage: 0 };
  return { allowed: true, included, bonus, overage: rest };
}

/** Credits a user can still spend this period, counting bonus and overage headroom. */
export function spendableCredits(u: PlanState): number {
  if (u.plan === "enterprise") return Number.POSITIVE_INFINITY;
  const overageLeft = Math.max(0, effectiveOverageCap(u) - (u.overageUsed ?? 0));
  return remainingCredits(u) + overageLeft;
}
