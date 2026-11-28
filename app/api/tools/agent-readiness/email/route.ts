import { Mailer } from "../../../../../src/auth/mailer";
import { captureProductEvent } from "../../../../../src/posthog-analytics";
import {
  parseAgentReadinessEmailBody,
  renderAgentReadinessEmail,
} from "../../../../../src/tools/agent-readiness-email";
import { gateToolsRequest, json } from "../../../../../src/tools/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Emails a short agent-readiness report (score + link) to the address the visitor typed. */
export async function POST(req: Request): Promise<Response> {
  // Only the widget on our own pages may send mail (stops scripted relaying).
  if (req.headers.get("sec-fetch-site") !== "same-origin" || !req.headers.get("x-webcrawl-fp")) {
    return json({ success: false, error: "Send the report from the Agent Readiness Checker page." }, 403);
  }
  const gate = gateToolsRequest(req, "agent-readiness-email");
  if (!gate.ok) return gate.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ success: false, error: "Send a JSON body." }, 400);
  }
  const parsed = parseAgentReadinessEmailBody(body);
  if (!parsed.ok) return json({ success: false, error: parsed.error }, 400);

  const rawOrigin = (process.env.WEBCRAWL_PUBLIC_URL || new URL(req.url).origin).replace(/\/+$/, "");
  const origin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawOrigin)
    ? "https://webcrawl.app"
    : rawOrigin;
  const mail = renderAgentReadinessEmail(parsed.value, origin);
  const result = await new Mailer().sendMail({
    to: parsed.value.email,
    subject: mail.subject,
    previewText: mail.previewText,
    text: mail.text,
    html: mail.html,
  });

  captureProductEvent(gate.fingerprint || gate.ip, "agent_readiness_report_emailed", {
    site: parsed.value.targetUrl,
    score: parsed.value.score,
    sent: result.sent,
    transport: result.transport,
    email_domain: parsed.value.email.split("@")[1]?.toLowerCase() ?? null,
  });

  if (!result.sent) {
    return json({ success: false, error: "We couldn't send the email. Please try again in a minute." }, 502);
  }
  return json({ success: true, transport: result.transport });
}
