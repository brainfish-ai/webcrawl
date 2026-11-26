/**
 * Stripe client and billing actions: checkout, customer portal, overage meter
 * events and webhook handling. Plan state only changes here (never from
 * user-supplied settings).
 */
import Stripe from "stripe";
import { db, type DbUser } from "../db/index.js";
import {
  FREE_MONTHLY_CREDITS,
  OVERAGE_METER_EVENT_NAME,
  OVERAGE_PRICE_LOOKUP_KEY,
  PORTAL_METADATA_KEY,
  PORTAL_METADATA_VALUE,
  getProTier,
  tierFromLookupKey,
  type ProTier,
} from "./plans.js";
import { purchaseEmailFor, sendBillingEmail } from "./emails.js";

let client: Stripe | null = null;

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/** True when running on Stripe test keys (no real money moves). */
export function stripeTestMode(): boolean {
  return /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY || "");
}

/**
 * Whether this user may start or change a paid plan. With test keys, only
 * emails in STRIPE_TEST_ALLOWLIST (comma-separated) can, so nobody gets Pro
 * for free with a test card while billing is being verified in production.
 */
export function billingAvailableFor(email?: string | null): boolean {
  if (!stripeConfigured()) return false;
  if (!stripeTestMode()) return true;
  const allow = (process.env.STRIPE_TEST_ALLOWLIST || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email) && allow.includes(String(email).toLowerCase());
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  if (!client) client = new Stripe(key);
  return client;
}

/** For tests. */
export function setStripeClientForTests(c: Stripe | null): void {
  client = c;
}

const priceIdCache = new Map<string, string>();

/** Resolve a price id by lookup_key (set by scripts/stripe-setup.ts), cached per process. */
export async function priceIdForLookupKey(lookupKey: string): Promise<string> {
  const cached = priceIdCache.get(lookupKey);
  if (cached) return cached;
  const res = await getStripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const id = res.data[0]?.id;
  if (!id) throw new Error(`Stripe price not found for lookup_key ${lookupKey}. Run scripts/stripe-setup.ts.`);
  priceIdCache.set(lookupKey, id);
  return id;
}

async function ensureCustomer(user: DbUser): Promise<string> {
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const customer = await getStripe().customers.create(
    { email: user.email, name: user.name ?? undefined, metadata: { webcrawl_user_id: user.id } },
    { idempotencyKey: `wc-customer-${user.id}` }
  );
  await db.setStripeCustomerId(user.id, customer.id);
  return customer.id;
}

/**
 * Hosted Checkout for a Pro tier. Existing subscribers are sent to the
 * portal instead (tier changes happen there, prorated).
 */
export async function createCheckoutSession(
  user: DbUser,
  tierId: string,
  baseUrl: string
): Promise<{ url: string } | { error: string; status: number }> {
  if (user.plan === "enterprise") {
    return { error: "Enterprise accounts already have unlimited credits.", status: 409 };
  }
  const tier = getProTier(tierId);
  if (!tier) return { error: "Unknown plan tier", status: 400 };
  if (user.plan === "pro" && user.stripeSubscriptionId && user.subscriptionStatus !== "canceled") {
    return { error: "Already subscribed. Use Manage billing to change tier.", status: 409 };
  }
  const customer = await ensureCustomer(user);
  const [tierPrice, overagePrice] = await Promise.all([
    priceIdForLookupKey(tier.lookupKey),
    priceIdForLookupKey(OVERAGE_PRICE_LOOKUP_KEY),
  ]);
  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price: tierPrice, quantity: 1 }, { price: overagePrice }],
    subscription_data: { metadata: { webcrawl_user_id: user.id, tier: tier.id } },
    allow_promotion_codes: true,
    success_url: `${baseUrl}/app/billing?checkout=success`,
    cancel_url: `${baseUrl}/app/billing?checkout=cancel`,
  });
  if (!session.url) return { error: "Checkout session has no URL", status: 502 };
  return { url: session.url };
}

let portalConfigId: string | null = null;

/**
 * webcrawl's own portal configuration (created by scripts/stripe-setup.ts).
 * STRIPE_PORTAL_CONFIGURATION_ID overrides the metadata lookup. Never falls
 * back to the account default, which may belong to another product.
 */
async function webcrawlPortalConfigId(): Promise<string | null> {
  if (process.env.STRIPE_PORTAL_CONFIGURATION_ID) return process.env.STRIPE_PORTAL_CONFIGURATION_ID;
  if (portalConfigId) return portalConfigId;
  for await (const c of getStripe().billingPortal.configurations.list({ active: true, limit: 100 })) {
    if (c.metadata?.[PORTAL_METADATA_KEY] === PORTAL_METADATA_VALUE) {
      portalConfigId = c.id;
      return c.id;
    }
  }
  return null;
}

export async function createPortalSession(
  user: DbUser,
  baseUrl: string
): Promise<{ url: string } | { error: string; status: number }> {
  if (!user.stripeCustomerId) return { error: "No billing account yet. Upgrade first.", status: 400 };
  const configuration = await webcrawlPortalConfigId();
  if (!configuration) {
    return { error: "Billing portal is not configured. Run scripts/stripe-setup.ts.", status: 503 };
  }
  const session = await getStripe().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    configuration,
    return_url: `${baseUrl}/app/billing`,
  });
  return { url: session.url };
}

/**
 * Switch an active subscriber to another tier: swap the licensed item's price
 * (prorated), keep the metered overage item. The webhook syncs local state;
 * we also apply it right away so the dashboard reflects it.
 */
export async function changeTier(
  user: DbUser,
  tierId: string
): Promise<{ user: DbUser | null } | { error: string; status: number }> {
  if (user.plan === "enterprise") {
    return { error: "Enterprise accounts already have unlimited credits.", status: 409 };
  }
  const tier = getProTier(tierId);
  if (!tier) return { error: "Unknown plan tier", status: 400 };
  if (user.plan !== "pro" || !user.stripeSubscriptionId) return { error: "No active Pro subscription.", status: 409 };
  if (user.proTier === tier.id) return { user };
  const stripe = getStripe();
  const sub = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
  const licensed = sub.items.data.find((i) => tierFromLookupKey(i.price.lookup_key));
  if (!licensed) return { error: "Subscription has no plan item.", status: 409 };
  const updated = await stripe.subscriptions.update(sub.id, {
    items: [{ id: licensed.id, price: await priceIdForLookupKey(tier.lookupKey) }],
    proration_behavior: "always_invoice",
    metadata: { ...sub.metadata, tier: tier.id },
  });
  return { user: await syncSubscription(updated) };
}

/**
 * Report overage credits to the Stripe meter. The identifier makes Stripe
 * dedupe retries of the same request.
 */
export async function reportOverage(customerId: string, credits: number, identifier: string): Promise<void> {
  if (credits <= 0 || !stripeConfigured()) return;
  await getStripe().billing.meterEvents.create({
    event_name: OVERAGE_METER_EVENT_NAME,
    payload: { stripe_customer_id: customerId, value: String(Math.round(credits)) },
    identifier,
  });
}

// ----------------------------------------------------------------------------
// Webhooks
// ----------------------------------------------------------------------------

/** The tier on a subscription = its licensed (non-metered) item's lookup key. */
export function tierFromSubscription(sub: Stripe.Subscription): ProTier | undefined {
  for (const item of sub.items.data) {
    const t = tierFromLookupKey(item.price.lookup_key);
    if (t) return t;
  }
  return undefined;
}

function periodEndIso(sub: Stripe.Subscription): string | null {
  // API 2025+: period lives on items; older payloads carry it on the subscription.
  const itemEnd = sub.items.data[0]?.current_period_end;
  const legacy = (sub as unknown as { current_period_end?: number }).current_period_end;
  const end = itemEnd ?? legacy;
  return end ? new Date(end * 1000).toISOString() : null;
}

function customerIdOf(c: string | Stripe.Customer | Stripe.DeletedCustomer | null): string | null {
  if (!c) return null;
  return typeof c === "string" ? c : c.id;
}

async function userForCustomer(customerId: string | null, fallbackUserId?: string | null): Promise<DbUser | null> {
  if (customerId) {
    const u = await db.getUserByStripeCustomerId(customerId);
    if (u) return u;
  }
  if (fallbackUserId) {
    const u = await db.getUserById(fallbackUserId);
    if (u && customerId && !u.stripeCustomerId) await db.setStripeCustomerId(u.id, customerId);
    return u ? { ...u, stripeCustomerId: u.stripeCustomerId ?? customerId } : null;
  }
  return null;
}

const ACTIVE = new Set(["active", "trialing", "past_due"]);

export async function syncSubscription(sub: Stripe.Subscription): Promise<DbUser | null> {
  const user = await userForCustomer(customerIdOf(sub.customer), sub.metadata?.webcrawl_user_id);
  if (!user) return null;
  if (user.plan === "enterprise") return user;
  const tier = tierFromSubscription(sub);
  // past_due keeps Pro (Stripe retries payment) but overage pauses (plans.overageEnabled).
  if (tier && ACTIVE.has(sub.status)) {
    return db.applySubscription(user.id, {
      plan: "pro",
      creditsLimit: tier.includedCredits,
      proTier: tier.id,
      stripeSubscriptionId: sub.id,
      subscriptionStatus: sub.status,
      currentPeriodEnd: periodEndIso(sub),
    });
  }
  return db.applySubscription(user.id, {
    plan: "free",
    creditsLimit: FREE_MONTHLY_CREDITS,
    proTier: null,
    stripeSubscriptionId: null,
    subscriptionStatus: sub.status,
    currentPeriodEnd: null,
  });
}

/** End of the service period an invoice paid for (= next renewal). */
function invoicePeriodEnd(inv: Stripe.Invoice): string | null {
  const end = inv.lines?.data?.find((l) => l.period?.end)?.period?.end;
  return end ? new Date(end * 1000).toISOString() : null;
}

/** Pro → Free transitions: paused gets its own email, everything else is a downgrade. */
async function notifyPlanChange(before: DbUser, after: DbUser, sub: Stripe.Subscription, eventId: string): Promise<void> {
  if (before.plan !== "pro" || after.plan !== "free") return;
  if (sub.status === "paused") {
    // A subscription can pause more than once; each pause is its own event.
    await sendBillingEmail(after, { kind: "subscription_paused" }, eventId);
    return;
  }
  const why = sub.cancellation_details?.reason;
  const reason = sub.status === "unpaid" || why === "payment_failed" ? "unpaid" : why === "cancellation_requested" ? "canceled" : "other";
  await sendBillingEmail(after, { kind: "downgraded", reason }, sub.id);
}

/**
 * Daily job: email Pro subscribers whose plan renews in the next 24-48 hours
 * (a once-a-day run catches each renewal exactly once). Skips subscriptions
 * set to cancel at period end.
 */
export async function sendRenewalReminders(now = new Date()): Promise<{ checked: number; sent: number }> {
  const from = new Date(now.getTime() + 24 * 3600_000).toISOString();
  const to = new Date(now.getTime() + 48 * 3600_000).toISOString();
  const users = await db.listProUsersRenewingBetween(from, to);
  let sent = 0;
  for (const u of users) {
    const tier = getProTier(u.proTier);
    if (!tier || !u.currentPeriodEnd) continue;
    if (stripeConfigured() && u.stripeSubscriptionId) {
      try {
        const sub = await getStripe().subscriptions.retrieve(u.stripeSubscriptionId);
        if (sub.cancel_at_period_end || sub.cancel_at || !ACTIVE.has(sub.status)) continue;
      } catch (err) {
        console.error("[billing-email] renewal check failed", { error: (err as Error).message });
        continue;
      }
    }
    const r = await sendBillingEmail(
      u,
      {
        kind: "renewal_reminder",
        priceCents: tier.priceCents,
        includedCredits: tier.includedCredits,
        renewsAt: u.currentPeriodEnd,
        overageUsed: u.overageUsed,
      },
      u.currentPeriodEnd
    );
    if (r === "sent") sent++;
  }
  return { checked: users.length, sent };
}

export function constructWebhookEvent(rawBody: Buffer | string, signature: string | undefined): Stripe.Event {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  if (!signature) throw new Error("Missing Stripe-Signature header");
  return getStripe().webhooks.constructEvent(rawBody, signature, secret);
}

/**
 * Apply one verified event. Idempotent per event id via stripe_events; a
 * failure releases the claim so Stripe's retry reprocesses it.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<{ handled: boolean; duplicate?: boolean }> {
  if (!(await db.claimStripeEvent(event.id, event.type))) return { handled: true, duplicate: true };
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode === "subscription" && s.subscription) {
          const subId = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
          const sub = await getStripe().subscriptions.retrieve(subId);
          if (!sub.metadata?.webcrawl_user_id && s.client_reference_id) {
            sub.metadata = { ...sub.metadata, webcrawl_user_id: s.client_reference_id };
          }
          const found = s.client_reference_id ? await db.getUserById(s.client_reference_id) : null;
          const before = found ? { ...found } : null;
          let user = await syncSubscription(sub);
          // Fresh upgrade from Free: start the paid period with a clean slate.
          if (user && before?.plan !== "pro") user = (await db.resetBillingPeriod(user.id, "Pro subscription started")) ?? user;
          const email = user?.plan === "pro" ? purchaseEmailFor(user) : null;
          if (user && email) await sendBillingEmail(user, email, sub.id);
        }
        return { handled: true };
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed": {
        const sub = event.data.object;
        // Copy: the memory store hands back the live object that sync mutates.
        const found = await userForCustomer(customerIdOf(sub.customer), sub.metadata?.webcrawl_user_id);
        const before = found ? { ...found } : null;
        const after = await syncSubscription(sub);
        if (before && after) await notifyPlanChange(before, after, sub, event.id);
        return { handled: true };
      }
      case "invoice.paid": {
        const inv = event.data.object;
        const user = await userForCustomer(customerIdOf(inv.customer));
        if (!user) return { handled: true };
        const retried = (inv.attempt_count ?? 1) > 1;
        // Renewal = new period: reset counters. First invoice is handled by checkout.
        if (inv.billing_reason === "subscription_cycle") {
          const fresh = (await db.resetBillingPeriod(user.id, "Pro billing period renewed")) ?? user;
          if (!retried) {
            await sendBillingEmail(
              fresh,
              {
                kind: "renewal_succeeded",
                amountPaidCents: inv.amount_paid,
                includedCredits: fresh.creditsLimit,
                nextRenewalAt: invoicePeriodEnd(inv) ?? fresh.currentPeriodEnd,
                invoiceUrl: inv.hosted_invoice_url,
              },
              inv.id ?? event.id
            );
          }
        }
        // Paid after one or more failed attempts: confirm it's resolved.
        if (retried) {
          await sendBillingEmail(
            user,
            { kind: "payment_recovered", amountPaidCents: inv.amount_paid, invoiceUrl: inv.hosted_invoice_url },
            inv.id ?? event.id
          );
        }
        return { handled: true };
      }
      case "invoice.payment_failed": {
        const inv = event.data.object;
        // A failed first payment happens inside Checkout, where the user sees it.
        if (inv.billing_reason === "subscription_create") return { handled: true };
        const user = await userForCustomer(customerIdOf(inv.customer));
        if (!user) return { handled: true };
        const attempt = Math.max(1, inv.attempt_count ?? 1);
        await sendBillingEmail(
          user,
          {
            kind: "payment_failed",
            amountDueCents: inv.amount_due,
            attempt,
            nextAttemptAt: inv.next_payment_attempt ? new Date(inv.next_payment_attempt * 1000).toISOString() : null,
            invoiceUrl: inv.hosted_invoice_url,
          },
          `${inv.id ?? event.id}:${attempt}`
        );
        return { handled: true };
      }
      default:
        return { handled: false };
    }
  } catch (err) {
    await db.releaseStripeEvent(event.id);
    throw err;
  }
}
