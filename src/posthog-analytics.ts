import { PostHog } from "posthog-node";

const DEFAULT_AUTH_PROVIDER = "email";
const DEFAULT_AUTH_METHOD = "email_otp";

export type AuthProvider = "email" | "github";
export type AuthMethod = "email_otp" | "github";
export type AuthEventAttribution = {
  method?: AuthMethod;
  provider?: AuthProvider;
};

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
  // Batch in-process and flush after the response (see api-bridge) so capture
  // stays off the critical path. Never block a request on analytics I/O.
  client = new PostHog(env.token, {
    host: env.host,
    flushAt: 20,
    flushInterval: 10_000,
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
    // Allow id/name/prefix labels (e.g. api_key_id) — those are not secrets.
    if (
      /secret|raw[_-]?key|api[_-]?key|token|password/i.test(key) &&
      !/(_id|_name|_prefix)$/i.test(key) &&
      key !== "key_id" &&
      key !== "key_name" &&
      key !== "key_prefix"
    ) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

export function authPersonProperties(
  user: {
    email: string;
    name?: string | null;
    createdAt?: string | null;
  },
  attribution?: AuthEventAttribution
): ProductProperties {
  const method = attribution?.method ?? DEFAULT_AUTH_METHOD;
  const provider = attribution?.provider ?? DEFAULT_AUTH_PROVIDER;
  return {
    email: user.email,
    signup_method: method,
    provider,
    ...(user.createdAt ? { created_at: user.createdAt } : {}),
    ...(user.name ? { name: user.name } : {}),
  };
}

/** Fire once when findOrCreateUserByEmail inserts a new row. */
export function trackUserSignedUp(
  user: {
    id: string;
    email: string;
    name?: string | null;
    createdAt?: string | null;
  },
  attribution?: AuthEventAttribution
): void {
  const method = attribution?.method ?? DEFAULT_AUTH_METHOD;
  const provider = attribution?.provider ?? DEFAULT_AUTH_PROVIDER;
  identifyProductUser(user.id, authPersonProperties(user, { method, provider }));
  captureProductEvent(user.id, "user_signed_up", {
    signup_method: method,
    provider,
    ...(user.createdAt ? { created_at: user.createdAt } : {}),
  });
}

/** Fire on successful OTP or OAuth sign-in for an existing account. */
export function trackUserLoggedIn(
  user: {
    id: string;
    email: string;
    name?: string | null;
    createdAt?: string | null;
  },
  attribution?: AuthEventAttribution
): void {
  const method = attribution?.method ?? DEFAULT_AUTH_METHOD;
  const provider = attribution?.provider ?? DEFAULT_AUTH_PROVIDER;
  identifyProductUser(user.id, authPersonProperties(user, { method, provider }));
  captureProductEvent(user.id, "user_logged_in", {
    login_method: method,
    provider,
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
    // Auto-provisioned at sign-up (Default API Key).
    is_auto: details.source === "signup_default",
    ...(details.keyId ? { key_id: details.keyId } : {}),
    ...(details.keyName ? { key_name: details.keyName } : {}),
    ...(details.keyPrefix ? { key_prefix: details.keyPrefix } : {}),
  });
}

/**
 * One event per metered API/MCP request (same place as activity_logs).
 * Uses the frontend person id so usage joins to the existing PostHog person.
 * No $set — high-volume events must not update person properties.
 */
export function trackApiRequest(
  userId: string,
  details: {
    apiKeyId?: string | null;
    endpoint: string;
    method: string;
    status: number;
    credits: number;
    cached: boolean;
    latencyMs: number;
    source: "api" | "mcp";
    targetHost?: string | null;
    mcpClientName?: string | null;
    userAgent?: string | null;
  }
): void {
  captureProductEvent(userId, "api_request", {
    // Attach to the existing identified person without creating/updating props.
    $process_person_profile: true,
    ...(details.apiKeyId ? { api_key_id: details.apiKeyId } : {}),
    endpoint: details.endpoint,
    method: details.method,
    status: details.status,
    credits: details.credits,
    cached: details.cached,
    latency_ms: details.latencyMs,
    source: details.source,
    ...(details.targetHost ? { target_host: details.targetHost } : {}),
    ...(details.mcpClientName ? { mcp_client: details.mcpClientName } : {}),
    ...(details.userAgent ? { user_agent: details.userAgent.slice(0, 300) } : {}),
  });
}

/** Fire once when a key's last_used_at was null before this request. */
export function trackApiKeyFirstUsed(
  userId: string,
  details: {
    apiKeyId: string;
    source: "api" | "mcp";
    endpoint?: string;
    userAgent?: string | null;
    mcpClientName?: string | null;
  }
): void {
  captureProductEvent(userId, "api_key_first_used", {
    $process_person_profile: true,
    api_key_id: details.apiKeyId,
    source: details.source,
    ...(details.endpoint ? { endpoint: details.endpoint } : {}),
    ...(details.mcpClientName ? { mcp_client: details.mcpClientName } : {}),
    ...(details.userAgent ? { user_agent: details.userAgent.slice(0, 300) } : {}),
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
