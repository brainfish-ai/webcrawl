import crypto from "node:crypto";
import { db } from "../db/index.js";
import type { DbOauthCode } from "../db/index.js";
import { redirectUrisEqual } from "./redirect-uri.js";

export const ACCESS_TOKEN_PREFIX = "wc_mcp_";
export const REFRESH_TOKEN_PREFIX = "wc_mcr_";
export const ACCESS_TTL_MS = 60 * 60 * 1000; // 1 hour
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const SUPPORTED_SCOPES = ["search", "scrape", "crawl", "extract"] as const;

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function randomToken(prefix: string): string {
  return `${prefix}${crypto.randomBytes(32).toString("base64url")}`;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** PKCE S256: base64url(sha256(verifier)) must equal the stored challenge. */
export function verifyPkce(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  const computed = crypto.createHash("sha256").update(verifier).digest("base64url");
  return safeEqual(computed, challenge);
}

export function normalizeScopes(requested: string | undefined | null): string[] {
  const asked = (requested ?? "").split(/[\s,]+/).filter(Boolean);
  const valid = asked.filter((s) => (SUPPORTED_SCOPES as readonly string[]).includes(s));
  return valid.length > 0 ? Array.from(new Set(valid)) : [...SUPPORTED_SCOPES];
}

export interface TokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
}

export class OAuthError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400
  ) {
    super(message);
  }
}

export async function issueAuthorizationCode(params: {
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
}): Promise<string> {
  const code = randomToken("wc_code_");
  const record: DbOauthCode = {
    codeHash: sha256(code),
    clientId: params.clientId,
    userId: params.userId,
    redirectUri: params.redirectUri,
    codeChallenge: params.codeChallenge,
    scopes: params.scopes,
    expiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString(),
  };
  await db.insertOauthCode(record);
  return code;
}

function buildResponse(access: string, refresh: string, scopes: string[]): TokenResponse {
  return {
    access_token: access,
    token_type: "Bearer",
    expires_in: Math.floor(ACCESS_TTL_MS / 1000),
    refresh_token: refresh,
    scope: scopes.join(" "),
  };
}

export async function exchangeAuthorizationCode(params: {
  code: string;
  clientId: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<TokenResponse> {
  // Consumed before any other check, so a wrong verifier still burns the code.
  const record = await db.consumeOauthCode(sha256(params.code));
  if (!record) throw new OAuthError("invalid_grant", "Authorization code is invalid, expired or already used");
  if (record.clientId !== params.clientId) throw new OAuthError("invalid_grant", "Code was issued to a different client");
  if (!redirectUrisEqual(record.redirectUri, params.redirectUri)) throw new OAuthError("invalid_grant", "redirect_uri does not match the authorization request");
  if (!verifyPkce(params.codeVerifier, record.codeChallenge)) throw new OAuthError("invalid_grant", "PKCE verification failed");
  const user = await db.getUserById(record.userId);
  if (!user) throw new OAuthError("invalid_grant", "User no longer exists");

  const access = randomToken(ACCESS_TOKEN_PREFIX);
  const refresh = randomToken(REFRESH_TOKEN_PREFIX);
  await db.createOauthGrant({
    userId: record.userId,
    clientId: record.clientId,
    scopes: record.scopes,
    accessHash: sha256(access),
    accessExpiresAt: new Date(Date.now() + ACCESS_TTL_MS).toISOString(),
    refreshHash: sha256(refresh),
    refreshExpiresAt: new Date(Date.now() + REFRESH_TTL_MS).toISOString(),
  });
  return buildResponse(access, refresh, record.scopes);
}

/** Rotates the refresh token. Presenting a rotated-out token revokes the whole grant. */
export async function refreshAccessToken(params: {
  refreshToken: string;
  clientId: string;
}): Promise<TokenResponse> {
  const hash = sha256(params.refreshToken);
  const found = await db.findOauthGrantByRefreshHash(hash);
  if (!found) throw new OAuthError("invalid_grant", "Refresh token is invalid");
  const { grant, matched } = found;
  if (grant.clientId !== params.clientId) throw new OAuthError("invalid_grant", "Refresh token was issued to a different client");
  if (matched === "previous") {
    await db.revokeOauthGrant(grant.id);
    throw new OAuthError("invalid_grant", "Refresh token reuse detected; the grant was revoked");
  }
  if (grant.revokedAt || new Date(grant.refreshExpiresAt).getTime() <= Date.now()) {
    throw new OAuthError("invalid_grant", "Refresh token is revoked or expired");
  }
  const user = await db.getUserById(grant.userId);
  if (!user) throw new OAuthError("invalid_grant", "User no longer exists");

  const access = randomToken(ACCESS_TOKEN_PREFIX);
  const refresh = randomToken(REFRESH_TOKEN_PREFIX);
  await db.rotateOauthGrant(grant.id, {
    accessHash: sha256(access),
    accessExpiresAt: new Date(Date.now() + ACCESS_TTL_MS).toISOString(),
    refreshHash: sha256(refresh),
    refreshExpiresAt: new Date(Date.now() + REFRESH_TTL_MS).toISOString(),
    previousRefreshHash: hash,
  });
  return buildResponse(access, refresh, grant.scopes);
}

/** RFC 7009: revoking an unknown token is not an error. */
export async function revokeToken(token: string): Promise<void> {
  const hash = sha256(token);
  const byAccess = await db.findOauthGrantByAccessHash(hash);
  if (byAccess) {
    await db.revokeOauthGrant(byAccess.id);
    return;
  }
  const byRefresh = await db.findOauthGrantByRefreshHash(hash);
  if (byRefresh) await db.revokeOauthGrant(byRefresh.grant.id);
}
