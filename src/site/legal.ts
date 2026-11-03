// Legal, support and directory-verification helpers for webcrawl.app.
// The OpenAI plugin directory needs privacy, terms and support URLs on the
// publisher's own domain, plus a domain-verification challenge.

export const SUPPORT_EMAIL = "support@brainfi.sh";

// Brainfish Pty Ltd publishes Webcrawl, so its policies apply by default.
// Point these at dedicated pages via env without a code change.
export const DEFAULT_PRIVACY_URL = "https://www.brainfishai.com/privacy-policy";
export const DEFAULT_TERMS_URL = "https://www.brainfishai.com/terms";

type Env = Record<string, string | undefined>;

function httpsOr(value: string | undefined, fallback: string): string {
  const v = value?.trim();
  if (!v) return fallback;
  try {
    return new URL(v).protocol === "https:" ? v : fallback;
  } catch {
    return fallback;
  }
}

export function legalTarget(kind: "privacy" | "terms", env: Env = process.env): string {
  return kind === "privacy"
    ? httpsOr(env.PRIVACY_POLICY_URL, DEFAULT_PRIVACY_URL)
    : httpsOr(env.TERMS_URL, DEFAULT_TERMS_URL);
}

export function legalRedirect(kind: "privacy" | "terms", env: Env = process.env): Response {
  return new Response(null, {
    // Temporary on purpose: the target can change via env and browsers cache 308s.
    status: 307,
    headers: { Location: legalTarget(kind, env), "Cache-Control": "public, max-age=3600" },
  });
}

// GET /.well-known/openai-apps-challenge must return only the exact token as
// plain text. 404 until the token is configured so nothing stale is served.
export function appsChallengeResponse(env: Env = process.env): Response {
  const token = env.OPENAI_APPS_CHALLENGE?.trim();
  if (!token) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain" } });
  return new Response(token, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
