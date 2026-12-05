/**
 * Cloudflare Turnstile siteverify for webcrawl.app auth surfaces.
 *
 * Turnstile is required only for browser-originated requests (Origin or
 * Sec-Fetch-* headers). CLI, SDK, curl, and agents skip it and still hit
 * the existing OTP rate limits. When NEXT_PUBLIC_TURNSTILE_SITE_KEY or
 * TURNSTILE_SECRET is unset, verification is skipped entirely.
 */

export type TurnstileAction = "signup" | "login";

export type TurnstileVerifyResult =
  | { ok: true; skipped: true }
  | { ok: true; skipped: false }
  | { ok: false; error: string };

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TOKEN_MAX_LEN = 2048;
const FRIENDLY_ERROR = "Bot verification failed. Please try again.";

let missingConfigWarned = false;

/** True only when both the public site key and server secret are configured. */
export function isTurnstileConfigured(): boolean {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const secret = process.env.TURNSTILE_SECRET?.trim();
  return Boolean(siteKey && secret);
}

function warnMissingConfigOnce(): void {
  if (missingConfigWarned) return;
  missingConfigWarned = true;
  console.warn(
    "[turnstile] NEXT_PUBLIC_TURNSTILE_SITE_KEY or TURNSTILE_SECRET not set; skipping verification"
  );
}

/** Reset the one-time warning flag (for unit tests). */
export function resetTurnstileConfigWarning(): void {
  missingConfigWarned = false;
}

export function parseTurnstileHostnames(
  raw: string | undefined = process.env.TURNSTILE_HOSTNAMES
): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean)
  );
}

/** Pull the Turnstile token from a JSON body or cf-turnstile-response header. */
export function extractTurnstileToken(
  body: Record<string, unknown>,
  headers?: { get?: (name: string) => string | null; [key: string]: unknown }
): unknown {
  if ("cf-turnstile-response" in body) {
    return body["cf-turnstile-response"];
  }
  if (headers && typeof headers.get === "function") {
    return headers.get("cf-turnstile-response");
  }
  const raw = headers?.["cf-turnstile-response"];
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0];
  return undefined;
}

export function isTurnstileAction(value: unknown): value is TurnstileAction {
  return value === "signup" || value === "login";
}

function headerValue(
  headers: {
    get?: (name: string) => string | null | undefined;
    [key: string]: unknown;
  },
  name: string
): string | undefined {
  if (typeof headers.get === "function") {
    const v = headers.get(name);
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === "string" && raw[0].trim()) {
    return raw[0].trim();
  }
  return undefined;
}

/**
 * Browsers send Origin and/or Sec-Fetch-* on fetch POSTs.
 * CLI/SDK/curl/agents typically send none of these — skip Turnstile for them.
 */
export function isBrowserOriginatedRequest(headers: {
  get?: (name: string) => string | null | undefined;
  [key: string]: unknown;
}): boolean {
  return Boolean(
    headerValue(headers, "origin") ||
      headerValue(headers, "sec-fetch-site") ||
      headerValue(headers, "sec-fetch-mode")
  );
}

/**
 * Gate an auth request on a Turnstile token.
 * Skips (ok) when site key or secret is unset. Fail-closed otherwise.
 */
export async function verifyTurnstile(options: {
  token: unknown;
  expectedAction: TurnstileAction;
  remoteip?: string;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileVerifyResult> {
  if (!isTurnstileConfigured()) {
    warnMissingConfigOnce();
    return { ok: true, skipped: true };
  }

  const { token, expectedAction, remoteip } = options;
  const secret = process.env.TURNSTILE_SECRET!.trim();
  const expectedHostnames = parseTurnstileHostnames();

  if (typeof token !== "string" || token.length === 0 || token.length > TOKEN_MAX_LEN) {
    return { ok: false, error: FRIENDLY_ERROR };
  }

  if (expectedHostnames.size === 0) {
    return { ok: false, error: FRIENDLY_ERROR };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  let result: { success?: unknown; action?: unknown; hostname?: unknown };

  try {
    const params = new URLSearchParams({
      secret,
      response: token,
    });
    if (remoteip) {
      params.set("remoteip", remoteip);
    }

    const response = await fetchImpl(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return { ok: false, error: FRIENDLY_ERROR };
    }

    result = (await response.json()) as typeof result;
  } catch {
    // Network error, timeout, non-JSON body, or non-2xx already handled — fail closed.
    return { ok: false, error: FRIENDLY_ERROR };
  }

  if (
    result.success !== true ||
    result.action !== expectedAction ||
    typeof result.hostname !== "string" ||
    !expectedHostnames.has(result.hostname)
  ) {
    return { ok: false, error: FRIENDLY_ERROR };
  }

  return { ok: true, skipped: false };
}

/** Client IP for siteverify: x-forwarded-for first hop, then x-real-ip. */
export function turnstileRemoteIp(headers: {
  get?: (name: string) => string | null | undefined;
  [key: string]: unknown;
}): string | undefined {
  const xff = headerValue(headers, "x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return headerValue(headers, "x-real-ip");
}
