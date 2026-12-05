/**
 * Cloudflare Turnstile siteverify for webcrawl.app auth surfaces.
 *
 * Turnstile is required only for browser-originated requests (Origin or
 * Sec-Fetch-* headers). CLI, SDK, curl, and agents skip it and still hit
 * the existing OTP rate limits. When NEXT_PUBLIC_TURNSTILE_SITE_KEY or
 * TURNSTILE_SECRET is unset, verification is skipped entirely.
 */

export type TurnstileAction = "signup" | "login";

export type TurnstileEndpoint = "otp/send" | "otp/verify";

/** Stable failure reasons for prod log triage (never includes token/secret/IP). */
export type TurnstileFailureReason =
  | "missing-token"
  | "missing-action"
  | "action-mismatch"
  | "hostname-mismatch"
  | "empty-hostname-allowlist"
  | "siteverify-network-error"
  | "siteverify-timeout"
  | "siteverify-http-error"
  | "siteverify-rejected"
  | string;

export type TurnstileFailureDetails = {
  reason: TurnstileFailureReason | TurnstileFailureReason[];
  expectedAction: TurnstileAction | null;
  receivedAction: string | null;
  expectedHostnames: string[];
  receivedHostname: string | null;
  cloudflareErrorCodes?: string[];
};

export type TurnstileVerifyResult =
  | { ok: true; skipped: true }
  | { ok: true; skipped: false }
  | ({ ok: false; error: string } & TurnstileFailureDetails);

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TOKEN_MAX_LEN = 2048;
const FRIENDLY_ERROR = "Bot verification failed. Please try again.";

let missingConfigWarned = false;
let warnImpl: (message?: unknown, ...optionalParams: unknown[]) => void = console.warn;

/** True only when both the public site key and server secret are configured. */
export function isTurnstileConfigured(): boolean {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const secret = process.env.TURNSTILE_SECRET?.trim();
  return Boolean(siteKey && secret);
}

function warnMissingConfigOnce(): void {
  if (missingConfigWarned) return;
  missingConfigWarned = true;
  warnImpl(
    "[turnstile] NEXT_PUBLIC_TURNSTILE_SITE_KEY or TURNSTILE_SECRET not set; skipping verification"
  );
}

/** Reset the one-time warning flag (for unit tests). */
export function resetTurnstileConfigWarning(): void {
  missingConfigWarned = false;
}

/** Override console.warn for unit tests that assert log contents. */
export function setTurnstileWarnForTests(
  fn: ((message?: unknown, ...optionalParams: unknown[]) => void) | null
): void {
  warnImpl = fn ?? console.warn;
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

/** Domain only from an email (never the local part). */
export function turnstileEmailDomain(email: unknown): string | undefined {
  if (typeof email !== "string") return undefined;
  const at = email.lastIndexOf("@");
  if (at < 0 || at === email.length - 1) return undefined;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain || undefined;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is string => typeof x === "string" && x.length > 0);
}

function failure(
  details: TurnstileFailureDetails
): { ok: false; error: string } & TurnstileFailureDetails {
  return { ok: false, error: FRIENDLY_ERROR, ...details };
}

/**
 * Build one structured warning line for prod logs.
 * Callers must only pass non-sensitive fields (no token, secret, IP, or full email).
 */
export function formatTurnstileFailureLog(fields: {
  endpoint: TurnstileEndpoint;
  reason: TurnstileFailureReason | TurnstileFailureReason[];
  expectedAction?: string | null;
  receivedAction?: string | null;
  expectedHostnames?: string[];
  receivedHostname?: string | null;
  emailDomain?: string;
  cloudflareErrorCodes?: string[];
}): string {
  return JSON.stringify({
    msg: "turnstile_verification_failed",
    endpoint: fields.endpoint,
    reason: fields.reason,
    expectedAction: fields.expectedAction ?? null,
    receivedAction: fields.receivedAction ?? null,
    expectedHostnames: fields.expectedHostnames ?? [],
    receivedHostname: fields.receivedHostname ?? null,
    ...(fields.cloudflareErrorCodes?.length
      ? { cloudflareErrorCodes: fields.cloudflareErrorCodes }
      : {}),
    ...(fields.emailDomain ? { emailDomain: fields.emailDomain } : {}),
  });
}

export function logTurnstileFailure(fields: Parameters<typeof formatTurnstileFailureLog>[0]): void {
  warnImpl(formatTurnstileFailureLog(fields));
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
  const expectedHostnamesSet = parseTurnstileHostnames();
  const expectedHostnames = [...expectedHostnamesSet];

  if (typeof token !== "string" || token.length === 0 || token.length > TOKEN_MAX_LEN) {
    return failure({
      reason: "missing-token",
      expectedAction,
      receivedAction: null,
      expectedHostnames,
      receivedHostname: null,
    });
  }

  if (expectedHostnamesSet.size === 0) {
    return failure({
      reason: "empty-hostname-allowlist",
      expectedAction,
      receivedAction: null,
      expectedHostnames,
      receivedHostname: null,
    });
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  let result: {
    success?: unknown;
    action?: unknown;
    hostname?: unknown;
    "error-codes"?: unknown;
  };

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
      return failure({
        reason: "siteverify-http-error",
        expectedAction,
        receivedAction: null,
        expectedHostnames,
        receivedHostname: null,
      });
    }

    result = (await response.json()) as typeof result;
  } catch (err) {
    const name = err && typeof err === "object" && "name" in err ? String((err as { name: unknown }).name) : "";
    const reason: TurnstileFailureReason =
      name === "TimeoutError" || name === "AbortError"
        ? "siteverify-timeout"
        : "siteverify-network-error";
    return failure({
      reason,
      expectedAction,
      receivedAction: null,
      expectedHostnames,
      receivedHostname: null,
    });
  }

  const receivedAction = typeof result.action === "string" ? result.action : null;
  const receivedHostname = typeof result.hostname === "string" ? result.hostname : null;
  const cloudflareErrorCodes = asStringList(result["error-codes"]);

  if (result.success !== true) {
    return failure({
      reason: cloudflareErrorCodes.length > 0 ? cloudflareErrorCodes : "siteverify-rejected",
      expectedAction,
      receivedAction,
      expectedHostnames,
      receivedHostname,
      cloudflareErrorCodes: cloudflareErrorCodes.length ? cloudflareErrorCodes : undefined,
    });
  }

  const reasons: TurnstileFailureReason[] = [];
  if (receivedAction !== expectedAction) reasons.push("action-mismatch");
  if (!receivedHostname || !expectedHostnamesSet.has(receivedHostname)) {
    reasons.push("hostname-mismatch");
  }

  if (reasons.length > 0) {
    return failure({
      reason: reasons.length === 1 ? reasons[0]! : reasons,
      expectedAction,
      receivedAction,
      expectedHostnames,
      receivedHostname,
    });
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
