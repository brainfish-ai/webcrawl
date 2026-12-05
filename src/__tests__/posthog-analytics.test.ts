import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  authPersonProperties,
  captureProductEvent,
  flushPostHogAnalytics,
  getPostHogServerClient,
  resetPostHogServerClientForTests,
  setPostHogAnalyticsSinkForTests,
  trackApiKeyCreated,
  trackApiKeyFirstUsed,
  trackApiRequest,
  trackUserLoggedIn,
  trackUserSignedUp,
  type PostHogAnalyticsClient,
} from "../posthog-analytics.js";
import {
  resolveUsageSource,
  runWithRequestAnalyticsContext,
  targetHostname,
} from "../request-analytics-context.js";

const origToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const origHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

const captureCalls: Array<Record<string, unknown>> = [];
const identifyCalls: Array<Record<string, unknown>> = [];
let flushCalls = 0;

const sink: PostHogAnalyticsClient = {
  capture(payload) {
    captureCalls.push(payload);
  },
  identify(payload) {
    identifyCalls.push(payload);
  },
  async flush() {
    flushCalls += 1;
  },
};

function restoreEnv() {
  if (origToken === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  else process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN = origToken;
  if (origHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
  else process.env.NEXT_PUBLIC_POSTHOG_HOST = origHost;
  resetPostHogServerClientForTests();
  captureCalls.length = 0;
  identifyCalls.length = 0;
  flushCalls = 0;
}

beforeEach(() => {
  restoreEnv();
});

afterEach(() => {
  restoreEnv();
});

describe("posthog-analytics", () => {
  it("no-ops when PostHog env vars are missing and no test sink is set", () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    resetPostHogServerClientForTests();

    assert.equal(getPostHogServerClient(), null);
    trackUserSignedUp({
      id: "user-1",
      email: "a@example.com",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    trackUserLoggedIn({ id: "user-1", email: "a@example.com" });
    trackApiKeyCreated("user-1", { source: "dashboard", keyName: "My key" });
    captureProductEvent("user-1", "should_not_fire");
    assert.equal(captureCalls.length, 0);
    assert.equal(identifyCalls.length, 0);
  });

  it("captures user_signed_up once with auth properties and identifies the user", () => {
    setPostHogAnalyticsSinkForTests(sink);

    trackUserSignedUp({
      id: "user-new",
      email: "new@example.com",
      name: "New User",
      createdAt: "2026-11-16T12:00:00.000Z",
    });

    assert.equal(identifyCalls.length, 1);
    assert.deepEqual(identifyCalls[0], {
      distinctId: "user-new",
      properties: {
        email: "new@example.com",
        signup_method: "email_otp",
        provider: "email",
        created_at: "2026-11-16T12:00:00.000Z",
        name: "New User",
      },
    });

    assert.equal(captureCalls.length, 1);
    assert.equal(captureCalls[0]?.event, "user_signed_up");
    assert.equal(captureCalls[0]?.distinctId, "user-new");
    assert.deepEqual(captureCalls[0]?.properties, {
      signup_method: "email_otp",
      provider: "email",
      created_at: "2026-11-16T12:00:00.000Z",
    });
  });

  it("captures user_logged_in for returning accounts", () => {
    setPostHogAnalyticsSinkForTests(sink);

    trackUserLoggedIn({
      id: "user-old",
      email: "old@example.com",
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    assert.equal(captureCalls.length, 1);
    assert.equal(captureCalls[0]?.event, "user_logged_in");
    assert.deepEqual(captureCalls[0]?.properties, {
      login_method: "email_otp",
      provider: "email",
    });
  });

  it("captures api_key_created without secrets and strips secret-like keys", () => {
    setPostHogAnalyticsSinkForTests(sink);

    trackApiKeyCreated("user-1", {
      source: "signup_default",
      keyId: "key-123",
      keyName: "Default API Key",
      keyPrefix: "wc_live_abcd...wxyz",
    });
    trackApiKeyCreated("user-1", {
      source: "dashboard",
      keyId: "key-456",
      keyName: "CI Key",
    });
    captureProductEvent("user-1", "leak_check", {
      api_key: "wc_live_secret",
      rawKey: "wc_live_secret",
      ok: true,
    });

    assert.equal(captureCalls[0]?.event, "api_key_created");
    assert.deepEqual(captureCalls[0]?.properties, {
      source: "signup_default",
      is_auto: true,
      key_id: "key-123",
      key_name: "Default API Key",
      key_prefix: "wc_live_abcd...wxyz",
    });
    assert.equal(
      (captureCalls[1]?.properties as { is_auto?: boolean })?.is_auto,
      false
    );
    assert.deepEqual(captureCalls[2]?.properties, { ok: true });
  });

  it("captures api_request with attribution props and allows api_key_id", () => {
    setPostHogAnalyticsSinkForTests(sink);

    trackApiRequest("user-42", {
      apiKeyId: "key-abc",
      endpoint: "/v1/scrape",
      method: "POST",
      status: 200,
      credits: 1,
      cached: true,
      latencyMs: 42,
      source: "mcp",
      targetHost: "example.com",
      mcpClientName: "Claude",
      userAgent: "webcrawl-mcp/0.1",
    });

    assert.equal(captureCalls.length, 1);
    assert.equal(captureCalls[0]?.event, "api_request");
    assert.equal(captureCalls[0]?.distinctId, "user-42");
    assert.deepEqual(captureCalls[0]?.properties, {
      $process_person_profile: true,
      api_key_id: "key-abc",
      endpoint: "/v1/scrape",
      method: "POST",
      status: 200,
      credits: 1,
      cached: true,
      latency_ms: 42,
      source: "mcp",
      target_host: "example.com",
      mcp_client: "Claude",
      user_agent: "webcrawl-mcp/0.1",
    });
  });

  it("captures api_key_first_used once with key id only", () => {
    setPostHogAnalyticsSinkForTests(sink);

    trackApiKeyFirstUsed("user-42", {
      apiKeyId: "key-abc",
      source: "api",
      endpoint: "/v1/search",
    });

    assert.equal(captureCalls[0]?.event, "api_key_first_used");
    assert.deepEqual(captureCalls[0]?.properties, {
      $process_person_profile: true,
      api_key_id: "key-abc",
      source: "api",
      endpoint: "/v1/search",
    });
  });

  it("resolves usage source from MCP path and user-agent", () => {
    assert.equal(resolveUsageSource({ source: "mcp" }), "mcp");
    assert.equal(resolveUsageSource({ path: "/mcp" }), "mcp");
    assert.equal(resolveUsageSource({ path: "/api/mcp" }), "mcp");
    assert.equal(
      resolveUsageSource({ userAgent: "webcrawl-mcp/0.1" }),
      "mcp"
    );
    assert.equal(
      resolveUsageSource({ userAgent: "webcrawl-client/0.1" }),
      "api"
    );
    assert.equal(
      runWithRequestAnalyticsContext({ path: "/mcp" }, () =>
        resolveUsageSource()
      ),
      "mcp"
    );
  });

  it("extracts target hostname without query strings", () => {
    assert.equal(
      targetHostname("https://example.com/path?secret=1"),
      "example.com"
    );
    assert.equal(targetHostname("not a url"), null);
    assert.equal(targetHostname(""), null);
  });

  it("builds auth person properties for client identify parity", () => {
    assert.deepEqual(
      authPersonProperties({
        email: "x@example.com",
        name: "X",
        createdAt: "2026-02-02T00:00:00.000Z",
      }),
      {
        email: "x@example.com",
        signup_method: "email_otp",
        provider: "email",
        created_at: "2026-02-02T00:00:00.000Z",
        name: "X",
      }
    );
  });

  it("flushes the client when configured", async () => {
    setPostHogAnalyticsSinkForTests(sink);
    assert.ok(getPostHogServerClient());
    await flushPostHogAnalytics();
    assert.equal(flushCalls, 1);
  });
});

describe("finalizeMeteredRequest PostHog attribution", () => {
  it("emits api_request and api_key_first_used for the first keyed request", async () => {
    setPostHogAnalyticsSinkForTests(sink);
    const { finalizeMeteredRequest } = await import("../billing/index.js");
    const { db } = await import("../db/index.js");
    const { createApiKeyForUser } = await import("../auth/index.js");

    const email = `ph-meter-${Date.now()}@example.com`;
    const { user } = await db.findOrCreateUserByEmail(email);
    const { record } = await createApiKeyForUser(user.id, "Meter Key", undefined, {
      source: "dashboard",
    });
    captureCalls.length = 0;

    await runWithRequestAnalyticsContext(
      {
        path: "/v1/scrape",
        userAgent: "webcrawl-mcp/0.1",
        source: "mcp",
        mcpClientName: "Test MCP",
      },
      async () => {
        await finalizeMeteredRequest({
          auth: {
            authenticated: true,
            isSystemKey: false,
            isAnonymousAllowed: false,
            user,
            apiKey: { ...record, keyHash: "unused", lastUsedAt: null },
            authVia: "api_key",
          },
          costInput: { endpoint: "/v1/scrape", pagesCount: 1 },
          targetUrlOrQuery: "https://example.com/page?token=secret",
          method: "POST",
          statusCode: 200,
          cacheHit: false,
          latencyMs: 12,
        });
      }
    );

    // Background tracking is scheduled via microtasks / waitUntil.
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    const events = captureCalls.map((c) => c.event);
    assert.ok(events.includes("api_request"), `got ${events.join(",")}`);
    assert.ok(events.includes("api_key_first_used"), `got ${events.join(",")}`);

    const reqEvent = captureCalls.find((c) => c.event === "api_request");
    assert.equal(reqEvent?.distinctId, user.id);
    const props = reqEvent?.properties as Record<string, unknown>;
    assert.equal(props.api_key_id, record.id);
    assert.equal(props.endpoint, "/v1/scrape");
    assert.equal(props.method, "POST");
    assert.equal(props.status, 200);
    assert.equal(props.source, "mcp");
    assert.equal(props.target_host, "example.com");
    assert.equal(props.mcp_client, "Test MCP");
    assert.equal(props.user_agent, "webcrawl-mcp/0.1");
    assert.equal(props.cached, false);
    assert.ok(!("token" in props));
    assert.ok(!String(props.target_host || "").includes("?"));

    const first = captureCalls.find((c) => c.event === "api_key_first_used");
    assert.equal(
      (first?.properties as { api_key_id?: string })?.api_key_id,
      record.id
    );

    // Second request with lastUsedAt set must not re-emit first_used.
    captureCalls.length = 0;
    await finalizeMeteredRequest({
      auth: {
        authenticated: true,
        isSystemKey: false,
        isAnonymousAllowed: false,
        user,
        apiKey: {
          ...record,
          keyHash: "unused",
          lastUsedAt: new Date().toISOString(),
        },
        authVia: "api_key",
      },
      costInput: { endpoint: "/v1/scrape", pagesCount: 1 },
      targetUrlOrQuery: "https://example.com",
      latencyMs: 5,
    });
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    const secondEvents = captureCalls.map((c) => c.event);
    assert.ok(secondEvents.includes("api_request"));
    assert.ok(!secondEvents.includes("api_key_first_used"));
  });
});
