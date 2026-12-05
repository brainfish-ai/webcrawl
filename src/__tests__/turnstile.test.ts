import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import handler from "../../api/index.js";
import {
  extractTurnstileToken,
  formatTurnstileFailureLog,
  isBrowserOriginatedRequest,
  isTurnstileAction,
  isTurnstileConfigured,
  logTurnstileFailure,
  parseTurnstileHostnames,
  resetTurnstileConfigWarning,
  setTurnstileWarnForTests,
  turnstileEmailDomain,
  turnstileRemoteIp,
  verifyTurnstile,
} from "../auth/turnstile.js";

const ENV_KEYS = [
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET",
  "TURNSTILE_HOSTNAMES",
] as const;

const saved: Record<string, string | undefined> = {};

function setEnv(values: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>) {
  for (const key of ENV_KEYS) {
    if (key in values) {
      const v = values[key];
      if (v === undefined) delete process.env[key];
      else process.env[key] = v;
    }
  }
}

beforeEach(() => {
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
  }
  resetTurnstileConfigWarning();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  resetTurnstileConfigWarning();
  setTurnstileWarnForTests(null);
  mock.restoreAll();
});

describe("turnstile config helpers", () => {
  it("isTurnstileConfigured requires both site key and secret", () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: undefined,
      TURNSTILE_SECRET: undefined,
    });
    assert.equal(isTurnstileConfigured(), false);

    setEnv({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET: undefined });
    assert.equal(isTurnstileConfigured(), false);

    setEnv({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: undefined, TURNSTILE_SECRET: "sec" });
    assert.equal(isTurnstileConfigured(), false);

    setEnv({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET: "sec" });
    assert.equal(isTurnstileConfigured(), true);
  });

  it("parseTurnstileHostnames splits and trims", () => {
    assert.deepEqual(
      [...parseTurnstileHostnames("webcrawl.app, www.webcrawl.app")],
      ["webcrawl.app", "www.webcrawl.app"]
    );
    assert.equal(parseTurnstileHostnames("").size, 0);
  });

  it("isTurnstileAction accepts only signup/login", () => {
    assert.equal(isTurnstileAction("signup"), true);
    assert.equal(isTurnstileAction("login"), true);
    assert.equal(isTurnstileAction("other"), false);
    assert.equal(isTurnstileAction(null), false);
  });

  it("extractTurnstileToken reads body or headers", () => {
    assert.equal(
      extractTurnstileToken({ "cf-turnstile-response": "tok" }),
      "tok"
    );
    assert.equal(
      extractTurnstileToken({}, { get: (n) => (n === "cf-turnstile-response" ? "hdr" : null) }),
      "hdr"
    );
  });

  it("turnstileRemoteIp prefers x-forwarded-for over x-real-ip", () => {
    assert.equal(
      turnstileRemoteIp({
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-real-ip": "9.9.9.9",
      }),
      "1.2.3.4"
    );
    assert.equal(turnstileRemoteIp({ "x-real-ip": "9.9.9.9" }), "9.9.9.9");
  });

  it("isBrowserOriginatedRequest detects Origin and Sec-Fetch-*", () => {
    assert.equal(isBrowserOriginatedRequest({}), false);
    assert.equal(isBrowserOriginatedRequest({ "user-agent": "curl/8.0" }), false);
    assert.equal(isBrowserOriginatedRequest({ origin: "https://webcrawl.app" }), true);
    assert.equal(isBrowserOriginatedRequest({ "sec-fetch-site": "same-origin" }), true);
    assert.equal(isBrowserOriginatedRequest({ "sec-fetch-mode": "cors" }), true);
    assert.equal(
      isBrowserOriginatedRequest({
        get: (n) => (n.toLowerCase() === "origin" ? "https://webcrawl.app" : null),
      }),
      true
    );
  });

  it("turnstileEmailDomain returns only the domain", () => {
    assert.equal(turnstileEmailDomain("jane.doe@Example.COM"), "example.com");
    assert.equal(turnstileEmailDomain("not-an-email"), undefined);
    assert.equal(turnstileEmailDomain(null), undefined);
  });
});

describe("verifyTurnstile", () => {
  it("skips when config is missing", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: undefined,
      TURNSTILE_SECRET: undefined,
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
    const fetchImpl = mock.fn(async () => {
      throw new Error("should not call siteverify");
    });
    const res = await verifyTurnstile({
      token: "anything",
      expectedAction: "login",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    assert.deepEqual(res, { ok: true, skipped: true });
    assert.equal(fetchImpl.mock.callCount(), 0);
  });

  it("accepts a successful siteverify response", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app,www.webcrawl.app",
    });
    const fetchImpl = mock.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        action: "signup",
        hostname: "webcrawl.app",
      }),
    }));
    const res = await verifyTurnstile({
      token: "valid-token",
      expectedAction: "signup",
      remoteip: "1.2.3.4",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    assert.deepEqual(res, { ok: true, skipped: false });
    assert.equal(fetchImpl.mock.callCount(), 1);
    const args = fetchImpl.mock.calls[0].arguments as unknown as [string, RequestInit];
    const [url, init] = args;
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.equal(init.method, "POST");
    const body = String(init.body);
    assert.match(body, /secret=secret/);
    assert.match(body, /response=valid-token/);
    assert.match(body, /remoteip=1\.2\.3\.4/);
  });

  it("rejects wrong action", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
    const fetchImpl = mock.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        action: "login",
        hostname: "webcrawl.app",
      }),
    }));
    const res = await verifyTurnstile({
      token: "tok",
      expectedAction: "signup",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.reason, "action-mismatch");
      assert.equal(res.expectedAction, "signup");
      assert.equal(res.receivedAction, "login");
      assert.equal(res.receivedHostname, "webcrawl.app");
    }
  });

  it("rejects wrong hostname", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
    const fetchImpl = mock.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        action: "login",
        hostname: "evil.example",
      }),
    }));
    const res = await verifyTurnstile({
      token: "tok",
      expectedAction: "login",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.reason, "hostname-mismatch");
      assert.equal(res.receivedHostname, "evil.example");
    }
  });

  it("fails closed on network failure", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
    const fetchImpl = mock.fn(async () => {
      throw new Error("network down");
    });
    const res = await verifyTurnstile({
      token: "tok",
      expectedAction: "login",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.reason, "siteverify-network-error");
  });

  it("fails closed on non-2xx siteverify", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
    const fetchImpl = mock.fn(async () => ({
      ok: false,
      status: 502,
      json: async () => ({ success: true }),
    }));
    const res = await verifyTurnstile({
      token: "tok",
      expectedAction: "login",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.reason, "siteverify-http-error");
  });

  it("maps Cloudflare error-codes and timeouts", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });

    const rejected = await verifyTurnstile({
      token: "tok",
      expectedAction: "login",
      fetchImpl: mock.fn(async () => ({
        ok: true,
        json: async () => ({
          success: false,
          "error-codes": ["invalid-input-response", "timeout-or-duplicate"],
          action: "login",
          hostname: "webcrawl.app",
        }),
      })) as unknown as typeof fetch,
    });
    assert.equal(rejected.ok, false);
    if (!rejected.ok) {
      assert.deepEqual(rejected.reason, ["invalid-input-response", "timeout-or-duplicate"]);
      assert.deepEqual(rejected.cloudflareErrorCodes, [
        "invalid-input-response",
        "timeout-or-duplicate",
      ]);
    }

    const timeoutErr = Object.assign(new Error("aborted"), { name: "TimeoutError" });
    const timedOut = await verifyTurnstile({
      token: "tok",
      expectedAction: "login",
      fetchImpl: mock.fn(async () => {
        throw timeoutErr;
      }) as unknown as typeof fetch,
    });
    assert.equal(timedOut.ok, false);
    if (!timedOut.ok) assert.equal(timedOut.reason, "siteverify-timeout");
  });

  it("rejects missing, non-string, or oversized tokens", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
    const fetchImpl = mock.fn(async () => {
      throw new Error("should not call");
    });
    for (const token of [undefined, null, 123, "", "x".repeat(2049)]) {
      const res = await verifyTurnstile({
        token,
        expectedAction: "login",
        fetchImpl: fetchImpl as unknown as typeof fetch,
      });
      assert.equal(res.ok, false, `token=${String(token).slice(0, 20)}`);
      if (!res.ok) assert.equal(res.reason, "missing-token");
    }
    assert.equal(fetchImpl.mock.callCount(), 0);
  });
});

describe("turnstile failure logging", () => {
  it("maps reasons into a structured warning line", () => {
    const line = formatTurnstileFailureLog({
      endpoint: "otp/send",
      reason: "action-mismatch",
      expectedAction: "signup",
      receivedAction: "login",
      expectedHostnames: ["webcrawl.app"],
      receivedHostname: "webcrawl.app",
      emailDomain: "example.com",
    });
    const parsed = JSON.parse(line) as Record<string, unknown>;
    assert.equal(parsed.msg, "turnstile_verification_failed");
    assert.equal(parsed.endpoint, "otp/send");
    assert.equal(parsed.reason, "action-mismatch");
    assert.equal(parsed.expectedAction, "signup");
    assert.equal(parsed.receivedAction, "login");
    assert.equal(parsed.emailDomain, "example.com");
  });

  it("never includes the token or secret in log output", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site-key-public",
      TURNSTILE_SECRET: "super-secret-value-xyz",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });

    const token = "cf-turnstile-token-SHOULD-NOT-APPEAR-in-logs";
    const lines: string[] = [];
    setTurnstileWarnForTests((msg) => {
      lines.push(String(msg));
    });

    const res = await verifyTurnstile({
      token,
      expectedAction: "login",
      fetchImpl: mock.fn(async () => ({
        ok: true,
        json: async () => ({
          success: false,
          "error-codes": ["invalid-input-secret"],
          action: "login",
          hostname: "webcrawl.app",
        }),
      })) as unknown as typeof fetch,
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      logTurnstileFailure({
        endpoint: "otp/verify",
        reason: res.reason,
        expectedAction: res.expectedAction,
        receivedAction: res.receivedAction,
        expectedHostnames: res.expectedHostnames,
        receivedHostname: res.receivedHostname,
        cloudflareErrorCodes: res.cloudflareErrorCodes,
        emailDomain: turnstileEmailDomain("alice@company.com"),
      });
    }

    assert.equal(lines.length, 1);
    const line = lines[0]!;
    assert.match(line, /turnstile_verification_failed/);
    assert.match(line, /invalid-input-secret/);
    assert.match(line, /otp\/verify/);
    assert.equal(line.includes(token), false);
    assert.equal(line.includes("super-secret-value-xyz"), false);
    assert.equal(line.includes("alice@company.com"), false);
    assert.match(line, /"emailDomain":"company.com"/);
    assert.equal(line.includes("1.2.3.4"), false);
  });

});

/** In-memory HTTP invoke matching platform.test.ts (no listening port). */
async function invokeApi(options: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
}): Promise<{
  status: number;
  headers: Record<string, string>;
  json: Record<string, unknown>;
}> {
  const rawBody = options.body ? JSON.stringify(options.body) : "";
  const stream = Readable.from(rawBody ? [Buffer.from(rawBody, "utf8")] : []);
  const req = Object.assign(stream, {
    method: options.method,
    url: options.url,
    headers: {
      host: "localhost:3000",
      "content-type": "application/json",
      ...(options.headers || {}),
    },
    socket: { remoteAddress: "127.0.0.1" },
  }) as unknown as IncomingMessage;

  let statusCode = 200;
  let responseHeaders: Record<string, string> = {};
  const chunks: Buffer[] = [];

  const res = {
    writeHead(status: number, hdrs?: Record<string, string>) {
      statusCode = status;
      if (hdrs) {
        responseHeaders = Object.fromEntries(
          Object.entries(hdrs).map(([k, v]) => [k.toLowerCase(), String(v)])
        );
      }
      return this;
    },
    end(chunk?: string | Buffer) {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return this;
    },
  } as unknown as ServerResponse;

  await handler(req, res);
  const text = Buffer.concat(chunks).toString("utf8");
  return {
    status: statusCode,
    headers: responseHeaders,
    json: text ? (JSON.parse(text) as Record<string, unknown>) : {},
  };
}

describe("OTP HTTP Turnstile gate (browser vs non-browser)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function enableTurnstile() {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
  }

  it("rejects a browser request without a Turnstile token", async () => {
    enableTurnstile();
    const email = `browser-no-token.${Date.now()}@example.com`;
    const res = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/send",
      headers: {
        origin: "https://webcrawl.app",
        "sec-fetch-site": "same-origin",
        "sec-fetch-mode": "cors",
      },
      body: { email, action: "login" },
    });
    assert.equal(res.status, 403);
    assert.equal(res.json.success, false);
  });

  it("lets a non-browser request without a token reach the OTP handler", async () => {
    enableTurnstile();
    const email = `cli-no-token.${Date.now()}@example.com`;
    const res = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/send",
      body: { email },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.ok(res.json.devCode);
  });

  it("accepts a browser request with a valid Turnstile token", async () => {
    enableTurnstile();
    globalThis.fetch = mock.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("challenges.cloudflare.com/turnstile/v0/siteverify")) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            action: "signup",
            hostname: "webcrawl.app",
          }),
        } as Response;
      }
      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    const email = `browser-ok.${Date.now()}@example.com`;
    const res = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/send",
      headers: {
        origin: "https://webcrawl.app",
        "sec-fetch-mode": "cors",
      },
      body: {
        email,
        action: "signup",
        "cf-turnstile-response": "valid-browser-token",
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.ok(res.json.devCode);
  });

  it("keeps the auth.md curl flow working (no Origin, email-only body)", async () => {
    enableTurnstile();
    const email = `authmd-curl.${Date.now()}@example.com`;
    const sendRes = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/send",
      body: { email },
    });
    assert.equal(sendRes.status, 200);
    assert.equal(sendRes.json.success, true);
    const code = String(sendRes.json.devCode);

    const verifyRes = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/verify",
      body: { email, code },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.json.success, true);
    assert.ok(String(verifyRes.json.sessionToken || "").startsWith("wc_sess_"));
  });

  it("logs endpoint when a browser OTP request is rejected without leaking secrets", async () => {
    setEnv({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      TURNSTILE_SECRET: "secret-should-not-leak",
      TURNSTILE_HOSTNAMES: "webcrawl.app",
    });
    const lines: string[] = [];
    setTurnstileWarnForTests((msg) => lines.push(String(msg)));

    globalThis.fetch = mock.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("challenges.cloudflare.com/turnstile/v0/siteverify")) {
        return {
          ok: true,
          json: async () => ({
            success: false,
            "error-codes": ["timeout-or-duplicate"],
            action: "login",
            hostname: "webcrawl.app",
          }),
        } as Response;
      }
      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    const token = "browser-missing-ok-token-value";
    const res = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/send",
      headers: {
        origin: "https://webcrawl.app",
        "sec-fetch-site": "same-origin",
      },
      body: {
        email: "bob@example.com",
        action: "login",
        "cf-turnstile-response": token,
      },
    });
    assert.equal(res.status, 403);
    assert.equal(res.json.error, "Bot verification failed. Please try again.");
    assert.ok(lines.length >= 1);
    const joined = lines.join("\n");
    assert.match(joined, /"endpoint":"otp\/send"/);
    assert.match(joined, /timeout-or-duplicate/);
    assert.equal(joined.includes(token), false);
    assert.equal(joined.includes("secret-should-not-leak"), false);
    assert.equal(joined.includes("bob@example.com"), false);
    assert.match(joined, /"emailDomain":"example.com"/);
  });
});
