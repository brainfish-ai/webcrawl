import assert from "node:assert/strict";
import crypto from "node:crypto";
import { beforeEach, describe, it } from "node:test";
import { resolveRequestAuth } from "../auth/index.js";
import { db, resetMemoryStoreForTests } from "../db/index.js";
import {
  handleAuthorizeGet,
  handleAuthorizePost,
  handleRegister,
  handleRevoke,
  handleToken,
} from "../mcp-oauth/handlers.js";
import { handleMcpRequest } from "../mcp-oauth/mcp-endpoint.js";
import { authorizationServerMetadata } from "../mcp-oauth/metadata.js";
import { safeNextPath } from "../mcp-oauth/next-path.js";
import { isAllowedRedirectUri, redirectUriMatches, redirectUrisEqual } from "../mcp-oauth/redirect-uri.js";
import { verifyPkce } from "../mcp-oauth/tokens.js";

const ORIGIN = "https://webcrawl.test";
const REDIRECT = "http://127.0.0.1:33418/callback";

const b64url = (b: Buffer) => b.toString("base64url");
function pkce() {
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

function form(body: Record<string, string>, extra: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/x`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", ...extra },
    body: new URLSearchParams(body).toString(),
  });
}

async function makeUserSession() {
  const { user } = await db.findOrCreateUserByEmail("oauth@example.com");
  const sessionToken = `wc_sess_${crypto.randomBytes(16).toString("hex")}`;
  const hash = crypto.createHash("sha256").update(sessionToken).digest("hex");
  await db.createSession(user.id, hash, new Date(Date.now() + 3600_000));
  return { user, cookie: `wc_session=${sessionToken}` };
}

async function register(redirectUris = [REDIRECT]): Promise<string> {
  const res = await handleRegister(
    new Request(`${ORIGIN}/oauth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: "Test <b>Client</b>", redirect_uris: redirectUris }),
    })
  );
  assert.equal(res.status, 201);
  return ((await res.json()) as { client_id: string }).client_id;
}

function authorizeQuery(clientId: string, challenge: string, over: Record<string, string> = {}) {
  return new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "st8",
    scope: "search scrape",
    ...over,
  });
}

/** Runs consent and returns the authorization code. */
async function getCode(clientId: string, cookie: string, challenge: string): Promise<string> {
  const q = authorizeQuery(clientId, challenge);
  const page = await handleAuthorizeGet(new Request(`${ORIGIN}/oauth/authorize?${q}`, { headers: { cookie } }));
  assert.equal(page.status, 200);
  const html = await page.text();
  const csrf = /name="csrf" value="([^"]+)"/.exec(html)?.[1];
  assert.ok(csrf);
  const post = await handleAuthorizePost(form({ ...Object.fromEntries(q), csrf, decision: "allow" }, { cookie }));
  assert.equal(post.status, 302);
  const loc = new URL(post.headers.get("location") as string);
  assert.equal(loc.searchParams.get("state"), "st8");
  const code = loc.searchParams.get("code");
  assert.ok(code);
  return code;
}

async function exchange(clientId: string, code: string, verifier: string) {
  return handleToken(
    form({ grant_type: "authorization_code", code, client_id: clientId, redirect_uri: REDIRECT, code_verifier: verifier })
  );
}

beforeEach(() => resetMemoryStoreForTests());

describe("redirect uri rules", () => {
  it("allows https, loopback http and app schemes only", () => {
    assert.ok(isAllowedRedirectUri("https://app.example.com/cb"));
    assert.ok(isAllowedRedirectUri("http://localhost:3000/cb"));
    assert.ok(isAllowedRedirectUri("cursor://anysphere.cursor-retrieval/oauth/callback"));
    assert.ok(!isAllowedRedirectUri("http://evil.com/cb"));
    assert.ok(!isAllowedRedirectUri("javascript:alert(1)"));
    assert.ok(!isAllowedRedirectUri("https://a.com/cb#frag"));
  });

  it("matches loopback ignoring port, but nothing else", () => {
    const reg = ["http://127.0.0.1:1111/callback"];
    assert.ok(redirectUriMatches(reg, "http://localhost:9999/callback"));
    assert.ok(!redirectUriMatches(reg, "http://127.0.0.1:1111/other"));
    assert.ok(!redirectUriMatches(["https://a.com/cb"], "https://a.com/cb2"));
    assert.ok(redirectUriMatches(["https://a.com/cb"], "https://a.com/cb"));
    // token step: loopback host aliases are equal only with same port/path
    assert.ok(redirectUrisEqual("http://localhost:5000/callback", "http://127.0.0.1:5000/callback"));
    assert.ok(!redirectUrisEqual("http://localhost:5000/callback", "http://127.0.0.1:5001/callback"));
    assert.ok(!redirectUrisEqual("http://localhost:5000/callback", "http://127.0.0.1:5000/other"));
    assert.ok(!redirectUrisEqual("https://a.com/cb", "https://b.com/cb"));
  });
});

describe("pkce and next path", () => {
  it("verifies S256 and rejects a wrong verifier", () => {
    const { verifier, challenge } = pkce();
    assert.ok(verifyPkce(verifier, challenge));
    assert.ok(!verifyPkce(b64url(crypto.randomBytes(32)), challenge));
    assert.ok(!verifyPkce("short", challenge));
  });

  it("only allows same-origin next paths", () => {
    assert.equal(safeNextPath("/oauth/authorize?a=b"), "/oauth/authorize?a=b");
    assert.equal(safeNextPath("//evil.com"), null);
    assert.equal(safeNextPath("https://evil.com"), null);
    assert.equal(safeNextPath("/\\evil.com"), null);
    assert.equal(safeNextPath(undefined), null);
  });
});

describe("metadata", () => {
  it("advertises S256 and public clients", () => {
    const m = authorizationServerMetadata(ORIGIN);
    assert.deepEqual(m.code_challenge_methods_supported, ["S256"]);
    assert.deepEqual(m.token_endpoint_auth_methods_supported, ["none"]);
    assert.equal(m.registration_endpoint, `${ORIGIN}/oauth/register`);
    assert.deepEqual(m.agent_auth, {
      skill: `${ORIGIN}/auth.md`,
      register_uri: `${ORIGIN}/oauth/register`,
      revocation_uri: `${ORIGIN}/oauth/revoke`,
      claim_uri: `${ORIGIN}/v1/auth/otp/verify`,
      identity_types_supported: ["identity_assertion"],
      identity_assertion: {
        assertion_types_supported: ["verified_email"],
        credential_types_supported: ["oauth_token", "api_key"],
        claim_uri: `${ORIGIN}/v1/auth/otp/verify`,
      },
    });
  });
});

describe("registration", () => {
  it("rejects missing or unsafe redirect uris", async () => {
    for (const body of [{}, { redirect_uris: ["http://evil.com/cb"] }]) {
      const res = await handleRegister(
        new Request(`${ORIGIN}/oauth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      );
      assert.equal(res.status, 400);
    }
  });
});

describe("authorize", () => {
  it("redirects to login with next when there is no session", async () => {
    const clientId = await register();
    const { challenge } = pkce();
    const res = await handleAuthorizeGet(new Request(`${ORIGIN}/oauth/authorize?${authorizeQuery(clientId, challenge)}`));
    assert.equal(res.status, 302);
    const loc = res.headers.get("location") as string;
    assert.match(loc, /^\/login\?next=%2Foauth%2Fauthorize/);
  });

  it("never redirects for an unregistered redirect_uri", async () => {
    const clientId = await register();
    const { cookie } = await makeUserSession();
    const { challenge } = pkce();
    const q = authorizeQuery(clientId, challenge, { redirect_uri: "https://attacker.example/cb" });
    const res = await handleAuthorizeGet(new Request(`${ORIGIN}/oauth/authorize?${q}`, { headers: { cookie } }));
    assert.equal(res.status, 400);
    assert.equal(res.headers.get("location"), null);
  });

  it("escapes the client name on the consent page", async () => {
    const clientId = await register();
    const { cookie } = await makeUserSession();
    const { challenge } = pkce();
    const res = await handleAuthorizeGet(
      new Request(`${ORIGIN}/oauth/authorize?${authorizeQuery(clientId, challenge)}`, { headers: { cookie } })
    );
    const html = await res.text();
    assert.ok(!html.includes("<b>Client</b>"));
    assert.ok(html.includes("&lt;b&gt;Client&lt;/b&gt;"));
  });

  it("rejects a bad CSRF token and a non-S256 challenge method", async () => {
    const clientId = await register();
    const { cookie } = await makeUserSession();
    const { challenge } = pkce();
    const q = authorizeQuery(clientId, challenge);
    const bad = await handleAuthorizePost(form({ ...Object.fromEntries(q), csrf: "1.zzz", decision: "allow" }, { cookie }));
    assert.equal(bad.status, 403);
    const plain = await handleAuthorizeGet(
      new Request(`${ORIGIN}/oauth/authorize?${authorizeQuery(clientId, challenge, { code_challenge_method: "plain" })}`, { headers: { cookie } })
    );
    assert.equal(plain.status, 302);
    assert.match(plain.headers.get("location") as string, /error=invalid_request/);
  });

  it("returns access_denied when the user cancels", async () => {
    const clientId = await register();
    const { cookie } = await makeUserSession();
    const { challenge } = pkce();
    const q = authorizeQuery(clientId, challenge);
    const page = await handleAuthorizeGet(new Request(`${ORIGIN}/oauth/authorize?${q}`, { headers: { cookie } }));
    const csrf = /name="csrf" value="([^"]+)"/.exec(await page.text())?.[1] as string;
    const res = await handleAuthorizePost(form({ ...Object.fromEntries(q), csrf, decision: "deny" }, { cookie }));
    assert.match(res.headers.get("location") as string, /error=access_denied/);
  });
});

describe("token lifecycle", () => {
  it("exchanges a code once, then authenticates through resolveRequestAuth", async () => {
    const clientId = await register();
    const { user, cookie } = await makeUserSession();
    const { verifier, challenge } = pkce();
    const code = await getCode(clientId, cookie, challenge);

    const ok = await exchange(clientId, code, verifier);
    assert.equal(ok.status, 200);
    const tok = (await ok.json()) as { access_token: string; refresh_token: string; scope: string; expires_in: number };
    assert.match(tok.access_token, /^wc_mcp_/);
    assert.equal(tok.scope, "search scrape");
    assert.equal(tok.expires_in, 3600);

    const auth = await resolveRequestAuth({ headers: { authorization: `Bearer ${tok.access_token}` } } as never);
    assert.equal(auth.authenticated, true);
    assert.equal(auth.user?.id, user.id);

    const replay = await exchange(clientId, code, verifier);
    assert.equal(replay.status, 400);
    assert.equal(((await replay.json()) as { error: string }).error, "invalid_grant");
  });

  it("burns the code on a wrong verifier", async () => {
    const clientId = await register();
    const { cookie } = await makeUserSession();
    const { verifier, challenge } = pkce();
    const code = await getCode(clientId, cookie, challenge);
    const wrong = await exchange(clientId, code, b64url(crypto.randomBytes(32)));
    assert.equal(wrong.status, 400);
    const retry = await exchange(clientId, code, verifier);
    assert.equal(retry.status, 400);
  });

  it("rotates refresh tokens and revokes the grant on reuse", async () => {
    const clientId = await register();
    const { cookie } = await makeUserSession();
    const { verifier, challenge } = pkce();
    const first = (await (await exchange(clientId, await getCode(clientId, cookie, challenge), verifier)).json()) as {
      access_token: string;
      refresh_token: string;
    };
    const refresh = (rt: string) => handleToken(form({ grant_type: "refresh_token", refresh_token: rt, client_id: clientId }));

    const second = await refresh(first.refresh_token);
    assert.equal(second.status, 200);
    const next = (await second.json()) as { access_token: string; refresh_token: string };
    assert.notEqual(next.refresh_token, first.refresh_token);

    const reuse = await refresh(first.refresh_token);
    assert.equal(reuse.status, 400);

    const dead = await resolveRequestAuth({ headers: { authorization: `Bearer ${next.access_token}` } } as never);
    assert.equal(dead.authenticated, false);
    assert.equal((await refresh(next.refresh_token)).status, 400);
  });

  it("revokes an access token", async () => {
    const clientId = await register();
    const { cookie } = await makeUserSession();
    const { verifier, challenge } = pkce();
    const tok = (await (await exchange(clientId, await getCode(clientId, cookie, challenge), verifier)).json()) as {
      access_token: string;
    };
    const rev = await handleRevoke(form({ token: tok.access_token }));
    assert.equal(rev.status, 200);
    const auth = await resolveRequestAuth({ headers: { authorization: `Bearer ${tok.access_token}` } } as never);
    assert.equal(auth.authenticated, false);
  });

  it("rejects a code presented by another client", async () => {
    const a = await register();
    const b = await register();
    const { cookie } = await makeUserSession();
    const { verifier, challenge } = pkce();
    const code = await getCode(a, cookie, challenge);
    assert.equal((await exchange(b, code, verifier)).status, 400);
  });
});

describe("/mcp endpoint", () => {
  const rpc = (token: string | null, body: unknown) =>
    handleMcpRequest(
      new Request(`${ORIGIN}/mcp`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      })
    );
  const init = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "0" } } };

  it("answers 401 with a WWW-Authenticate pointer when unauthenticated", async () => {
    const res = await rpc(null, init);
    assert.equal(res.status, 401);
    assert.match(res.headers.get("www-authenticate") as string, /resource_metadata="https:\/\/webcrawl\.test\/\.well-known\/oauth-protected-resource"/);
  });

  it("rejects an unknown token", async () => {
    const res = await rpc("wc_mcp_nope", init);
    assert.equal(res.status, 401);
  });

  it("lists every tool for an OAuth token and for a wc_live_ key", async () => {
    const clientId = await register();
    const { user, cookie } = await makeUserSession();
    const { verifier, challenge } = pkce();
    const tok = (await (await exchange(clientId, await getCode(clientId, cookie, challenge), verifier)).json()) as { access_token: string };
    const { createApiKeyForUser } = await import("../auth/index.js");
    const key = await createApiKeyForUser(user.id, "k");

    for (const token of [tok.access_token, key.rawKey]) {
      const res = await rpc(token, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { result: { tools: Array<{ name: string }> } };
      assert.deepEqual(body.result.tools.map((t) => t.name).sort(), [
        "search_categories",
        "web_crawl",
        "web_extract",
        "web_map",
        "web_monitor",
        "web_parse",
        "web_parse_status",
        "web_read",
        "web_rerank",
        "web_search",
      ]);
    }
  });
});

