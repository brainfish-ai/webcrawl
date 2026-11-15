/**
 * Billing emails: purchase, renewal reminder/success, overage thresholds,
 * failed payments and retries, recovery, pause and downgrade.
 *
 * Every send is claimed in billing_emails first (user + kind + dedupe key),
 * so webhook redelivery, concurrent requests and the daily cron each send a
 * given email at most once. A failed send releases the claim for a retry.
 */
import { mailer, type SendMailOptions, type SendMailResult } from "../auth/mailer.js";
import { db, type DbUser } from "../db/index.js";
import {
  FREE_MONTHLY_CREDITS,
  OVERAGE_CENTS_PER_CREDIT,
  effectiveOverageCap,
  getProTier,
  overageEnabled,
} from "./plans.js";

export type BillingEmail =
  | { kind: "purchase_confirmed"; priceCents: number; includedCredits: number; renewsAt: string | null; overageCap: number }
  | { kind: "renewal_reminder"; priceCents: number; includedCredits: number; renewsAt: string; overageUsed: number }
  | { kind: "renewal_succeeded"; amountPaidCents: number; includedCredits: number; nextRenewalAt: string | null; invoiceUrl?: string | null }
  | { kind: "overage_started"; includedCredits: number; overageCap: number; resetsAt: string | null }
  | { kind: "overage_80"; overageUsed: number; overageCap: number; resetsAt: string | null }
  | { kind: "overage_cap_reached"; overageUsed: number; overageCap: number; resetsAt: string | null }
  | { kind: "payment_failed"; amountDueCents: number; attempt: number; nextAttemptAt: string | null; invoiceUrl?: string | null }
  | { kind: "payment_recovered"; amountPaidCents: number; invoiceUrl?: string | null }
  | { kind: "subscription_paused" }
  | { kind: "downgraded"; reason: "canceled" | "unpaid" | "other" };

export type BillingEmailKind = BillingEmail["kind"];

// ----------------------------------------------------------------------------
// Formatting
// ----------------------------------------------------------------------------

export function usd(cents: number): string {
  const v = Math.max(0, cents) / 100;
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

const n = (x: number) => Math.round(x).toLocaleString("en-US");

function day(iso: string | null | undefined): string {
  if (!iso) return "the start of your next billing period";
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Overage credits in cents ($2 per 1,000 credits). */
export function overageCents(credits: number): number {
  return Math.round(credits * Number(OVERAGE_CENTS_PER_CREDIT));
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function origin(): string {
  return (process.env.WEBCRAWL_PUBLIC_URL || "https://webcrawl.app").replace(/\/+$/, "");
}

// ----------------------------------------------------------------------------
// Templates
// ----------------------------------------------------------------------------

interface Content {
  subject: string;
  previewText: string;
  headline: string;
  paragraphs: string[];
  rows?: [string, string][];
  cta: { label: string; url: string };
  note?: string;
  tone?: "default" | "warn";
}

function content(e: BillingEmail): Content {
  const billing = `${origin()}/app/billing`;
  switch (e.kind) {
    case "purchase_confirmed":
      return {
        subject: "Welcome to Webcrawl Pro",
        previewText: `${n(e.includedCredits)} credits a month are ready to use.`,
        headline: "You're on Pro",
        paragraphs: [
          `Thanks for upgrading. Your ${n(e.includedCredits)} monthly credits are available now, and your API keys keep working as before.`,
          e.overageCap > 0
            ? `If you use more than your included credits, requests keep working. Extra credits cost $2 per 1,000 and appear on your next invoice.`
            : `Extra usage is off, so requests stop when your included credits run out.`,
        ],
        rows: [
          ["Plan", `Pro · ${usd(e.priceCents)}/month`],
          ["Included credits", `${n(e.includedCredits)} per month`],
          ["Extra usage cap", e.overageCap > 0 ? `${n(e.overageCap)} credits (up to ${usd(overageCents(e.overageCap))})` : "Off"],
          ["Renews", day(e.renewsAt)],
        ],
        cta: { label: "Open billing", url: billing },
        note: "You can change your plan, update your card or download invoices in Billing at any time.",
      };
    case "renewal_reminder": {
      const extra = overageCents(e.overageUsed);
      return {
        subject: "Your Webcrawl Pro plan renews tomorrow",
        previewText: `We'll charge ${usd(e.priceCents + extra)} on ${day(e.renewsAt)}.`,
        headline: "Your plan renews tomorrow",
        paragraphs: [
          `On ${day(e.renewsAt)} we'll charge ${usd(e.priceCents)} for another month of Pro${
            extra > 0 ? `, plus ${usd(extra)} for extra usage this period` : ""
          }. You'll get ${n(e.includedCredits)} fresh credits.`,
        ],
        rows: [
          ["Plan", `Pro · ${usd(e.priceCents)}/month`],
          ["Extra usage this period", e.overageUsed > 0 ? `${n(e.overageUsed)} credits (${usd(extra)})` : "None"],
          ["Estimated total", usd(e.priceCents + extra)],
        ],
        cta: { label: "Review billing", url: billing },
        note: "To change tier or cancel, do it in Billing before the renewal date. Final amounts appear on your invoice.",
      };
    }
    case "renewal_succeeded":
      return {
        subject: `Pro renewed: ${n(e.includedCredits)} fresh credits`,
        previewText: `Payment of ${usd(e.amountPaidCents)} received. Your credits are reset.`,
        headline: "Your plan renewed",
        paragraphs: [
          `We received ${usd(e.amountPaidCents)}. Your ${n(e.includedCredits)} included credits are reset, and extra usage starts from zero.`,
        ],
        rows: [
          ["Amount paid", usd(e.amountPaidCents)],
          ["Included credits", n(e.includedCredits)],
          ["Next renewal", day(e.nextRenewalAt)],
        ],
        cta: e.invoiceUrl ? { label: "View invoice", url: e.invoiceUrl } : { label: "Open billing", url: billing },
      };
    case "overage_started":
      return {
        subject: "You've used your included credits",
        previewText: "Requests keep working. Extra credits cost $2 per 1,000.",
        headline: "Extra usage has started",
        paragraphs: [
          `You've used all ${n(e.includedCredits)} included credits this period. Requests keep working; extra credits cost $2 per 1,000 and appear on your next invoice.`,
          `Your cap is ${n(e.overageCap)} extra credits (up to ${usd(overageCents(e.overageCap))}). Requests stop if you reach it.`,
        ],
        rows: [
          ["Extra usage cap", `${n(e.overageCap)} credits`],
          ["Credits reset", day(e.resetsAt)],
        ],
        cta: { label: "Adjust cap", url: billing },
      };
    case "overage_80":
      return {
        subject: "You've used 80% of your extra usage cap",
        previewText: `${n(e.overageUsed)} of ${n(e.overageCap)} extra credits used.`,
        headline: "Close to your extra usage cap",
        paragraphs: [
          `You've used ${n(e.overageUsed)} of ${n(e.overageCap)} extra credits this period (${usd(overageCents(e.overageUsed))} so far).`,
          `When you reach the cap, requests stop until ${day(e.resetsAt)}. To avoid that, raise the cap or move to a larger plan.`,
        ],
        rows: [
          ["Extra credits used", `${n(e.overageUsed)} / ${n(e.overageCap)}`],
          ["Credits reset", day(e.resetsAt)],
        ],
        cta: { label: "Raise cap", url: billing },
        tone: "warn",
      };
    case "overage_cap_reached": {
      const off = e.overageCap <= 0;
      return {
        subject: off ? "Requests paused: included credits used up" : "Requests paused: extra usage cap reached",
        previewText: off ? "Turn on extra usage to keep going." : "Raise your cap to keep going.",
        headline: off ? "You've used your included credits" : "You've reached your extra usage cap",
        paragraphs: [
          off
            ? `You've used all your included credits and extra usage is off, so requests that need credits are blocked.`
            : `You've used ${n(e.overageUsed)} of ${n(e.overageCap)} extra credits, so requests that need credits are blocked.`,
          `They start working again on ${day(e.resetsAt)}, or right away if you ${off ? "turn on extra usage" : "raise your cap"}.`,
        ],
        rows: [["Credits reset", day(e.resetsAt)]],
        cta: { label: off ? "Turn on extra usage" : "Raise cap", url: billing },
        tone: "warn",
      };
    }
    case "payment_failed": {
      const first = e.attempt <= 1;
      const final = !e.nextAttemptAt;
      return {
        subject: final
          ? "Action needed: final payment attempt failed"
          : first
            ? "Payment failed for Webcrawl Pro"
            : "Payment retry failed for Webcrawl Pro",
        previewText: final ? "Update your card to keep Pro." : `We'll try again on ${day(e.nextAttemptAt)}.`,
        headline: final ? "We couldn't collect your payment" : first ? "Your payment didn't go through" : "Payment retry failed",
        paragraphs: [
          `We couldn't charge ${usd(e.amountDueCents)} for your Webcrawl Pro plan${first ? "" : ` (attempt ${e.attempt})`}.`,
          final
            ? `That was the last automatic retry. Update your card or pay the invoice now to keep Pro; otherwise your account moves to Free.`
            : `We'll try again automatically on ${day(e.nextAttemptAt)}. Your included credits still work, but extra usage is paused until payment succeeds.`,
        ],
        rows: [
          ["Amount due", usd(e.amountDueCents)],
          ["Next attempt", final ? "None" : day(e.nextAttemptAt)],
        ],
        cta: e.invoiceUrl ? { label: "Pay invoice", url: e.invoiceUrl } : { label: "Update payment method", url: billing },
        note: e.invoiceUrl ? `Or update your card in Billing: ${billing}` : undefined,
        tone: "warn",
      };
    }
    case "payment_recovered":
      return {
        subject: "Payment received, you're all set",
        previewText: `${usd(e.amountPaidCents)} went through. Extra usage is back on.`,
        headline: "Payment received",
        paragraphs: [`Thanks, ${usd(e.amountPaidCents)} went through. Your Pro plan is in good standing and extra usage is back on.`],
        cta: e.invoiceUrl ? { label: "View invoice", url: e.invoiceUrl } : { label: "Open billing", url: billing },
      };
    case "subscription_paused":
      return {
        subject: "Your Webcrawl Pro plan is paused",
        previewText: `You're on Free limits (${n(FREE_MONTHLY_CREDITS)} credits a month) until you resume.`,
        headline: "Your Pro plan is paused",
        paragraphs: [
          `While paused, your account has Free limits: ${n(FREE_MONTHLY_CREDITS)} credits a month and no extra usage. Your API keys, monitors and history are untouched.`,
          `Resume any time from Billing to get your Pro credits back.`,
        ],
        cta: { label: "Resume Pro", url: billing },
        tone: "warn",
      };
    case "downgraded":
      return {
        subject: "Your Webcrawl account is now on Free",
        previewText: `You have ${n(FREE_MONTHLY_CREDITS)} credits a month. Upgrade any time.`,
        headline: "You're now on Free",
        paragraphs: [
          e.reason === "unpaid"
            ? `We couldn't collect payment after several attempts, so your Pro subscription has ended.`
            : `Your Pro subscription has ended.`,
          `Your account now has ${n(FREE_MONTHLY_CREDITS)} credits a month. Your API keys, monitors and history are untouched, and you can upgrade again whenever you need more.`,
        ],
        cta: { label: "Upgrade to Pro", url: billing },
      };
  }
}

export function renderBillingEmail(e: BillingEmail): Pick<SendMailOptions, "subject" | "previewText" | "text" | "html"> {
  const c = content(e);
  const home = origin();
  const text = [
    c.headline,
    "",
    ...c.paragraphs.flatMap((p) => [p, ""]),
    ...(c.rows?.length ? [...c.rows.map(([k, v]) => `${k}: ${v}`), ""] : []),
    `${c.cta.label}: ${c.cta.url}`,
    ...(c.note ? ["", c.note] : []),
    "",
    `WebCrawl by Brainfish · ${home}`,
  ].join("\n");

  const ink = "#1b1631";
  const ink2 = "#4a4460";
  const ink3 = "#5e5873";
  const line = "#e2ddd5";
  const violet = "#6236e8";
  const warn = "#b4481b";
  const ground = "#fbfaf8";
  const sans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const accent = c.tone === "warn" ? warn : violet;

  const paras = c.paragraphs
    .map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.55;color:${ink2};">${esc(p)}</p>`)
    .join("");
  const rows = c.rows?.length
    ? `<tr><td style="padding:4px 28px 8px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid ${line};border-radius:10px;">${c.rows
        .map(
          ([k, v], i) =>
            `<tr><td style="padding:10px 14px;font-family:${sans};font-size:13px;color:${ink3};${i ? `border-top:1px solid ${line};` : ""}">${esc(k)}</td><td align="right" style="padding:10px 14px;font-family:${sans};font-size:13px;font-weight:600;color:${ink};${i ? `border-top:1px solid ${line};` : ""}">${esc(v)}</td></tr>`
        )
        .join("")}</table></td></tr>`
    : "";
  const note = c.note
    ? `<tr><td style="padding:0 28px 28px;font-family:${sans};font-size:13px;line-height:1.55;color:${ink3};">${esc(c.note)}</td></tr>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${esc(c.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:${ground};-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(c.previewText)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${ground};">
      <tr>
        <td align="center" style="padding:40px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:480px;">
            <tr>
              <td style="padding:0 4px 16px;font-family:${sans};font-size:15px;font-weight:700;letter-spacing:-0.01em;color:${ink};">
                <a href="${home}" style="color:${ink};text-decoration:none;">Webcrawl</a>
              </td>
            </tr>
            <tr>
              <td style="background:#ffffff;border:1px solid ${line};border-top:3px solid ${accent};border-radius:14px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="padding:28px 28px 4px;font-family:${sans};">
                      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-0.015em;color:${ink};">${esc(c.headline)}</h1>
                      ${paras}
                    </td>
                  </tr>
                  ${rows}
                  <tr>
                    <td style="padding:12px 28px 24px;">
                      <a href="${esc(c.cta.url)}" style="display:inline-block;background:${accent};color:#ffffff;font-family:${sans};font-size:14px;font-weight:600;text-decoration:none;padding:11px 18px;border-radius:8px;">${esc(c.cta.label)}</a>
                    </td>
                  </tr>
                  ${note}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 4px 0;font-family:${sans};font-size:12px;line-height:1.5;color:${ink3};">
                You're getting this because you have a Webcrawl account. Billing emails can't be turned off.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject: c.subject, previewText: c.previewText, text, html };
}

// ----------------------------------------------------------------------------
// Sending
// ----------------------------------------------------------------------------

type Transport = (opts: SendMailOptions) => Promise<SendMailResult>;
let transport: Transport = (opts) => mailer.sendMail(opts);

/** Tests swap the transport to capture mail instead of hitting Resend. */
export function setBillingEmailTransportForTests(t: Transport | null): void {
  transport = t ?? ((opts) => mailer.sendMail(opts));
}

/**
 * Send one billing email at most once per (user, kind, key). Never throws:
 * a billing state change must not fail because email is down.
 */
export async function sendBillingEmail(
  user: Pick<DbUser, "id" | "email">,
  email: BillingEmail,
  dedupeKey: string
): Promise<"sent" | "duplicate" | "failed"> {
  try {
    if (!(await db.claimBillingEmail(user.id, email.kind, dedupeKey))) return "duplicate";
  } catch (err) {
    console.error("[billing-email] claim failed", { kind: email.kind, error: (err as Error).message });
    return "failed";
  }
  try {
    const result = await transport({ to: user.email, ...renderBillingEmail(email) });
    if (result.sent) return "sent";
    throw new Error(`transport ${result.transport} did not send`);
  } catch (err) {
    await db.releaseBillingEmail(user.id, email.kind, dedupeKey).catch(() => {});
    console.error("[billing-email] send failed", { kind: email.kind, error: (err as Error).message });
    return "failed";
  }
}

// ----------------------------------------------------------------------------
// Overage thresholds
// ----------------------------------------------------------------------------

export type OverageLevel = "overage_started" | "overage_80" | "overage_cap_reached";

/**
 * Thresholds a single charge moved through, lowest first. `prev`/`now` are
 * overage credits used before/after the charge.
 */
export function overageThresholdsCrossed(prev: number, now: number, cap: number): OverageLevel[] {
  if (cap <= 0 || now <= prev) return [];
  const out: OverageLevel[] = [];
  if (prev <= 0 && now > 0) out.push("overage_started");
  const eighty = Math.ceil(cap * 0.8);
  if (prev < eighty && now >= eighty && now < cap) out.push("overage_80");
  if (prev < cap && now >= cap) out.push("overage_cap_reached");
  return out;
}

/** Overage emails are once per billing period. */
function periodKey(u: DbUser): string {
  return u.currentPeriodEnd || u.billingCycleAnchor;
}

function overageEmail(level: OverageLevel, u: DbUser, cap: number): BillingEmail {
  const resetsAt = u.currentPeriodEnd;
  if (level === "overage_started") return { kind: level, includedCredits: u.creditsLimit, overageCap: cap, resetsAt };
  return { kind: level, overageUsed: u.overageUsed, overageCap: cap, resetsAt };
}

/**
 * After a charge that included overage: email the most severe threshold it
 * crossed, and mark the lower ones as done so they don't arrive out of order.
 */
export async function notifyOverageCharge(userId: string, overageCharged: number): Promise<void> {
  if (overageCharged <= 0) return;
  const u = await db.getUserById(userId);
  if (!u || u.plan !== "pro") return;
  const cap = effectiveOverageCap(u);
  const crossed = overageThresholdsCrossed(u.overageUsed - overageCharged, u.overageUsed, cap);
  if (!crossed.length) return;
  const top = crossed[crossed.length - 1];
  const key = periodKey(u);
  for (const lower of crossed.slice(0, -1)) await db.claimBillingEmail(u.id, lower, key).catch(() => false);
  await sendBillingEmail(u, overageEmail(top, u, cap), key);
}

/**
 * A Pro request was blocked at the limit (cap reached, or extra usage off).
 * Not sent while payment is failing: that case has its own email.
 */
export async function notifyLimitBlocked(u: DbUser): Promise<void> {
  if (u.plan !== "pro" || !overageEnabled(u)) return;
  const cap = effectiveOverageCap(u);
  await sendBillingEmail(u, overageEmail("overage_cap_reached", u, cap), periodKey(u));
}

/** Purchase email body for a user's current tier. */
export function purchaseEmailFor(u: DbUser): BillingEmail | null {
  const tier = getProTier(u.proTier);
  if (!tier) return null;
  return {
    kind: "purchase_confirmed",
    priceCents: tier.priceCents,
    includedCredits: tier.includedCredits,
    renewsAt: u.currentPeriodEnd,
    overageCap: effectiveOverageCap(u),
  };
}
