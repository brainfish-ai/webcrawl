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
  trackUserLoggedIn,
  trackUserSignedUp,
  type PostHogAnalyticsClient,
} from "../posthog-analytics.js";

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
    captureProductEvent("user-1", "leak_check", {
      api_key: "wc_live_secret",
      rawKey: "wc_live_secret",
      ok: true,
    });

    assert.equal(captureCalls[0]?.event, "api_key_created");
    assert.deepEqual(captureCalls[0]?.properties, {
      source: "signup_default",
      key_id: "key-123",
      key_name: "Default API Key",
      key_prefix: "wc_live_abcd...wxyz",
    });
    assert.deepEqual(captureCalls[1]?.properties, { ok: true });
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
