import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type Stripe from "stripe";
import { db } from "../db/index.js";
import {
  checkCreditsAvailable,
  finalizeMeteredRequest,
  getUserUsageSummary,
} from "../billing/index.js";
import {
  overageEnabled,
  spendableCredits,
  splitDeduction,
  type PlanState,
} from "../billing/plans.js";
import {
  changeTier,
  createCheckoutSession,
  syncSubscription,
} from "../billing/stripe.js";
import { setEnterprisePlan } from "../../scripts/set-enterprise.js";

const ent: PlanState = {
  plan: "enterprise",
  creditsLimit: 1000,
  creditsUsed: 50_000,
  subscriptionStatus: null,
  stripeCustomerId: "cus_ent",
};

describe("enterprise plan rules", () => {
  it("splitDeduction always allows enterprise regardless of creditsUsed or creditsLimit", () => {
    assert.deepEqual(splitDeduction(ent, 25), { allowed: true, included: 25, bonus: 0, overage: 0 });
    assert.deepEqual(splitDeduction({ ...ent, creditsLimit: 0, creditsUsed: 999_999 }, 5), {
      allowed: true,
      included: 5,
      bonus: 0,
      overage: 0,
    });
  });

  it("never enables Stripe overage and reports infinite spendableCredits", () => {
    assert.equal(overageEnabled(ent), false);
    assert.equal(overageEnabled({ ...ent, subscriptionStatus: "active" }), false);
    assert.equal(spendableCredits(ent), Number.POSITIVE_INFINITY);
  });
});

describe("enterprise billing, deduction, and Stripe guards", () => {
  it("allows requests past creditsLimit, records usage, and sets unlimited=true", async () => {
    const email = `ent-${Date.now()}-${Math.random()}@example.com`;
    const promoted = await setEnterprisePlan(email);
    assert.equal(promoted.plan, "enterprise");

    const user = (await db.getUserById(promoted.userId))!;
    const auth = {
      authenticated: true,
      isSystemKey: false,
      isAnonymousAllowed: false,
      user,
    };

    // Burn well past the 1,000 default creditsLimit
    const first = await finalizeMeteredRequest({
      auth,
      costInput: { endpoint: "/v1/crawl", pagesCount: 1500 },
      targetUrlOrQuery: "https://example.com",
    });
    assert.equal(first.allowed, true);
    assert.equal(first.unlimited, true);
    assert.equal(first.creditsCharged, 1500);
    assert.equal(first.creditsUsed, 1500);
    assert.equal(first.creditsRemaining, 0);

    // Preflight still allows subsequent requests
    const preflight = await checkCreditsAvailable(auth, { endpoint: "/v1/scrape" });
    assert.equal(preflight.allowed, true);
    assert.equal(preflight.unlimited, true);

    const summary = await getUserUsageSummary(user.id);
    assert.equal(summary.unlimited, true);
    assert.equal(summary.creditsUsed, 1500);
    assert.equal(summary.usagePercent, 0);
  });

  it("blocks Stripe checkout and tier changes with 409 and ignores webhook downgrades", async () => {
    const email = `ent-stripe-${Date.now()}-${Math.random()}@example.com`;
    const promoted = await setEnterprisePlan(email);
    await db.setStripeCustomerId(promoted.userId, `cus_ent_${promoted.userId.slice(0, 8)}`);
    const user = (await db.getUserById(promoted.userId))!;

    const checkout = await createCheckoutSession(user, "pro_20", "https://webcrawl.app");
    assert.deepEqual(checkout, {
      error: "Enterprise accounts already have unlimited credits.",
      status: 409,
    });

    const tierChange = await changeTier(user, "pro_50");
    assert.deepEqual(tierChange, {
      error: "Enterprise accounts already have unlimited credits.",
      status: 409,
    });

    const canceledSub = {
      id: "sub_ent_ignored",
      customer: user.stripeCustomerId!,
      status: "canceled",
      metadata: {},
      items: { data: [] },
    } as unknown as Stripe.Subscription;

    const synced = await syncSubscription(canceledSub);
    assert.equal(synced?.plan, "enterprise");
  });

  it("setEnterprisePlan --revoke restores free plan with 1,000 credit limit", async () => {
    const email = `ent-revoke-${Date.now()}-${Math.random()}@example.com`;
    await setEnterprisePlan(email);
    const revoked = await setEnterprisePlan(email, { revoke: true });
    assert.equal(revoked.plan, "free");
    const after = await db.getUserById(revoked.userId);
    assert.equal(after?.plan, "free");
    assert.equal(after?.creditsLimit, 1000);
  });
});
