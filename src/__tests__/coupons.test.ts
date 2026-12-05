import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { createApiKeyForUser, hashSecret } from "../auth/index.js";
import { remainingCredits } from "../billing/plans.js";
import {
  buildApiKeyAuthSelectSql,
  buildDeductCreditsUpdateSql,
  couponsAvailable,
  db,
  resetMemoryStoreForTests,
  setCouponSchemaReadyForTests,
} from "../db/index.js";

async function freeUser(tag: string) {
  const { user } = await db.findOrCreateUserByEmail(
    `${tag}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`
  );
  return (await db.getUserById(user.id))!;
}

afterEach(() => {
  setCouponSchemaReadyForTests(null);
});

describe("coupon redemption", () => {
  it("grants bonus credits, ledger row, and remaining balance on happy path", async () => {
    const user = await freeUser("happy");
    const code = `HAPPY-${user.id.slice(0, 8)}`;
    await db.createCoupon({ code, credits: 75, note: "test" });

    const result = await db.redeemCoupon(user.id, code.toLowerCase());
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.creditsGranted, 75);
    assert.equal(result.bonusCredits, 75);
    assert.equal(result.creditsRemaining, 1000 + 75);
    assert.equal(result.code, code.toUpperCase());

    const after = (await db.getUserById(user.id))!;
    assert.equal(after.bonusCredits, 75);
    assert.equal(remainingCredits(after), 1075);

    const ledger = await db.listCreditLedger(user.id, 10);
    const entry = ledger.find((e) => e.reason === `coupon:${result.code}`);
    assert.ok(entry);
    assert.equal(entry!.delta, 75);
    assert.equal(entry!.balanceAfter, 1075);
  });

  it("rejects a second redemption by the same user", async () => {
    const user = await freeUser("dup");
    const code = `DUP-${user.id.slice(0, 8)}`;
    await db.createCoupon({ code, credits: 10 });
    assert.equal((await db.redeemCoupon(user.id, code)).ok, true);
    const again = await db.redeemCoupon(user.id, code);
    assert.equal(again.ok, false);
    if (again.ok) return;
    assert.equal(again.error, "already_used");
    assert.equal((await db.getUserById(user.id))!.bonusCredits, 10);
  });

  it("rejects expired coupons", async () => {
    const user = await freeUser("exp");
    const code = `EXP-${user.id.slice(0, 8)}`;
    await db.createCoupon({
      code,
      credits: 10,
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    const result = await db.redeemCoupon(user.id, code);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error, "expired");
    assert.equal((await db.getUserById(user.id))!.bonusCredits, 0);
  });

  it("rejects exhausted coupons", async () => {
    const a = await freeUser("full-a");
    const b = await freeUser("full-b");
    const code = `FULL-${a.id.slice(0, 8)}`;
    await db.createCoupon({ code, credits: 5, maxRedemptions: 1 });
    assert.equal((await db.redeemCoupon(a.id, code)).ok, true);
    const result = await db.redeemCoupon(b.id, code);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error, "fully_redeemed");
  });

  it("allows only one winner under concurrent redeem of a single-use code", async () => {
    const users = await Promise.all(
      Array.from({ length: 8 }, (_, i) => freeUser(`race-${i}`))
    );
    const code = `RACE-${users[0].id.slice(0, 8)}`;
    await db.createCoupon({ code, credits: 40, maxRedemptions: 1 });

    const results = await Promise.all(users.map((u) => db.redeemCoupon(u.id, code)));
    const wins = results.filter((r) => r.ok);
    const losses = results.filter((r) => !r.ok);
    assert.equal(wins.length, 1);
    assert.equal(losses.length, 7);
    assert.ok(losses.every((r) => !r.ok && r.error === "fully_redeemed"));

    const withBonus = await Promise.all(users.map((u) => db.getUserById(u.id)));
    assert.equal(withBonus.filter((u) => (u?.bonusCredits ?? 0) > 0).length, 1);
  });
});

describe("bonus credits vs monthly reset", () => {
  it("keeps bonus credits when the free monthly cycle resets", async () => {
    const user = await freeUser("reset");
    const code = `RESET-${user.id.slice(0, 8)}`;
    await db.createCoupon({ code, credits: 120 });
    assert.equal((await db.redeemCoupon(user.id, code)).ok, true);

    await db.deductUserCredits({ userId: user.id, cost: 50, reason: "scrape" });
    let mid = (await db.getUserById(user.id))!;
    assert.equal(mid.creditsUsed, 50);
    assert.equal(mid.bonusCredits, 120);
    assert.equal(remainingCredits(mid), 1000 - 50 + 120);

    // Force the free monthly reset path.
    mid.billingCycleAnchor = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    const reset = await db.ensureMonthlyCycleReset(mid);
    assert.equal(reset.creditsUsed, 0);
    assert.equal(reset.bonusCredits, 120);
    assert.equal(remainingCredits(reset), 1120);

    const again = (await db.getUserById(user.id))!;
    assert.equal(again.creditsUsed, 0);
    assert.equal(again.bonusCredits, 120);
  });

  it("spends monthly credits before bonus credits", async () => {
    const user = await freeUser("order");
    const code = `ORDER-${user.id.slice(0, 8)}`;
    await db.createCoupon({ code, credits: 25 });
    await db.redeemCoupon(user.id, code);

    await db.deductUserCredits({ userId: user.id, cost: 990, reason: "t" });
    const r = await db.deductUserCredits({ userId: user.id, cost: 20, reason: "t" });
    assert.equal(r.allowed, true);
    const after = (await db.getUserById(user.id))!;
    assert.equal(after.creditsUsed, 1000);
    assert.equal(after.bonusCredits, 15);
    assert.equal(r.creditsRemaining, 15);
  });
});

describe("pre-migration schema (bonus_credits / coupons missing)", () => {
  it("omits bonus_credits from auth and deduct SQL when the column is missing", () => {
    const authSql = buildApiKeyAuthSelectSql(false);
    assert.equal(authSql.includes("bonus_credits"), false);
    assert.equal(buildApiKeyAuthSelectSql(true).includes("bonus_credits"), true);

    const deductSql = buildDeductCreditsUpdateSql(false);
    assert.equal(deductSql.includes("bonus_credits"), false);
    assert.match(deductSql, /credits_used = credits_used \+ \$2/);
    assert.match(deductSql, /overage_used = overage_used \+ \$3/);
    assert.equal(buildDeductCreditsUpdateSql(true).includes("bonus_credits"), true);
  });

  it("keeps API-key auth working when coupon schema is not ready", async () => {
    setCouponSchemaReadyForTests(false);
    assert.equal(couponsAvailable(), false);

    const user = await freeUser("pre-auth");
    const { rawKey } = await createApiKeyForUser(user.id, "Pre-mig key");
    const found = await db.findActiveApiKeyByHash(hashSecret(rawKey));
    assert.ok(found);
    assert.equal(found!.user.id, user.id);
    assert.equal(found!.user.bonusCredits, 0);
    assert.equal(found!.apiKey.userId, user.id);
  });

  it("deducts like pre-coupon code and leaves stored bonus untouched", async () => {
    const user = await freeUser("pre-deduct");
    // Simulate a row that somehow has bonus while the column is "missing" for queries.
    user.bonusCredits = 80;
    setCouponSchemaReadyForTests(false);

    await db.deductUserCredits({ userId: user.id, cost: 10, reason: "scrape" });
    const after = (await db.getUserById(user.id))!;
    assert.equal(after.creditsUsed, 10);
    assert.equal(after.bonusCredits, 80);
    // Remaining reported on the pre-migration path ignores bonus.
    const blocked = await db.deductUserCredits({
      userId: user.id,
      cost: 1000,
      reason: "scrape",
    });
    assert.equal(blocked.allowed, false);
    assert.equal((await db.getUserById(user.id))!.bonusCredits, 80);
  });

  it("returns unavailable on redeem when coupon tables are not ready", async () => {
    setCouponSchemaReadyForTests(false);
    const user = await freeUser("pre-redeem");
    const result = await db.redeemCoupon(user.id, "ANYCODE");
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error, "unavailable");
    assert.match(result.message, /not available yet/i);
    assert.equal((await db.getUserById(user.id))!.bonusCredits, 0);
  });
});

describe("coupon helpers cleanup", () => {
  it("resetMemoryStoreForTests clears coupons", async () => {
    await db.createCoupon({ code: `CLEAN-${Date.now()}`, credits: 1 });
    resetMemoryStoreForTests();
    const user = await freeUser("after-reset");
    const result = await db.redeemCoupon(user.id, "CLEAN-MISSING");
    assert.equal(result.ok, false);
  });
});
