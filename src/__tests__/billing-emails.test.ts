import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import type Stripe from "stripe";
import type { SendMailOptions } from "../auth/mailer.js";
import { db } from "../db/index.js";
import {
  notifyLimitBlocked,
  notifyOverageCharge,
  overageThresholdsCrossed,
  renderBillingEmail,
  sendBillingEmail,
  setBillingEmailTransportForTests,
} from "../billing/emails.js";
import { handleStripeEvent, sendRenewalReminders } from "../billing/stripe.js";

// No Stripe key: renewal reminders skip the live cancel_at_period_end lookup.
delete process.env.STRIPE_SECRET_KEY;

let outbox: SendMailOptions[] = [];
let failNext = false;
setBillingEmailTransportForTests(async (m) => {
  if (failNext) {
    failNext = false;
    return { sent: false, transport: "resend" };
  }
  outbox.push(m);
  return { sent: true, transport: "console" };
});
after(() => setBillingEmailTransportForTests(null));
beforeEach(() => {
  outbox = [];
});

let seq = 0;
async function proUser(tag: string, periodEnd: string | null = "2026-11-26T00:00:00.000Z") {
  const { user } = await db.findOrCreateUserByEmail(`${tag}-${Date.now()}-${seq++}@example.com`);
  const cus = `cus_${tag}_${user.id.slice(0, 8)}`;
  await db.setStripeCustomerId(user.id, cus);
  await db.applySubscription(user.id, {
    plan: "pro",
    creditsLimit: 10_000,
    proTier: "pro_20",
    stripeSubscriptionId: `sub_${tag}`,
    subscriptionStatus: "active",
    currentPeriodEnd: periodEnd,
  });
  return { user: (await db.getUserById(user.id))!, cus };
}

let evt = 0;
function event<T>(type: string, object: T): Stripe.Event {
  return { id: `evt_mail_${Date.now()}_${evt++}`, type, data: { object } } as unknown as Stripe.Event;
}

function sub(customer: string, status: Stripe.Subscription.Status, extra: Record<string, unknown> = {}): Stripe.Subscription {
  return {
    id: `sub_${customer}`,
    customer,
    status,
    metadata: {},
    items: { data: [{ price: { lookup_key: "wc_pro_20" }, current_period_end: 1_900_000_000 }] },
    ...extra,
  } as unknown as Stripe.Subscription;
}

function invoice(customer: string, extra: Record<string, unknown>): Stripe.Invoice {
  return {
    id: `in_${customer}_${evt++}`,
    customer,
    amount_paid: 2_000,
    amount_due: 2_000,
    attempt_count: 1,
    hosted_invoice_url: "https://invoice.stripe.com/i/test",
    lines: { data: [{ period: { end: 1_900_000_000 } }] },
    ...extra,
  } as unknown as Stripe.Invoice;
}

describe("overageThresholdsCrossed", () => {
  it("reports the first overage credit", () => {
    assert.deepEqual(overageThresholdsCrossed(0, 5, 20_000), ["overage_started"]);
  });
  it("reports 80% once, and not again past it", () => {
    assert.deepEqual(overageThresholdsCrossed(15_999, 16_000, 20_000), ["overage_80"]);
    assert.deepEqual(overageThresholdsCrossed(16_000, 16_500, 20_000), []);
  });
  it("reports the cap without 80% when one charge jumps to it", () => {
    assert.deepEqual(overageThresholdsCrossed(15_000, 20_000, 20_000), ["overage_cap_reached"]);
  });
  it("reports every threshold a single big charge crosses, lowest first", () => {
    assert.deepEqual(overageThresholdsCrossed(0, 20_000, 20_000), ["overage_started", "overage_cap_reached"]);
    assert.deepEqual(overageThresholdsCrossed(0, 17_000, 20_000), ["overage_started", "overage_80"]);
  });
  it("is silent with overage off", () => {
    assert.deepEqual(overageThresholdsCrossed(0, 5, 0), []);
  });
});

describe("renderBillingEmail", () => {
  it("renders subject, text and escaped html with the CTA link", () => {
    const m = renderBillingEmail({
      kind: "payment_failed",
      amountDueCents: 2_000,
      attempt: 2,
      nextAttemptAt: "2026-11-01T00:00:00.000Z",
      invoiceUrl: "https://invoice.stripe.com/i/x?a=1&b=2",
    });
    assert.equal(m.subject, "Payment retry failed for Webcrawl Pro");
    assert.match(m.text, /\$20/);
    assert.match(m.text, /November 1, 2026/);
    assert.match(m.html, /a=1&amp;b=2/);
    assert.match(m.html, /Pay invoice/);
  });
  it("final failed attempt asks for action", () => {
    const m = renderBillingEmail({ kind: "payment_failed", amountDueCents: 5_000, attempt: 4, nextAttemptAt: null });
    assert.match(m.subject, /final payment attempt failed/);
    assert.match(m.text, /moves to Free/);
  });
  it("renewal reminder includes extra usage in the estimate", () => {
    const m = renderBillingEmail({
      kind: "renewal_reminder",
      priceCents: 2_000,
      includedCredits: 10_000,
      renewsAt: "2026-11-26T00:00:00.000Z",
      overageUsed: 1_500,
    });
    assert.match(m.text, /Estimated total: \$23/);
  });
});

describe("sendBillingEmail", () => {
  it("sends once per dedupe key", async () => {
    const { user } = await proUser("dedupe");
    const e = { kind: "subscription_paused" } as const;
    assert.equal(await sendBillingEmail(user, e, "k1"), "sent");
    assert.equal(await sendBillingEmail(user, e, "k1"), "duplicate");
    assert.equal(await sendBillingEmail(user, e, "k2"), "sent");
    assert.equal(outbox.length, 2);
    assert.equal(outbox[0].to, user.email);
  });
  it("releases the claim when the send fails, so a retry sends it", async () => {
    const { user } = await proUser("retry");
    failNext = true;
    assert.equal(await sendBillingEmail(user, { kind: "subscription_paused" }, "k"), "failed");
    assert.equal(await sendBillingEmail(user, { kind: "subscription_paused" }, "k"), "sent");
    assert.equal(outbox.length, 1);
  });
});

describe("overage emails from metering", () => {
  it("emails when overage starts, then at 80%, then at the cap, each once", async () => {
    const { user } = await proUser("ovg");
    // Default cap: 2x included = 20,000 extra credits.
    await db.deductUserCredits({ userId: user.id, cost: 10_000, reason: "t" });
    await db.deductUserCredits({ userId: user.id, cost: 10, reason: "t" });
    await notifyOverageCharge(user.id, 10);
    await db.deductUserCredits({ userId: user.id, cost: 10, reason: "t" });
    await notifyOverageCharge(user.id, 10);
    assert.deepEqual(outbox.map((m) => m.subject), ["You've used your included credits"]);

    await db.deductUserCredits({ userId: user.id, cost: 16_000 - 20, reason: "t" });
    await notifyOverageCharge(user.id, 16_000 - 20);
    assert.equal(outbox.at(-1)?.subject, "You've used 80% of your extra usage cap");

    await db.deductUserCredits({ userId: user.id, cost: 4_000, reason: "t" });
    await notifyOverageCharge(user.id, 4_000);
    assert.equal(outbox.at(-1)?.subject, "Requests paused: extra usage cap reached");

    // Blocked requests after the cap don't repeat it.
    await notifyLimitBlocked((await db.getUserById(user.id))!);
    assert.equal(outbox.length, 3);
  });

  it("emails a blocked user who turned extra usage off", async () => {
    const { user } = await proUser("off");
    await db.setOverageCap(user.id, 0);
    await notifyLimitBlocked((await db.getUserById(user.id))!);
    assert.deepEqual(outbox.map((m) => m.subject), ["Requests paused: included credits used up"]);
  });

  it("does not send cap emails while payment is failing", async () => {
    const { user } = await proUser("pastdue");
    await db.applySubscription(user.id, {
      plan: "pro",
      creditsLimit: 10_000,
      proTier: "pro_20",
      stripeSubscriptionId: "sub_pd",
      subscriptionStatus: "past_due",
      currentPeriodEnd: null,
    });
    await notifyLimitBlocked((await db.getUserById(user.id))!);
    assert.equal(outbox.length, 0);
  });
});

describe("billing emails from webhooks", () => {
  it("renewal: sends renewal_succeeded once even if Stripe redelivers", async () => {
    const { cus } = await proUser("renew");
    const inv = invoice(cus, { billing_reason: "subscription_cycle" });
    await handleStripeEvent(event("invoice.paid", inv));
    await handleStripeEvent(event("invoice.paid", inv)); // new event id, same invoice
    assert.deepEqual(outbox.map((m) => m.subject), ["Pro renewed: 10,000 fresh credits"]);
  });

  it("failed payment then retry then recovery", async () => {
    const { cus } = await proUser("dunning");
    const base = { billing_reason: "subscription_cycle", id: `in_dun_${cus}` };
    await handleStripeEvent(event("invoice.payment_failed", invoice(cus, { ...base, attempt_count: 1, next_payment_attempt: 1_900_000_000 })));
    await handleStripeEvent(event("invoice.payment_failed", invoice(cus, { ...base, attempt_count: 2, next_payment_attempt: 1_900_100_000 })));
    await handleStripeEvent(event("invoice.paid", invoice(cus, { ...base, attempt_count: 3 })));
    assert.deepEqual(outbox.map((m) => m.subject), [
      "Payment failed for Webcrawl Pro",
      "Payment retry failed for Webcrawl Pro",
      "Payment received, you're all set",
    ]);
  });

  it("ignores a failed first payment (shown in Checkout)", async () => {
    const { cus } = await proUser("firstfail");
    await handleStripeEvent(event("invoice.payment_failed", invoice(cus, { billing_reason: "subscription_create" })));
    assert.equal(outbox.length, 0);
  });

  it("paused subscription sends the paused email", async () => {
    const { cus } = await proUser("pause");
    await handleStripeEvent(event("customer.subscription.paused", sub(cus, "paused")));
    assert.deepEqual(outbox.map((m) => m.subject), ["Your Webcrawl Pro plan is paused"]);
  });

  it("canceled subscription sends the downgrade email once", async () => {
    const { cus } = await proUser("cancel");
    const s = sub(cus, "canceled", { cancellation_details: { reason: "cancellation_requested" } });
    await handleStripeEvent(event("customer.subscription.deleted", s));
    await handleStripeEvent(event("customer.subscription.updated", s));
    assert.deepEqual(outbox.map((m) => m.subject), ["Your Webcrawl account is now on Free"]);
  });

  it("unpaid downgrade explains the failed payments", async () => {
    const { cus } = await proUser("unpaid");
    await handleStripeEvent(event("customer.subscription.updated", sub(cus, "unpaid")));
    assert.match(outbox[0]?.text ?? "", /couldn't collect payment/);
  });

  it("an active-to-active update sends nothing", async () => {
    const { cus } = await proUser("noop");
    await handleStripeEvent(event("customer.subscription.updated", sub(cus, "active")));
    assert.equal(outbox.length, 0);
  });
});

describe("sendRenewalReminders", () => {
  it("emails only subscribers renewing 24-48h from now, once", async () => {
    const now = new Date("2030-01-10T15:00:00.000Z");
    const { user: due } = await proUser("due", "2030-01-11T20:00:00.000Z");
    await proUser("later", "2030-01-14T00:00:00.000Z");
    await proUser("soon", "2030-01-11T10:00:00.000Z"); // under 24h: yesterday's run covered it

    const first = await sendRenewalReminders(now);
    assert.equal(first.sent, 1);
    assert.equal(outbox[0].to, due.email);
    assert.equal(outbox[0].subject, "Your Webcrawl Pro plan renews tomorrow");

    const again = await sendRenewalReminders(now);
    assert.equal(again.sent, 0);
  });
});
