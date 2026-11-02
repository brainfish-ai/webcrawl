import crypto from "node:crypto";
import { hashSecret, parseCookies } from "../auth/index.js";
import { db } from "../db/index.js";
import type { DbUser } from "../db/index.js";
import { getOrigin } from "./metadata.js";
import { isAllowedRedirectUri, redirectUriMatches } from "./redirect-uri.js";
import {
  OAuthError,
  exchangeAuthorizationCode,
  issueAuthorizationCode,
  normalizeScopes,
  refreshAccessToken,
  revokeToken,
} from "./tokens.js";

const CSRF_TTL_MS = 10 * 60 * 1000;
const MAX_REDIRECT_URIS = 10;

const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function oauthError(e: unknown): Response {
  if (e instanceof OAuthError) {
    return json({ error: e.code, error_description: e.message }, e.status);
  }
  return json({ error: "server_error", error_description: "Unexpected error" }, 500);
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Reads a form-encoded or JSON body into a flat string map. */
async function readParams(req: Request): Promise<Record<string, string>> {
  const type = req.headers.get("content-type") || "";
  const text = await req.text();
  const out: Record<string, string> = {};
  if (type.includes("application/json")) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) if (typeof v === "string") out[k] = v;
    } catch {
      /* empty */
    }
    return out;
  }
  new URLSearchParams(text).forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

// ---------------------------------------------------------------------------
// POST /oauth/register  (RFC 7591 dynamic client registration, public clients)
// ---------------------------------------------------------------------------
export async function handleRegister(req: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "invalid_client_metadata", error_description: "Body must be JSON" }, 400);
  }
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map(String) : [];
  if (uris.length === 0 || uris.length > MAX_REDIRECT_URIS) {
    return json({ error: "invalid_redirect_uri", error_description: "Provide 1-10 redirect_uris" }, 400);
  }
  if (!uris.every(isAllowedRedirectUri)) {
    return json({ error: "invalid_redirect_uri", error_description: "redirect_uris must be https, loopback http, or an app scheme" }, 400);
  }
  const clientName = typeof body.client_name === "string" ? body.client_name.slice(0, 100) : null;
  const clientId = `wc_client_${crypto.randomBytes(16).toString("hex")}`;
  const client = await db.insertOauthClient({ clientId, clientName, redirectUris: uris });
  return json(
    {
      client_id: client.clientId,
      client_name: client.clientName ?? undefined,
      redirect_uris: client.redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      client_id_issued_at: Math.floor(Date.parse(client.createdAt) / 1000),
    },
    201
  );
}

// ---------------------------------------------------------------------------
// /oauth/authorize
// ---------------------------------------------------------------------------
interface AuthorizeParams {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
  scope: string;
}

// Same mark as app/icon.svg, inlined so the consent page needs no extra request.
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#1b1631"/><g stroke-linejoin="round" stroke-linecap="round" fill="none" stroke-width="3"><path d="M5 21.5L16 27.5L27 21.5" stroke="#8a80b8"/><path d="M5 16L16 22L27 16" stroke="#c9b8ff"/></g><path d="M16 4.5L27 10.5L16 16.5L5 10.5Z" fill="#8b6cff" stroke="#8b6cff" stroke-width="2" stroke-linejoin="round"/></svg>`;

function pageHtml(title: string, inner: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>
<style>
:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f7f9;color:#14121f;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;padding:24px}
main{width:100%;max-width:420px;background:#fff;border:1px solid #e4e3ec;border-radius:12px;padding:32px}
h1{font-size:20px;margin:0 0 8px;letter-spacing:-.01em}
p{margin:0 0 16px;color:#4a4860}
ul{margin:0 0 20px;padding:0;list-style:none;border:1px solid #e4e3ec;border-radius:8px}
li{padding:10px 12px;border-bottom:1px solid #e4e3ec}li:last-child{border-bottom:0}
li b{display:block;font-weight:600}li span{color:#6b6983;font-size:13px}
.who{font-size:13px;color:#6b6983;margin-bottom:20px}
.row{display:flex;gap:8px}
button{flex:1;font:inherit;font-weight:600;padding:10px 14px;border-radius:8px;border:1px solid #e4e3ec;background:#fff;color:#14121f;cursor:pointer}
button.primary{background:#5b3df5;border-color:#5b3df5;color:#fff}
button:focus-visible{outline:2px solid #5b3df5;outline-offset:2px}
.logo{display:flex;align-items:center;gap:10px;margin:0 0 20px;font-weight:700;font-size:16px;letter-spacing:-.01em}
.logo svg{width:32px;height:32px;flex:none}
</style></head><body><main><div class="logo">${LOGO_SVG}<span>Webcrawl</span></div>${inner}</main></body></html>`;
}

function errorPage(message: string, status = 400): Response {
  return new Response(
    pageHtml("Authorization error", `<h1>Can't connect</h1><p>${escapeHtml(message)}</p><p class="who">Close this tab and try again from your app.</p>`),
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

function redirectWith(redirectUri: string, params: Record<string, string>): Response {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  return new Response(null, { status: 302, headers: { Location: u.toString(), "Cache-Control": "no-store" } });
}

async function sessionUser(req: Request): Promise<{ user: DbUser; token: string } | null> {
  const token = parseCookies(req.headers.get("cookie") || undefined).wc_session;
  if (!token) return null;
  const session = await db.getSessionByTokenHash(hashSecret(token));
  if (!session) return null;
  const user = await db.getUserById(session.userId);
  return user ? { user, token } : null;
}

function csrfFor(sessionToken: string, p: AuthorizeParams, exp: number): string {
  const mac = crypto
    .createHmac("sha256", sessionToken)
    .update(["wc-oauth-consent", p.clientId, p.redirectUri, p.codeChallenge, p.state, p.scope, String(exp)].join("\n"))
    .digest("base64url");
  return `${exp}.${mac}`;
}

function csrfValid(sessionToken: string, p: AuthorizeParams, token: string): boolean {
  const [expStr] = token.split(".");
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = Buffer.from(csrfFor(sessionToken, p, exp));
  const given = Buffer.from(token);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

/** Validates client + redirect first. A bad client or URI must never redirect. */
async function validateAuthorize(
  src: (k: string) => string
): Promise<{ ok: true; p: AuthorizeParams; clientName: string } | { ok: false; res: Response }> {
  const p: AuthorizeParams = {
    clientId: src("client_id"),
    redirectUri: src("redirect_uri"),
    codeChallenge: src("code_challenge"),
    state: src("state"),
    scope: src("scope"),
  };
  if (!p.clientId || !p.redirectUri) return { ok: false, res: errorPage("Missing client_id or redirect_uri.") };
  const client = await db.getOauthClient(p.clientId);
  if (!client) return { ok: false, res: errorPage("Unknown client. Re-add the server in your app.") };
  if (!redirectUriMatches(client.redirectUris, p.redirectUri)) {
    return { ok: false, res: errorPage("redirect_uri is not registered for this client.") };
  }
  if (src("response_type") !== "code") {
    return { ok: false, res: redirectWith(p.redirectUri, { error: "unsupported_response_type", state: p.state }) };
  }
  if (!p.codeChallenge || src("code_challenge_method") !== "S256") {
    return { ok: false, res: redirectWith(p.redirectUri, { error: "invalid_request", error_description: "PKCE S256 is required", state: p.state }) };
  }
  return { ok: true, p, clientName: client.clientName || "An MCP client" };
}

const SCOPE_COPY: Record<string, [string, string]> = {
  search: ["Search the web", "Run searches, including flights, hotels and shopping"],
  scrape: ["Read pages", "Fetch a page and return it as markdown"],
  crawl: ["Crawl sites", "Map a site and read several of its pages"],
  extract: ["Extract data", "Pull structured data from a page"],
};

export async function handleAuthorizeGet(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const v = await validateAuthorize((k) => url.searchParams.get(k) || "");
  if (!v.ok) return v.res;
  const me = await sessionUser(req);
  if (!me) {
    const next = `${url.pathname}${url.search}`;
    return new Response(null, {
      status: 302,
      headers: { Location: `/login?next=${encodeURIComponent(next)}`, "Cache-Control": "no-store" },
    });
  }
  const scopes = normalizeScopes(v.p.scope);
  // Bind the CSRF token to the normalized scope string, which is what the form posts back.
  const csrf = csrfFor(me.token, { ...v.p, scope: scopes.join(" ") }, Date.now() + CSRF_TTL_MS);
  const hidden = (n: string, val: string) => `<input type="hidden" name="${n}" value="${escapeHtml(val)}">`;
  const items = scopes
    .map((s) => `<li><b>${escapeHtml(SCOPE_COPY[s]?.[0] ?? s)}</b><span>${escapeHtml(SCOPE_COPY[s]?.[1] ?? "")}</span></li>`)
    .join("");
  const html = pageHtml(
    "Authorize Webcrawl",
    `<h1>Connect ${escapeHtml(v.clientName)} to Webcrawl</h1>
<p>${escapeHtml(v.clientName)} will be able to:</p>
<ul>${items}</ul>
<p class="who">Signed in as ${escapeHtml(me.user.email)}. Usage counts against your Webcrawl credits.</p>
<form method="post" action="/oauth/authorize">
${hidden("client_id", v.p.clientId)}${hidden("redirect_uri", v.p.redirectUri)}${hidden("code_challenge", v.p.codeChallenge)}${hidden("code_challenge_method", "S256")}${hidden("response_type", "code")}${hidden("state", v.p.state)}${hidden("scope", scopes.join(" "))}${hidden("csrf", csrf)}
<div class="row"><button type="submit" name="decision" value="deny">Cancel</button><button class="primary" type="submit" name="decision" value="allow">Allow access</button></div>
</form>`
  );
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "frame-ancestors 'none'",
    },
  });
}

export async function handleAuthorizePost(req: Request): Promise<Response> {
  const params = await readParams(req);
  const v = await validateAuthorize((k) => params[k] || "");
  if (!v.ok) return v.res;
  const me = await sessionUser(req);
  if (!me) return errorPage("Your session expired. Start again from your app.", 401);
  if (!params.csrf || !csrfValid(me.token, { ...v.p, scope: params.scope || "" }, params.csrf)) {
    return errorPage("This approval page expired. Start again from your app.", 403);
  }
  if (params.decision !== "allow") {
    return redirectWith(v.p.redirectUri, { error: "access_denied", state: v.p.state });
  }
  const code = await issueAuthorizationCode({
    clientId: v.p.clientId,
    userId: me.user.id,
    redirectUri: v.p.redirectUri,
    codeChallenge: v.p.codeChallenge,
    scopes: normalizeScopes(params.scope),
  });
  return redirectWith(v.p.redirectUri, { code, state: v.p.state });
}

// ---------------------------------------------------------------------------
// POST /oauth/token, POST /oauth/revoke
// ---------------------------------------------------------------------------
export async function handleToken(req: Request): Promise<Response> {
  const p = await readParams(req);
  try {
    if (p.grant_type === "authorization_code") {
      if (!p.code || !p.client_id || !p.redirect_uri || !p.code_verifier) {
        throw new OAuthError("invalid_request", "code, client_id, redirect_uri and code_verifier are required");
      }
      return json(
        await exchangeAuthorizationCode({
          code: p.code,
          clientId: p.client_id,
          redirectUri: p.redirect_uri,
          codeVerifier: p.code_verifier,
        }),
        200,
        { Pragma: "no-cache" }
      );
    }
    if (p.grant_type === "refresh_token") {
      if (!p.refresh_token || !p.client_id) throw new OAuthError("invalid_request", "refresh_token and client_id are required");
      return json(await refreshAccessToken({ refreshToken: p.refresh_token, clientId: p.client_id }), 200, { Pragma: "no-cache" });
    }
    throw new OAuthError("unsupported_grant_type", "Use authorization_code or refresh_token");
  } catch (e) {
    return oauthError(e);
  }
}

export async function handleRevoke(req: Request): Promise<Response> {
  const p = await readParams(req);
  if (p.token) await revokeToken(p.token);
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}

export { getOrigin };
