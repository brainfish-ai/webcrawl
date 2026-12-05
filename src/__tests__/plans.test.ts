import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LARGEST_TIER_CREDITS,
  PRO_TIERS,
  effectiveOverageCap,
  tierBonusPercent,
  tierRatePer1k,
  getProTier,
  overageEnabled,
  spendableCredits,
  splitDeduction,
  tierFromLookupKey,
  type PlanState,
} from "../billing/plans.js";

const free: PlanState = { plan: "free", creditsLimit: 1000, creditsUsed: 0 };
const pro: PlanState = {
  plan: "pro",
  creditsLimit: 10_000,
  creditsUsed: 0,
  subscriptionStatus: "active",
  stripeCustomerId: "cus_1",
  overageUsed: 0,
  overageCap: null,
};

describe("plan catalog", () => {
  it("bonus credits lower the effective rate as tiers grow, never below $1.40/1k", () => {
    const bonuses = PRO_TIERS.map(tierBonusPercent);
    assert.deepEqual(bonuses, [0, 10, 20, 30, 40]);
    for (let k = 1; k < PRO_TIERS.length; k++) {
      const prev = PRO_TIERS[k - 1].priceCents / PRO_TIERS[k - 1].includedCredits;
      const cur = PRO_TIERS[k].priceCents / PRO_TIERS[k].includedCredits;
      assert.ok(cur < prev, PRO_TIERS[k].id);
      assert.ok(cur * 1000 >= 140, PRO_TIERS[k].id);
    }
    assert.equal(tierRatePer1k(PRO_TIERS[0]), "$2");
    assert.equal(tierRatePer1k(PRO_TIERS[4]), "$1.43");
    assert.equal(LARGEST_TIER_CREDITS, 350_000);
  });

  it("prices every tier's base at $2 per 1,000 credits", () => {
    for (const t of PRO_TIERS) {
      assert.equal(t.priceCents / (t.baseCredits / 1000), 200, t.id);
    }
  });
  it("looks tiers up by id and lookup key", () => {
    assert.equal(getProTier("pro_50")?.includedCredits, 27_500);
    assert.equal(tierFromLookupKey("wc_pro_500")?.id, "pro_500");
    assert.equal(getProTier("nope"), undefined);
  });
});

describe("overage eligibility", () => {
  it("is off for free users", () => {
    assert.equal(overageEnabled(free), false);
    assert.equal(effectiveOverageCap(free), 0);
  });
  it("is off for pro without a healthy subscription", () => {
    assert.equal(overageEnabled({ ...pro, subscriptionStatus: "past_due" }), false);
    assert.equal(overageEnabled({ ...pro, stripeCustomerId: null }), false);
  });
  it("defaults the cap to 2x included credits; 0 disables", () => {
    assert.equal(effectiveOverageCap(pro), 20_000);
    assert.equal(effectiveOverageCap({ ...pro, overageCap: 0 }), 0);
    assert.equal(effectiveOverageCap({ ...pro, overageCap: 5000 }), 5000);
  });
});

describe("splitDeduction", () => {
  it("charges included credits first", () => {
    assert.deepEqual(splitDeduction({ ...pro, creditsUsed: 9_990 }, 5), {
      allowed: true,
      included: 5,
      bonus: 0,
      overage: 0,
    });
  });
  it("spills the remainder into overage for pro", () => {
    assert.deepEqual(splitDeduction({ ...pro, creditsUsed: 9_998 }, 5), {
      allowed: true,
      included: 2,
      bonus: 0,
      overage: 3,
    });
  });
  it("spends bonus after included and before overage", () => {
    assert.deepEqual(
      splitDeduction({ ...free, creditsUsed: 998, bonusCredits: 10 }, 5),
      { allowed: true, included: 2, bonus: 3, overage: 0 }
    );
    assert.deepEqual(
      splitDeduction({ ...pro, creditsUsed: 9_999, bonusCredits: 2 }, 5),
      { allowed: true, included: 1, bonus: 2, overage: 2 }
    );
  });
  it("blocks free users at the limit (all or nothing)", () => {
    assert.deepEqual(splitDeduction({ ...free, creditsUsed: 998 }, 5), {
      allowed: false,
      included: 0,
      bonus: 0,
      overage: 0,
    });
  });
  it("blocks when overage would exceed the cap", () => {
    const atCap = { ...pro, creditsUsed: 10_000, overageCap: 100, overageUsed: 98 };
    assert.equal(splitDeduction(atCap, 2).allowed, true);
    assert.equal(splitDeduction(atCap, 3).allowed, false);
  });
  it("blocks pro at the limit when overage is turned off", () => {
    assert.equal(splitDeduction({ ...pro, creditsUsed: 10_000, overageCap: 0 }, 1).allowed, false);
  });
  it("allows zero-cost requests even when exhausted", () => {
    assert.equal(splitDeduction({ ...free, creditsUsed: 1000 }, 0).allowed, true);
  });
});

describe("spendableCredits", () => {
  it("adds overage headroom for pro", () => {
    assert.equal(spendableCredits({ ...pro, creditsUsed: 4_000 }), 6_000 + 20_000);
    assert.equal(spendableCredits({ ...free, creditsUsed: 400 }), 600);
  });
  it("includes bonus credits", () => {
    assert.equal(spendableCredits({ ...free, creditsUsed: 900, bonusCredits: 50 }), 150);
  });
});
