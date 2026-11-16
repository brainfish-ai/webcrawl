import { PostHog } from "posthog-node";

const AUTH_PROVIDER = "email";
const AUTH_METHOD = "email_otp";

export type ApiKeySource = "signup_default" | "cli" | "dashboard";

type ProductProperties = Record<string, string | number | boolean | null | undefined>;

/** Minimal surface used by product event helpers (real client or test sink). */
export type PostHogAnalyticsClient = {
  capture: (payload: {
    distinctId: string;
    event: string;
    properties?: Record<string, string | number | boolean | null>;
  }) => void;
  identify: (payload: {
    distinctId: string;
    properties?: Record<string, string | number | boolean | null>;
  }) => void;
  flush: () => Promise<void>;
};

let client: PostHogAnalyticsClient | null | undefined;
let testSink: PostHogAnalyticsClient | null = null;

function getEnv(): { token: string; host: string } | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  if (!token || !host) return null;
  return { token, host };
}

/**
 * Lazily constructs a posthog-node client. Returns null when the public
 * PostHog env vars are missing so local/CI paths stay no-ops.
 */
export function getPostHogServerClient(): PostHogAnalyticsClient | null {
  if (testSink) return testSink;
  if (client !== undefined) return client;
  const env = getEnv();
  if (!env) {
    client = null;
    return null;
  }
  client = new PostHog(env.token, {
    host: env.host,
    flushAt: 1,
    flushInterval: 0,
  });
  return client;
}

/** Test-only: clear the cached client so env changes take effect. */
export function resetPostHogServerClientForTests(): void {
  client = undefined;
  testSink = null;
}

/** Test-only: inject a capture/identify sink without importing a mock of posthog-node. */
export function setPostHogAnalyticsSinkForTests(
  sink: PostHogAnalyticsClient | null
): void {
  testSink = sink;
  client = undefined;
}

export function captureProductEvent(
  distinctId: string,
  event: string,
  properties?: ProductProperties
): void {
  const ph = getPostHogServerClient();
  if (!ph || !distinctId) return;
  try {
    ph.capture({
      distinctId,
      event,
      properties: sanitizeProperties(properties),
    });
  } catch {
    // Analytics must never break auth or API key flows.
  }
}

export function identifyProductUser(
  distinctId: string,
  properties: ProductProperties
): void {
  const ph = getPostHogServerClient();
  if (!ph || !distinctId) return;
  try {
    ph.identify({
      distinctId,
      properties: sanitizeProperties(properties),
    });
  } catch {
    // no-op on failure
  }
}

function sanitizeProperties(
  properties?: ProductProperties
): Record<string, string | number | boolean | null> | undefined {
  if (!properties) return undefined;
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined) continue;
    // Never forward raw API keys or other secrets if a caller slips.
    if (/secret|raw[_-]?key|api[_-]?key|token|password/i.test(key)) continue;
    out[key] = value;
  }
  return out;
}

export function authPersonProperties(user: {
  email: string;
  name?: string | null;
  createdAt?: string | null;
}): ProductProperties {
  return {
    email: user.email,
    signup_method: AUTH_METHOD,
    provider: AUTH_PROVIDER,
    ...(user.createdAt ? { created_at: user.createdAt } : {}),
    ...(user.name ? { name: user.name } : {}),
  };
}

/** Fire once when findOrCreateUserByEmail inserts a new row. */
export function trackUserSignedUp(user: {
  id: string;
  email: string;
  name?: string | null;
  createdAt?: string | null;
}): void {
  identifyProductUser(user.id, authPersonProperties(user));
  captureProductEvent(user.id, "user_signed_up", {
    signup_method: AUTH_METHOD,
    provider: AUTH_PROVIDER,
    ...(user.createdAt ? { created_at: user.createdAt } : {}),
  });
}

/** Fire on successful OTP verify for an existing account. */
export function trackUserLoggedIn(user: {
  id: string;
  email: string;
  name?: string | null;
  createdAt?: string | null;
}): void {
  identifyProductUser(user.id, authPersonProperties(user));
  captureProductEvent(user.id, "user_logged_in", {
    login_method: AUTH_METHOD,
    provider: AUTH_PROVIDER,
  });
}

/** Fire after an API key row is inserted. Never include the raw secret. */
export function trackApiKeyCreated(
  userId: string,
  details: {
    source: ApiKeySource;
    keyId?: string;
    keyName?: string;
    keyPrefix?: string;
  }
): void {
  captureProductEvent(userId, "api_key_created", {
    source: details.source,
    ...(details.keyId ? { key_id: details.keyId } : {}),
    ...(details.keyName ? { key_name: details.keyName } : {}),
    ...(details.keyPrefix ? { key_prefix: details.keyPrefix } : {}),
  });
}

export async function flushPostHogAnalytics(): Promise<void> {
  const ph = getPostHogServerClient();
  if (!ph) return;
  try {
    await ph.flush();
  } catch {
    // ignore flush errors
  }
}
