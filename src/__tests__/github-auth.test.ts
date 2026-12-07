import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { IncomingMessage, ServerResponse } from "node:http";
import { EventEmitter } from "node:events";
import handler from "../../api/index.js";
import {
  buildGitHubAuthorizeUrl,
  completeGitHubSignIn,
  createGitHubOAuthState,
  exchangeGitHubCode,
  fetchGitHubIdentity,
  githubAuthReturnPath,
  githubOAuthRedirectUri,
  isGitHubAuthConfigured,
  mapGitHubOAuthCallbackError,
  parseGitHubOAuthState,
  pickVerifiedGitHubEmail,
} from "../auth/github.js";
import { sendOtpCode, verifyOtpCode } from "../auth/index.js";
import { db } from "../db/index.js";
import {
  resetPostHogServerClientForTests,
  setPostHogAnalyticsSinkForTests,
  type PostHogAnalyticsClient,
} from "../posthog-analytics.js";

const ORIG_ID = process.env.GITHUB_CLIENT_ID;
const ORIG_SECRET = process.env.GITHUB_CLIENT_SECRET;
const ORIG_REDIRECT = process.env.GITHUB_OAUTH_REDIRECT_URI;
const ORIG_BASE = process.env.PUBLIC_BASE_URL;

function restoreEnv() {
  if (ORIG_ID === undefined) delete process.env.GITHUB_CLIENT_ID;
  else process.env.GITHUB_CLIENT_ID = ORIG_ID;
  if (ORIG_SECRET === undefined) delete process.env.GITHUB_CLIENT_SECRET;
  else process.env.GITHUB_CLIENT_SECRET = ORIG_SECRET;
  if (ORIG_REDIRECT === undefined) delete process.env.GITHUB_OAUTH_REDIRECT_URI;
  else process.env.GITHUB_OAUTH_REDIRECT_URI = ORIG_REDIRECT;
  if (ORIG_BASE === undefined) delete process.env.PUBLIC_BASE_URL;
  else process.env.PUBLIC_BASE_URL = ORIG_BASE;
  resetPostHogServerClientForTests();
}

afterEach(() => {
  restoreEnv();
});

function enableGitHub() {
  process.env.GITHUB_CLIENT_ID = "gh-client-test";
  process.env.GITHUB_CLIENT_SECRET = "gh-secret-test";
  process.env.PUBLIC_BASE_URL = "https://webcrawl.app";
}

async function invoke(
  method: string,
  url: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; headers: Record<string, string | string[]>; body: string }> {
  const fakeReq = Object.assign(new EventEmitter(), {
    method,
    url,
    headers: {
      host: "webcrawl.app",
      "x-forwarded-proto": "https",
      ...headers,
    },
    socket: { remoteAddress: "127.0.0.1" },
    async *[Symbol.asyncIterator]() {},
  }) as unknown as IncomingMessage;

  let status = 200;
  const hdrs: Record<string, string | string[]> = {};
  const chunks: Buffer[] = [];
  const fakeRes = {
    writeHead(code: number, h?: Record<string, string | string[]>) {
      status = code;
      if (h) Object.assign(hdrs, h);
      return this;
    },
    setHeader(name: string, value: string | string[]) {
      hdrs[name] = value;
      return this;
    },
    end(chunk?: string | Buffer) {
      if (chunk !== undefined) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      return this;
    },
  } as unknown as ServerResponse;

  await handler(fakeReq, fakeRes);
  return {
    status,
    headers: hdrs,
    body: Buffer.concat(chunks).toString("utf8"),
  };
}

describe("isGitHubAuthConfigured", () => {
  it("requires both client id and secret", () => {
    assert.equal(isGitHubAuthConfigured({}), false);
    assert.equal(isGitHubAuthConfigured({ GITHUB_CLIENT_ID: "x" }), false);
    assert.equal(isGitHubAuthConfigured({ GITHUB_CLIENT_SECRET: "y" }), false);
    assert.equal(
      isGitHubAuthConfigured({
        GITHUB_CLIENT_ID: "x",
        GITHUB_CLIENT_SECRET: "y",
      }),
      true
    );
  });
});

describe("GitHub OAuth state", () => {
  it("round-trips a signed state with next path and mode", () => {
    enableGitHub();
    const { state, nonce, parsed } = createGitHubOAuthState({
      next: "/app/settings",
      mode: "signup",
    });
    assert.equal(parsed.mode, "signup");
    assert.equal(parsed.next, "/app/settings");
    const again = parseGitHubOAuthState(state, nonce);
    assert.ok(again);
    assert.equal(again!.mode, "signup");
    assert.equal(again!.next, "/app/settings");
    assert.equal(again!.nonce, nonce);
  });

  it("rejects tampered state, wrong nonce, and open redirects", () => {
    enableGitHub();
    const { state, nonce } = createGitHubOAuthState({ next: "/app", mode: "login" });
    assert.equal(parseGitHubOAuthState(state + "x", nonce), null);
    assert.equal(parseGitHubOAuthState(state, "wrong-nonce"), null);
    const bad = createGitHubOAuthState({ next: "https://evil.example", mode: "login" });
    assert.equal(bad.parsed.next, null);
  });
});

describe("pickVerifiedGitHubEmail", () => {
  it("prefers primary verified, then any verified", () => {
    assert.equal(
      pickVerifiedGitHubEmail([
        { email: "a@example.com", verified: false, primary: true },
        { email: "b@example.com", verified: true, primary: false },
        { email: "c@example.com", verified: true, primary: true },
      ]),
      "c@example.com"
    );
    assert.equal(
      pickVerifiedGitHubEmail([
        { email: "only@example.com", verified: true, primary: false },
      ]),
      "only@example.com"
    );
    assert.equal(
      pickVerifiedGitHubEmail([
        { email: "nope@example.com", verified: false, primary: true },
      ]),
      null
    );
  });
});

describe("github helpers", () => {
  it("builds authorize URL and maps callback errors", () => {
    const url = buildGitHubAuthorizeUrl({
      clientId: "abc",
      redirectUri: "https://webcrawl.app/v1/auth/github/callback",
      state: "st",
    });
    assert.match(url, /github\.com\/login\/oauth\/authorize/);
    assert.match(url, /client_id=abc/);
    assert.match(url, /scope=read%3Auser\+user%3Aemail|scope=read%3Auser%20user%3Aemail/);
    assert.equal(mapGitHubOAuthCallbackError("access_denied"), "github_cancelled");
    assert.equal(mapGitHubOAuthCallbackError("server_error"), "github_failed");
    assert.equal(
      githubAuthReturnPath("signup", "github_cancelled", "/app"),
      "/signup?error=github_cancelled&next=%2Fapp"
    );
    assert.equal(
      githubOAuthRedirectUri("https://webcrawl.app"),
      "https://webcrawl.app/v1/auth/github/callback"
    );
  });

  it("exchanges code and fetches identity via injectible fetch", async () => {
    enableGitHub();
    const token = await exchangeGitHubCode({
      code: "c",
      clientId: "id",
      clientSecret: "sec",
      redirectUri: "https://webcrawl.app/v1/auth/github/callback",
      fetchImpl: async () =>
        new Response(JSON.stringify({ access_token: "tok_abc" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    });
    assert.ok("accessToken" in token);
    assert.equal(token.accessToken, "tok_abc");

    const identity = await fetchGitHubIdentity({
      accessToken: "tok_abc",
      fetchImpl: async (input) => {
        const url = String(input);
        if (url.includes("/user/emails")) {
          return new Response(
            JSON.stringify([
              { email: "dev@example.com", primary: true, verified: true },
            ]),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({ id: 42, login: "dev", name: "Dev User", email: null }),
          { status: 200 }
        );
      },
    });
    assert.ok("profile" in identity);
    assert.equal(identity.profile.login, "dev");
    assert.equal(pickVerifiedGitHubEmail(identity.emails), "dev@example.com");
  });
});

describe("completeGitHubSignIn provisioning", () => {
  it("gives a new GitHub user credits, API key, session, and signup analytics", async () => {
    const captureCalls: Array<Record<string, unknown>> = [];
    const sink: PostHogAnalyticsClient = {
      capture(payload) {
        captureCalls.push(payload);
      },
      identify() {},
      async flush() {},
    };
    setPostHogAnalyticsSinkForTests(sink);

    const email = `github.new.${Date.now()}@example.com`;
    const result = await completeGitHubSignIn({
      email,
      name: "GitHub New",
    });
    assert.equal(result.success, true);
    assert.equal(result.isNewUser, true);
    assert.equal(result.user.email, email);
    assert.equal(result.user.creditsLimit, 1000);
    assert.equal(result.user.creditsUsed, 0);
    assert.ok(result.sessionToken.startsWith("wc_sess_"));
    assert.ok(result.apiKey?.startsWith("wc_live_"));

    const events = captureCalls.map((c) => c.event);
    assert.ok(events.includes("user_signed_up"));
    assert.ok(events.includes("api_key_created"));
    const signup = captureCalls.find((c) => c.event === "user_signed_up");
    assert.equal((signup?.properties as { provider?: string })?.provider, "github");
    assert.equal((signup?.properties as { signup_method?: string })?.signup_method, "github");
  });

  it("links to an existing email account without duplicating the user", async () => {
    const email = `github.link.${Date.now()}@example.com`;
    const otp = await sendOtpCode(email);
    const verified = await verifyOtpCode(email, otp.devCode!, { name: "Email First" });
    assert.equal(verified.isNewUser, true);
    const userId = verified.user!.id;

    const viaGithub = await completeGitHubSignIn({
      email,
      name: "From GitHub",
    });
    assert.equal(viaGithub.isNewUser, false);
    assert.equal(viaGithub.user.id, userId);
    assert.equal(viaGithub.user.email, email);

    const keys = await db.listApiKeysByUser(userId);
    assert.ok(keys.filter((k) => !k.revokedAt).length >= 1);
  });
});

describe("GitHub OAuth HTTP routes", () => {
  it("hides start when credentials are missing", async () => {
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;
    const res = await invoke("GET", "/v1/auth/github?mode=signup");
    assert.equal(res.status, 302);
    assert.equal(
      String(res.headers.Location),
      "/signup?error=github_unavailable"
    );
  });

  it("redirects to GitHub authorize when configured", async () => {
    enableGitHub();
    const res = await invoke("GET", "/v1/auth/github?mode=login&next=%2Fapp");
    assert.equal(res.status, 302);
    const loc = String(res.headers.Location);
    assert.match(loc, /^https:\/\/github\.com\/login\/oauth\/authorize\?/);
    assert.match(loc, /client_id=gh-client-test/);
    assert.match(String(res.headers["Set-Cookie"] || ""), /wc_github_oauth=/);
  });

  it("handles cancelled OAuth callback", async () => {
    enableGitHub();
    const { state, nonce } = createGitHubOAuthState({ mode: "login", next: "/app" });
    const res = await invoke(
      "GET",
      `/v1/auth/github/callback?error=access_denied&state=${encodeURIComponent(state)}`,
      { cookie: `wc_github_oauth=${nonce}` }
    );
    assert.equal(res.status, 302);
    assert.match(String(res.headers.Location), /error=github_cancelled/);
  });

  it("rejects bad state on callback", async () => {
    enableGitHub();
    const res = await invoke(
      "GET",
      "/v1/auth/github/callback?code=abc&state=not-valid",
      { cookie: "wc_github_oauth=nope" }
    );
    assert.equal(res.status, 302);
    assert.match(String(res.headers.Location), /error=github_state/);
  });
});
