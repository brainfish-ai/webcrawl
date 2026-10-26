/**
 * Plan catalog and the credit-split rule shared by the API, the Stripe setup
 * script and the webhook. Every Pro tier is the same rate: $2 per 1,000 credits.
 */

export const FREE_MONTHLY_CREDITS = 1000;

/** $2 per 1,000 credits = 0.2 cents per credit. */
export const OVERAGE_CENTS_PER_CREDIT = "0.2";
export const OVERAGE_METER_EVENT_NAME = "webcrawl_overage_credits";
export const OVERAGE_PRICE_LOOKUP_KEY = "wc_pro_overage";
export const PRO_PRODUCT_NAME = "webcrawl Pro";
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
  includedCredits: number;
  lookupKey: string;
}

export const PRO_TIERS: readonly ProTier[] = [
  { id: "pro_20", priceCents: 2_000, includedCredits: 10_000, lookupKey: "wc_pro_20" },
  { id: "pro_50", priceCents: 5_000, includedCredits: 25_000, lookupKey: "wc_pro_50" },
  { id: "pro_100", priceCents: 10_000, includedCredits: 50_000, lookupKey: "wc_pro_100" },
  { id: "pro_250", priceCents: 25_000, includedCredits: 125_000, lookupKey: "wc_pro_250" },
  { id: "pro_500", priceCents: 50_000, includedCredits: 250_000, lookupKey: "wc_pro_500" },
];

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
  /** Credits billed as overage. */
  overage: number;
}

/**
 * How a request of `cost` credits is paid for. Included credits go first;
 * the rest is overage, allowed only up to the cap. All-or-nothing: if the
 * request does not fit, nothing is charged.
 */
export function splitDeduction(u: PlanState, cost: number): DeductionSplit {
  const c = Math.max(0, Math.ceil(cost));
  const includedLeft = Math.max(0, u.creditsLimit - u.creditsUsed);
  const included = Math.min(c, includedLeft);
  const overage = c - included;
  if (overage === 0) return { allowed: true, included, overage: 0 };
  const overageLeft = Math.max(0, effectiveOverageCap(u) - (u.overageUsed ?? 0));
  if (overage > overageLeft) return { allowed: false, included: 0, overage: 0 };
  return { allowed: true, included, overage };
}

/** Credits a user can still spend this period, counting overage headroom. */
export function spendableCredits(u: PlanState): number {
  const includedLeft = Math.max(0, u.creditsLimit - u.creditsUsed);
  const overageLeft = Math.max(0, effectiveOverageCap(u) - (u.overageUsed ?? 0));
  return includedLeft + overageLeft;
}
