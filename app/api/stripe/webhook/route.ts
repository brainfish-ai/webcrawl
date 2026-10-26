import { constructWebhookEvent, handleStripeEvent } from "../../../../src/billing/stripe.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook. Lives outside the catch-all bridge because signature
 * verification needs the exact raw body bytes.
 */
export async function POST(req: Request): Promise<Response> {
  const raw = Buffer.from(await req.arrayBuffer());
  let event;
  try {
    event = constructWebhookEvent(raw, req.headers.get("stripe-signature") ?? undefined);
  } catch (err) {
    return Response.json({ error: `Webhook signature verification failed: ${(err as Error).message}` }, { status: 400 });
  }
  try {
    const result = await handleStripeEvent(event);
    return Response.json({ received: true, ...result });
  } catch (err) {
    console.error("[stripe-webhook] handler failed", { eventId: event.id, type: event.type, error: (err as Error).message });
    // 500 makes Stripe retry; the event claim was released.
    return Response.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
