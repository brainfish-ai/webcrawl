import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type Stripe from "stripe";
import { db } from "../db/index.js";
import { handleStripeEvent, syncSubscription, tierFromSubscription } from "../billing/stripe.js";

async function proUser(tag: string) {
  const { user } = await db.findOrCreateUserByEmail(`${tag}-${Date.now()}-${Math.random()}@example.com`);
  await db.setStripeCustomerId(user.id, `cus_${tag}_${user.id.slice(0, 8)}`);
  await db.applySubscription(user.id, {
    plan: "pro",
    creditsLimit: 10_000,
    proTier: "pro_20",
    stripeSubscriptionId: "sub_test",
    subscriptionStatus: "active",
    currentPeriodEnd: null,
  });
  return (await db.getUserById(user.id))!;
}

function fakeSub(customer: string, lookupKey: string | null, status: Stripe.Subscription.Status): Stripe.Subscription {
  return {
    id: "sub_x",
    customer,
    status,
    metadata: {},
    items: {
      data: [
        { price: { lookup_key: lookupKey }, current_period_end: 1_900_000_000 },
        { price: { lookup_key: "wc_pro_overage" }, current_period_end: 1_900_000_000 },
      ],
    },
  } as unknown as Stripe.Subscription;
}

describe("overage deduction (memory store)", () => {
  it("spills past the allowance into overage for an active Pro user", async () => {
    const u = await proUser("spill");
    await db.deductUserCredits({ userId: u.id, cost: 9_998, reason: "t" });
    const r = await db.deductUserCredits({ userId: u.id, cost: 5, reason: "t", requestId: `r-${u.id}` });
    assert.equal(r.allowed, true);
    assert.equal(r.overageCharged, 3);
    assert.equal(r.creditsUsed, 10_000);
    assert.equal(r.overageUsed, 3);
    assert.equal(r.stripeCustomerId, u.stripeCustomerId);
  });

  it("replays a requestId without charging overage twice", async () => {
    const u = await proUser("replay");
    await db.deductUserCredits({ userId: u.id, cost: 10_000, reason: "t" });
    const id = `dup-${u.id}`;
    await db.deductUserCredits({ userId: u.id, cost: 4, reason: "t", requestId: id });
    const again = await db.deductUserCredits({ userId: u.id, cost: 4, reason: "t", requestId: id });
    assert.equal(again.replayed, true);
    assert.equal((await db.getUserById(u.id))!.overageUsed, 4);
  });

  it("blocks at the spend cap", async () => {
    const u = await proUser("cap");
    await db.setOverageCap(u.id, 10);
    await db.deductUserCredits({ userId: u.id, cost: 10_008, reason: "t" });
    assert.equal((await db.deductUserCredits({ userId: u.id, cost: 3, reason: "t" })).allowed, false);
    assert.equal((await db.deductUserCredits({ userId: u.id, cost: 2, reason: "t" })).allowed, true);
  });

  it("free users stay hard-capped", async () => {
    const { user } = await db.findOrCreateUserByEmail(`free-${Date.now()}@example.com`);
    await db.deductUserCredits({ userId: user.id, cost: 999, reason: "t" });
    const r = await db.deductUserCredits({ userId: user.id, cost: 2, reason: "t" });
    assert.equal(r.allowed, false);
    assert.equal(r.overageCharged ?? 0, 0);
  });

  it("resetBillingPeriod zeroes both counters", async () => {
    const u = await proUser("reset");
    await db.deductUserCredits({ userId: u.id, cost: 10_050, reason: "t" });
    const after = await db.resetBillingPeriod(u.id, "test");
    assert.equal(after?.creditsUsed, 0);
    assert.equal(after?.overageUsed, 0);
  });
});

describe("webhook signature", () => {
  it("accepts a correctly signed payload and rejects a tampered one", async () => {
    process.env.STRIPE_SECRET_KEY ||= "sk_test_dummy";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
    const { POST } = await import("../../app/api/stripe/webhook/route.js");
    const { getStripe } = await import("../billing/stripe.js");
    const payload = JSON.stringify({ id: `evt_sig_${Date.now()}`, object: "event", type: "ping.unknown", data: { object: {} } });
    const header = getStripe().webhooks.generateTestHeaderString({ payload, secret: "whsec_test_secret" });
    const ok = await POST(new Request("http://x/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": header } }));
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { received: true, handled: false });
    const bad = await POST(new Request("http://x/api/stripe/webhook", { method: "POST", body: payload + " ", headers: { "stripe-signature": header } }));
    assert.equal(bad.status, 400);
    const missing = await POST(new Request("http://x/api/stripe/webhook", { method: "POST", body: payload }));
    assert.equal(missing.status, 400);
  });
});

describe("subscription sync", () => {
  it("maps the licensed item to a tier and ignores the metered one", () => {
    assert.equal(tierFromSubscription(fakeSub("cus", "wc_pro_100", "active"))?.id, "pro_100");
    assert.equal(tierFromSubscription(fakeSub("cus", null, "active")), undefined);
  });

  it("upgrades on active, keeps Pro on past_due, downgrades on canceled", async () => {
    const u = await proUser("sync");
    const cus = u.stripeCustomerId!;
    let r = await syncSubscription(fakeSub(cus, "wc_pro_250", "active"));
    assert.equal(r?.plan, "pro");
    assert.equal(r?.creditsLimit, 125_000);
    assert.equal(r?.proTier, "pro_250");
    r = await syncSubscription(fakeSub(cus, "wc_pro_250", "past_due"));
    assert.equal(r?.plan, "pro");
    assert.equal(r?.subscriptionStatus, "past_due");
    r = await syncSubscription(fakeSub(cus, "wc_pro_250", "canceled"));
    assert.equal(r?.plan, "free");
    assert.equal(r?.creditsLimit, 1000);
    assert.equal(r?.stripeSubscriptionId, null);
  });

  it("skips duplicate webhook events", async () => {
    const u = await proUser("evt");
    const event = {
      id: `evt_${u.id}`,
      type: "customer.subscription.updated",
      data: { object: fakeSub(u.stripeCustomerId!, "wc_pro_50", "active") },
    } as unknown as Stripe.Event;
    assert.deepEqual(await handleStripeEvent(event), { handled: true });
    assert.deepEqual(await handleStripeEvent(event), { handled: true, duplicate: true });
    assert.equal((await db.getUserById(u.id))?.creditsLimit, 25_000);
  });
});
