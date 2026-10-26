import { sendRenewalReminders } from "../../../../src/billing/stripe.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daily Vercel Cron: "your plan renews tomorrow" emails. Vercel sends
 * `Authorization: Bearer $CRON_SECRET`; anything else is rejected.
 */
export async function GET(req: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await sendRenewalReminders();
    return Response.json({ ok: true, ...result });
  } catch (err) {
    console.error("[cron] renewal reminders failed", { error: (err as Error).message });
    return Response.json({ error: "Renewal reminders failed" }, { status: 500 });
  }
}
