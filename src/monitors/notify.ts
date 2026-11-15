import { mailer } from "../auth/mailer.js";
import type { DbWebMonitor } from "../db/schema.js";
import { assertSafeUrl } from "../engine/safe-url.js";
import type { MonitorCheckResult } from "./runner.js";

function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c]!,
  );
}

function origin(): string {
  return (process.env.WEBCRAWL_PUBLIC_URL || "https://webcrawl.app").replace(/\/+$/, "");
}

export interface MonitorNotificationOutcome {
  emailSent: boolean;
  emailTo?: string;
  webhookStatus?: number;
  summary: string;
}

export function renderMonitorAlertEmail(
  monitor: DbWebMonitor,
  checkResult: MonitorCheckResult,
): { subject: string; previewText: string; text: string; html: string } {
  const monitorUrl = `${origin()}/app/monitor`;
  const label = monitor.name || monitor.url;
  const condSummary = checkResult.conditionResult?.summary;
  const headline = condSummary
    ? `Condition matched on ${label}`
    : `Change detected on ${label}`;
  const subject = `[Webcrawl Watch] ${headline}`;
  const previewText = checkResult.diffSummary || headline;

  const rows: [string, string][] = [
    ["Watch", label],
    [
      "Scope",
      monitor.mode === "site"
        ? `Whole website (${monitor.url} · up to ${monitor.maxPages} pages)`
        : monitor.mode === "urls"
          ? `${monitor.urls.length} URLs`
          : monitor.url,
    ],
  ];
  if (monitor.watchFor) {
    rows.push(["Watching for", monitor.watchFor]);
  }
  if (checkResult.conditionResult) {
    rows.push(["Trigger condition", checkResult.conditionResult.jev]);
    rows.push(["Evaluation", checkResult.conditionResult.summary]);
  }
  if (checkResult.diffSummary) {
    rows.push(["Summary", checkResult.diffSummary]);
  }
  if (checkResult.addedUrls.length > 0) {
    rows.push(["New URLs found", checkResult.addedUrls.slice(0, 5).join(", ")]);
  }
  if (checkResult.removedUrls.length > 0) {
    rows.push(["Removed URLs", checkResult.removedUrls.slice(0, 5).join(", ")]);
  }

  const textLines = [
    headline,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Inspect full snapshot & diffs: ${monitorUrl}`,
  ];

  const rowsHtml = rows
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:8px 0;font-size:13px;color:#6e6882;border-bottom:1px solid #ece8e1;width:140px;vertical-align:top;">${esc(k)}</td>
        <td style="padding:8px 0;font-size:13px;color:#1b1631;font-weight:500;border-bottom:1px solid #ece8e1;">${esc(v)}</td>
      </tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#fbfaf8;color:#1b1631;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbfaf8;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e2ddd5;border-radius:12px;padding:28px;">
            <tr>
              <td style="font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#6236e8;padding-bottom:8px;">
                Webcrawl Monitor Alert
              </td>
            </tr>
            <tr>
              <td style="font-size:20px;font-weight:600;color:#1b1631;padding-bottom:12px;">
                ${esc(headline)}
              </td>
            </tr>
            <tr>
              <td style="font-size:14px;line-height:1.55;color:#4a4460;padding-bottom:16px;">
                Your scheduled watch triggered at ${esc(new Date(checkResult.checkedAt).toUTCString())}.
              </td>
            </tr>
            <tr>
              <td>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #ece8e1;margin-bottom:20px;">
                  ${rowsHtml}
                </table>
              </td>
            </tr>
            <tr>
              <td>
                <a href="${esc(monitorUrl)}" style="display:inline-block;background:#6236e8;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">
                  Inspect watch in Webcrawl
                </a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    subject,
    previewText,
    text: textLines.join("\n"),
    html,
  };
}

/**
 * Dispatches Email + Webhook notifications when a monitor check triggers.
 */
export async function sendMonitorNotifications(params: {
  monitor: DbWebMonitor;
  userEmail?: string | null;
  userWebhookUrl?: string | null;
  checkResult: MonitorCheckResult;
}): Promise<MonitorNotificationOutcome> {
  const { monitor, userEmail, userWebhookUrl, checkResult } = params;
  const parts: string[] = [];
  let emailSent = false;
  let emailTo: string | undefined;
  let webhookStatus: number | undefined;

  // 1. Email notification (if notifyEmail is set and not explicitly "off" / "none")
  const rawRecipient =
    monitor.notifyEmail !== null && monitor.notifyEmail !== undefined
      ? monitor.notifyEmail.trim()
      : (userEmail || "").trim();
  const recipient =
    rawRecipient && rawRecipient.toLowerCase() !== "off" && rawRecipient.toLowerCase() !== "none"
      ? rawRecipient
      : "";

  if (recipient && recipient.includes("@")) {
    try {
      const rendered = renderMonitorAlertEmail(monitor, checkResult);
      const monitorFrom =
        process.env.RESEND_MONITOR_FROM_EMAIL || "WebCrawl Agent <agent@webcrawl.app>";
      const res = await mailer.sendMail({
        to: recipient,
        from: monitorFrom,
        ...rendered,
      });
      emailSent = res.sent;
      emailTo = recipient;
      parts.push(res.sent ? `Emailed ${recipient}` : `Email queued (${recipient})`);
    } catch (err) {
      parts.push(`Email failed (${(err as Error).message.slice(0, 60)})`);
    }
  }

  // 2. Webhook notification (per-watch webhookUrl or account fallback)
  const targetWebhook = (monitor.webhookUrl || userWebhookUrl || "").trim();
  if (targetWebhook) {
    try {
      await assertSafeUrl(targetWebhook);
      const payload = {
        event: "monitor.triggered",
        triggeredAt: checkResult.checkedAt,
        monitor: {
          id: monitor.id,
          name: monitor.name,
          mode: monitor.mode,
          url: monitor.url,
          urls: monitor.urls,
          watchFor: monitor.watchFor,
          condition: monitor.condition,
          intervalMinutes: monitor.intervalMinutes,
        },
        conditionResult: checkResult.conditionResult,
        diffSummary: checkResult.diffSummary,
        changedUrls: checkResult.changedUrls,
        addedUrls: checkResult.addedUrls,
        removedUrls: checkResult.removedUrls,
        targets: checkResult.targetSnapshots,
      };
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      try {
        const resp = await fetch(targetWebhook, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "user-agent": "Webcrawl-Monitor-Webhook/1.0",
            "x-webcrawl-event": "monitor.triggered",
            "x-webcrawl-monitor-id": monitor.id,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        webhookStatus = resp.status;
        parts.push(`Webhook ${resp.status}`);
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      parts.push(`Webhook error (${(err as Error).message.slice(0, 60)})`);
    }
  }

  return {
    emailSent,
    emailTo,
    webhookStatus,
    summary: parts.length > 0 ? parts.join(" · ") : "In-app alert recorded",
  };
}
