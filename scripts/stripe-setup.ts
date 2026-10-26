/**
 * Creates (or finds) the Stripe objects for webcrawl Pro. Safe to re-run:
 * prices are matched by lookup_key, the meter by event_name, the product by metadata.
 *
 *   STRIPE_SECRET_KEY=sk_test_... npx tsx scripts/stripe-setup.ts
 */
import Stripe from "stripe";
import {
  OVERAGE_CENTS_PER_CREDIT,
  OVERAGE_METER_EVENT_NAME,
  OVERAGE_PRICE_LOOKUP_KEY,
  PORTAL_METADATA_KEY,
  PORTAL_METADATA_VALUE,
  PRO_PRODUCT_NAME,
  PRO_TIERS,
} from "../src/billing/plans.js";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("Set STRIPE_SECRET_KEY (sk_test_... for test mode).");
  process.exit(1);
}
const stripe = new Stripe(key);
const mode = key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "LIVE" : "test";

async function findOrCreateProduct(): Promise<Stripe.Product> {
  const found = await stripe.products.search({
    query: `metadata['webcrawl_product']:'pro' AND active:'true'`,
  });
  if (found.data[0]) return found.data[0];
  return stripe.products.create({
    name: PRO_PRODUCT_NAME,
    description: "Web search, scrape, crawl and parse API with monthly credits.",
    metadata: { webcrawl_product: "pro" },
  });
}

async function findOrCreateMeter(): Promise<Stripe.Billing.Meter> {
  for await (const m of stripe.billing.meters.list({ status: "active", limit: 100 })) {
    if (m.event_name === OVERAGE_METER_EVENT_NAME) return m;
  }
  return stripe.billing.meters.create({
    display_name: "webcrawl overage credits",
    event_name: OVERAGE_METER_EVENT_NAME,
    default_aggregation: { formula: "sum" },
    customer_mapping: { type: "by_id", event_payload_key: "stripe_customer_id" },
    value_settings: { event_payload_key: "value" },
  });
}

async function priceByLookupKey(lookupKey: string): Promise<Stripe.Price | undefined> {
  const res = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  return res.data[0];
}

async function main() {
  console.log(`Stripe mode: ${mode}`);
  const product = await findOrCreateProduct();
  console.log(`product  ${product.id}  ${product.name}`);

  for (const tier of PRO_TIERS) {
    let price = await priceByLookupKey(tier.lookupKey);
    if (!price) {
      price = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        unit_amount: tier.priceCents,
        recurring: { interval: "month" },
        lookup_key: tier.lookupKey,
        nickname: `Pro $${tier.priceCents / 100} (${tier.includedCredits.toLocaleString("en-US")} credits)`,
        metadata: { tier: tier.id, included_credits: String(tier.includedCredits) },
      });
    }
    console.log(`price    ${price.id}  ${tier.lookupKey}  $${tier.priceCents / 100}/mo`);
  }

  const meter = await findOrCreateMeter();
  console.log(`meter    ${meter.id}  ${meter.event_name}`);

  let overage = await priceByLookupKey(OVERAGE_PRICE_LOOKUP_KEY);
  if (!overage) {
    overage = await stripe.prices.create({
      product: product.id,
      currency: "usd",
      unit_amount_decimal: Stripe.Decimal.from(OVERAGE_CENTS_PER_CREDIT),
      recurring: { interval: "month", usage_type: "metered", meter: meter.id },
      lookup_key: OVERAGE_PRICE_LOOKUP_KEY,
      nickname: "Overage ($2 per 1,000 credits)",
      metadata: { kind: "overage" },
    });
  }
  console.log(`price    ${overage.id}  ${OVERAGE_PRICE_LOOKUP_KEY}  ${OVERAGE_CENTS_PER_CREDIT}¢/credit (metered)`);

  // Customer portal: card, invoices, cancel at period end. Plan size changes
  // happen in-app (/v1/billing/change-tier) so the metered item is preserved.
  const portalFeatures: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
    customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end", proration_behavior: "none" },
    subscription_update: { enabled: false },
  };
  // Own configuration, tagged by metadata. Never touch the account default:
  // the Stripe account may be shared with other products.
  let existing: Stripe.BillingPortal.Configuration | undefined;
  for await (const c of stripe.billingPortal.configurations.list({ active: true, limit: 100 })) {
    if (c.metadata?.[PORTAL_METADATA_KEY] === PORTAL_METADATA_VALUE) {
      existing = c;
      break;
    }
  }
  const portal = existing
    ? await stripe.billingPortal.configurations.update(existing.id, { features: portalFeatures })
    : await stripe.billingPortal.configurations.create({
        features: portalFeatures,
        business_profile: { headline: "Manage your webcrawl Pro plan" },
        metadata: { [PORTAL_METADATA_KEY]: PORTAL_METADATA_VALUE },
      });
  console.log(`portal   ${portal.id}  (default=${portal.is_default})`);
  console.log("Done.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
