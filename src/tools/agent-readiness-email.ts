/**
 * "Email report" for the free Agent Readiness Checker. The report body is built from a few
 * validated numbers and a server-generated link, never from free text, so it cannot be used
 * to relay arbitrary content.
 */

export const EMAIL_RE = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,24}$/i;

export type AgentReadinessEmailInput = {
  email: string;
  targetUrl: string;
  score: number;
  level: number;
  levelName: string;
  passed: number;
  failed: number;
  neutral: number;
};

function int(v: unknown, min: number, max: number): number | null {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function parseAgentReadinessEmailBody(
  body: unknown
): { ok: true; value: AgentReadinessEmailInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Send a JSON body." };
  const b = body as Record<string, unknown>;
  const email = typeof b.email === "string" ? b.email.trim() : "";
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email address." };

  let targetUrl: string;
  try {
    const u = new URL(String(b.url ?? ""));
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    targetUrl = u.toString();
  } catch {
    return { ok: false, error: "Missing or invalid scanned URL." };
  }

  const score = int(b.score, 0, 100);
  const level = int(b.level, 0, 10);
  if (score === null || level === null) return { ok: false, error: "Missing score." };
  const levelName =
    typeof b.levelName === "string" ? b.levelName.replace(/[^\p{L}\p{N} .\-·]/gu, "").trim().slice(0, 40) : "";

  return {
    ok: true,
    value: {
      email,
      targetUrl,
      score,
      level,
      levelName: levelName || `Level ${level}`,
      passed: int(b.passed, 0, 999) ?? 0,
      failed: int(b.failed, 0, 999) ?? 0,
      neutral: int(b.neutral, 0, 999) ?? 0,
    },
  };
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function renderAgentReadinessEmail(input: AgentReadinessEmailInput, origin: string) {
  const reportUrl = `${origin}/tools/agent-readiness-checker?url=${encodeURIComponent(input.targetUrl)}&utm_source=email&utm_medium=report`;
  const signupUrl = `${origin}/signup?utm_source=agent-readiness-email`;
  const host = (() => {
    try {
      return new URL(input.targetUrl).hostname;
    } catch {
      return input.targetUrl;
    }
  })();
  const subject = `Agent readiness report for ${host}: ${input.score}/100`;
  const previewText = `Level ${input.level} · ${input.levelName}. ${input.failed} checks to fix.`;
  const text = [
    `AI agent readiness report for ${input.targetUrl}`,
    ``,
    `Score: ${input.score}/100 · Level ${input.level} (${input.levelName})`,
    `${input.passed} passed · ${input.failed} failed · ${input.neutral} neutral`,
    ``,
    `Open the full report (with a copy-paste fix prompt for your coding agent):`,
    reportUrl,
    ``,
    `Give your agents the web with Webcrawl, free: ${signupUrl}`,
    ``,
    `Sent from the free Webcrawl Agent Readiness Checker because someone entered this address.`,
  ].join("\n");

  const ink = "#1b1631";
  const ink2 = "#4a4460";
  const ink3 = "#5e5873";
  const line = "#e2ddd5";
  const ground = "#fbfaf8";
  const lime = "#d8f26a";
  const sans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const tone = input.score >= 80 ? "#2f7d32" : input.score >= 50 ? "#a26100" : "#b3261e";

  const stat = (label: string, value: number) =>
    `<td align="center" style="padding:12px 4px;font-family:${sans};"><div style="font-size:20px;font-weight:700;color:${ink};">${value}</div><div style="font-size:12px;color:${ink3};">${label}</div></td>`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <title>${esc(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:${ground};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(previewText)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${ground};">
      <tr>
        <td align="center" style="padding:40px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;">
            <tr>
              <td style="padding:0 4px 16px;font-family:${sans};font-size:15px;font-weight:700;color:${ink};">
                <a href="${esc(origin)}" style="color:${ink};text-decoration:none;">Webcrawl</a>
              </td>
            </tr>
            <tr>
              <td style="background:#ffffff;border:1px solid ${line};border-radius:14px;padding:28px;font-family:${sans};">
                <div style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${ink3};">Agent readiness report</div>
                <h1 style="margin:6px 0 4px;font-size:20px;line-height:1.3;color:${ink};word-break:break-all;">${esc(host)}</h1>
                <p style="margin:0 0 20px;font-size:14px;color:${ink2};">Level ${input.level} · ${esc(input.levelName)}</p>
                <div style="font-size:48px;line-height:1;font-weight:800;color:${tone};">${input.score}<span style="font-size:20px;color:${ink3};font-weight:600;">/100</span></div>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;border:1px solid ${line};border-radius:10px;">
                  <tr>${stat("passed", input.passed)}${stat("failed", input.failed)}${stat("neutral", input.neutral)}</tr>
                </table>
                <p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:${ink2};">The full report lists every check and includes a copy-paste fix prompt for Cursor, Claude Code or Codex.</p>
                <a href="${esc(reportUrl)}" style="display:inline-block;background:${lime};border:1.5px solid ${ink};border-radius:8px;padding:10px 18px;font-size:14px;font-weight:600;color:${ink};text-decoration:none;">Open the full report</a>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 4px 0;font-family:${sans};font-size:12px;line-height:1.5;color:${ink3};">
                <a href="${esc(signupUrl)}" style="color:${ink2};">Give your agents the web with Webcrawl, free.</a><br />
                You got this because someone entered your address in the Webcrawl Agent Readiness Checker. No list, no follow-ups.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, previewText, text, html, reportUrl };
}
