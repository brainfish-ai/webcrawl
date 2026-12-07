import crypto from "node:crypto";
import type { IncomingMessage } from "node:http";
import { db, type DbApiKey, type DbUser } from "../db/index.js";
import {
  trackApiKeyCreated,
  trackUserLoggedIn,
  trackUserSignedUp,
  type ApiKeySource,
  type AuthMethod,
  type AuthProvider,
} from "../posthog-analytics.js";
import { mailer, type MailTransport } from "./mailer.js";
import { reviewerLoginCode } from "./reviewer.js";

export { mailer, Mailer } from "./mailer.js";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const SESSION_COOKIE_MAX_AGE_SEC = Math.floor(SESSION_TTL_MS / 1000);
const API_KEY_CACHE_TTL_MS = 30_000; // 30-second hot cache for Bearer wc_live_...

export type AuthAttribution = {
  method?: AuthMethod;
  provider?: AuthProvider;
};

interface CachedAuthEntry {
  user: DbUser;
  apiKey?: DbApiKey;
  expiresAt: number;
}

const apiKeyAuthCache = new Map<string, CachedAuthEntry>();

export function hashSecret(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function hashOtp(email: string, code: string): string {
  return hashSecret(`${email.trim().toLowerCase()}:${code.trim()}`);
}

export function invalidateAuthCache(): void {
  apiKeyAuthCache.clear();
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) && clean.length <= 254;
}

/**
 * Generates and sends a 6-digit OTP verification code via Resend.
 */
export async function sendOtpCode(
  rawEmail: string,
  ipAddress?: string
): Promise<{
  success: boolean;
  email: string;
  expiresInSeconds: number;
  transport: MailTransport;
  previewUrl?: string;
  devCode?: string;
  error?: string;
}> {
  const email = rawEmail.trim().toLowerCase();
  if (!isValidEmail(email)) {
    return {
      success: false,
      email,
      expiresInSeconds: 0,
      transport: "console",
      error: "Please enter a valid email address",
    };
  }

  const reviewerCode = reviewerLoginCode(email);
  const code = reviewerCode ?? String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtp(email, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await db.insertOtpCode(email, codeHash, expiresAt, ipAddress);

  // Reviewer login: store the fixed code like any other so verify (attempt limit,
  // expiry) is unchanged, but send no email and never echo the code back.
  if (reviewerCode) {
    return {
      success: true,
      email,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      transport: "console",
    };
  }

  const mailResult = await mailer.sendOtpEmail({
    to: email,
    code,
    expiresInMinutes: 10,
  });

  // Expose `devCode` when RESEND_API_KEY is not configured so local Docker / preview sign-in is frictionless
  const includeDevCode =
    !process.env.RESEND_API_KEY ||
    process.env.WEBCRAWL_EXPOSE_DEV_OTP === "true" ||
    mailResult.transport !== "resend";

  return {
    success: true,
    email,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    transport: mailResult.transport,
    previewUrl: mailResult.previewUrl,
    ...(includeDevCode ? { devCode: code } : {}),
  };
}

/**
 * Verifies a 6-digit Email OTP code, provisions user with 1,000 monthly credits,
 * creates a default API key on first signup, and starts an authenticated session.
 */
export async function verifyOtpCode(
  rawEmail: string,
  rawCode: string,
  meta?: { userAgent?: string; ipAddress?: string; name?: string }
): Promise<{
  success: boolean;
  user?: DbUser;
  sessionToken?: string;
  apiKey?: string;
  apiKeys?: Array<Omit<DbApiKey, "keyHash">>;
  isNewUser?: boolean;
  error?: string;
}> {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.trim().replace(/\s+/g, "");
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    return {
      success: false,
      error: "Invalid email or 6-digit verification code",
    };
  }

  const activeOtp = await db.getLatestActiveOtp(email);
  if (!activeOtp) {
    return {
      success: false,
      error: "Verification code expired or not found. Please request a new code.",
    };
  }

  if (activeOtp.attempts >= MAX_OTP_ATTEMPTS) {
    await db.consumeOtpCode(activeOtp.id);
    return {
      success: false,
      error: "Too many failed attempts. Please request a new verification code.",
    };
  }

  const expectedHash = Buffer.from(activeOtp.codeHash, "utf8");
  const candidateHash = Buffer.from(hashOtp(email, code), "utf8");
  const isMatch =
    expectedHash.length === candidateHash.length &&
    crypto.timingSafeEqual(expectedHash, candidateHash);

  if (!isMatch) {
    await db.incrementOtpAttempts(activeOtp.id);
    return {
      success: false,
      error: "Incorrect verification code. Please check the 6-digit code and try again.",
    };
  }

  await db.consumeOtpCode(activeOtp.id);

  return establishAuthenticatedSession(email, {
    userAgent: meta?.userAgent,
    ipAddress: meta?.ipAddress,
    name: meta?.name,
    auth: { method: "email_otp", provider: "email" },
  });
}

/**
 * Provisions (or resumes) a user by verified email: free monthly credits on
 * first insert, default API key when missing, session cookie token, and
 * signup/login analytics. Shared by email OTP and GitHub OAuth.
 */
export async function establishAuthenticatedSession(
  rawEmail: string,
  meta?: {
    userAgent?: string;
    ipAddress?: string;
    name?: string;
    auth?: AuthAttribution;
  }
): Promise<{
  success: true;
  user: DbUser;
  sessionToken: string;
  apiKey?: string;
  apiKeys: Array<Omit<DbApiKey, "keyHash">>;
  isNewUser: boolean;
}> {
  const email = rawEmail.trim().toLowerCase();
  const method = meta?.auth?.method ?? "email_otp";
  const provider = meta?.auth?.provider ?? "email";

  const { user, isNewUser } = await db.findOrCreateUserByEmail(
    email,
    meta?.name
  );

  // Ensure user has at least one active API key, and always mint a fresh raw key
  // when none is available in plaintext so CLI `webcrawl login --email` receives a usable `wc_live_...` key.
  let existingKeys = await db.listApiKeysByUser(user.id);
  const activeKeys = existingKeys.filter((k) => !k.revokedAt);
  let newlyCreatedRawKey: string | undefined;

  if (activeKeys.length === 0) {
    const created = await createApiKeyForUser(user.id, "Default API Key", undefined, {
      source: "signup_default",
    });
    newlyCreatedRawKey = created.rawKey;
    existingKeys = await db.listApiKeysByUser(user.id);
  } else if (meta?.userAgent?.includes("webcrawl-cli") || meta?.userAgent?.includes("webcrawl-client")) {
    const created = await createApiKeyForUser(user.id, "CLI API Key", undefined, {
      source: "cli",
    });
    newlyCreatedRawKey = created.rawKey;
    existingKeys = await db.listApiKeysByUser(user.id);
  }

  const sessionToken = `wc_sess_${crypto.randomBytes(24).toString("hex")}`;
  const sessionTokenHash = hashSecret(sessionToken);
  await db.createSession(
    user.id,
    sessionTokenHash,
    new Date(Date.now() + SESSION_TTL_MS),
    meta?.userAgent,
    meta?.ipAddress
  );

  // Server-side so CLI/MCP OTP verify (and GitHub OAuth) are covered; isNewUser is the DB insert flag.
  if (isNewUser) {
    trackUserSignedUp(user, { method, provider });
  } else {
    trackUserLoggedIn(user, { method, provider });
  }

  return {
    success: true,
    user,
    sessionToken,
    apiKey: newlyCreatedRawKey,
    apiKeys: existingKeys.map(({ keyHash: _kh, ...rest }) => rest),
    isNewUser,
  };
}

export async function createApiKeyForUser(
  userId: string,
  name = "API Key",
  scopes?: string[],
  options?: { source?: ApiKeySource }
): Promise<{ rawKey: string; record: Omit<DbApiKey, "keyHash"> }> {
  const randomSecret = crypto.randomBytes(20).toString("hex");
  const rawKey = `wc_live_${randomSecret}`;
  const keyPrefix = `wc_live_${randomSecret.slice(0, 8)}...${randomSecret.slice(-4)}`;
  const keyHash = hashSecret(rawKey);

  const created = await db.insertApiKey(
    userId,
    name.trim() || "API Key",
    keyPrefix,
    keyHash,
    scopes
  );
  invalidateAuthCache();
  const { keyHash: _kh, ...record } = created;

  if (options?.source) {
    trackApiKeyCreated(userId, {
      source: options.source,
      keyId: record.id,
      keyName: record.name,
      keyPrefix: record.keyPrefix,
    });
  }

  return { rawKey, record };
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

export type AuthVia = "api_key" | "mcp_oauth" | "session" | "system";

export interface RequestAuthContext {
  authenticated: boolean;
  isSystemKey: boolean;
  isAnonymousAllowed: boolean;
  user?: DbUser;
  apiKey?: DbApiKey;
  sessionTokenHash?: string;
  /** How the request was authenticated — used for usage attribution. */
  authVia?: AuthVia;
  /** OAuth MCP client display name when authVia is mcp_oauth. */
  mcpClientName?: string;
  error?: string;
}

/**
 * Resolves authentication from:
 * 1. `Authorization: Bearer wc_live_...` or `X-API-Key: wc_live_...`
 * 2. `Authorization: Bearer wc_mcp_...` (OAuth access token from the hosted MCP flow)
 * 3. `Authorization: Bearer wc_sess_...` or `wc_session` cookie
 * 3. Master `WEBCRAWL_API_KEY` env var (for internal `brainfish-platform` service calls)
 */
export async function resolveRequestAuth(
  req: IncomingMessage
): Promise<RequestAuthContext> {
  const authHeader = String(req.headers.authorization || "").trim();
  const xApiKey = String(req.headers["x-api-key"] || "").trim();
  const bearerToken = authHeader.replace(/^Bearer\s+/i, "").trim();
  const cookies = parseCookies(req.headers.cookie);
  const token = bearerToken || xApiKey || cookies.wc_session || "";

  // 1. Check master system key (`WEBCRAWL_API_KEY`) for internal Brainfish service calls
  const masterKey = process.env.WEBCRAWL_API_KEY;
  if (masterKey && token && token.length === masterKey.length) {
    const isSystemMatch = crypto.timingSafeEqual(
      Buffer.from(token),
      Buffer.from(masterKey)
    );
    if (isSystemMatch) {
      return {
        authenticated: true,
        isSystemKey: true,
        isAnonymousAllowed: true,
        authVia: "system",
      };
    }
  }

  // 2. Check user API key (`wc_live_...`)
  if (token.startsWith("wc_live_")) {
    const tokenHash = hashSecret(token);
    const found = await db.findActiveApiKeyByHash(tokenHash);
    if (!found || found.apiKey.revokedAt) {
      apiKeyAuthCache.delete(tokenHash);
      return {
        authenticated: false,
        isSystemKey: false,
        isAnonymousAllowed: false,
        error: "Invalid or revoked API key",
      };
    }

    apiKeyAuthCache.set(tokenHash, {
      user: found.user,
      apiKey: found.apiKey,
      expiresAt: Date.now() + API_KEY_CACHE_TTL_MS,
    });
    return {
      authenticated: true,
      isSystemKey: false,
      isAnonymousAllowed: false,
      user: found.user,
      apiKey: found.apiKey,
      authVia: "api_key",
    };
  }

  // 2b. OAuth access token issued to an MCP client (`wc_mcp_...`).
  // Looked up live on every request so revocation is immediate, and the
  // user must still exist.
  if (token.startsWith("wc_mcp_")) {
    const grant = await db.getOauthGrantByAccessHash(hashSecret(token));
    const user = grant ? await db.getUserById(grant.userId) : null;
    if (!grant || !user) {
      return {
        authenticated: false,
        isSystemKey: false,
        isAnonymousAllowed: false,
        error: "Invalid, expired or revoked access token",
      };
    }
    const oauthClient = await db.getOauthClient(grant.clientId).catch(() => null);
    return {
      authenticated: true,
      isSystemKey: false,
      isAnonymousAllowed: false,
      user,
      authVia: "mcp_oauth",
      ...(oauthClient?.clientName ? { mcpClientName: oauthClient.clientName } : {}),
    };
  }

  // 3. Check user session token (`wc_sess_...`)
  if (token.startsWith("wc_sess_")) {
    const tokenHash = hashSecret(token);
    // One round trip: session row joined to its user.
    const user = await db.getSessionUser(tokenHash);
    if (!user) {
      return {
        authenticated: false,
        isSystemKey: false,
        isAnonymousAllowed: false,
        error: "Session expired or invalid",
      };
    }
    return {
      authenticated: true,
      isSystemKey: false,
      isAnonymousAllowed: false,
      user,
      sessionTokenHash: tokenHash,
      authVia: "session",
    };
  }

  // 4. If a non-empty unknown token was passed and WEBCRAWL_API_KEY is configured, reject
  if (token && masterKey) {
    return {
      authenticated: false,
      isSystemKey: false,
      isAnonymousAllowed: false,
      error: "Unauthorized API key",
    };
  }

  // 5. Unauthenticated request: allowed if WEBCRAWL_API_KEY is not strictly enforced
  return {
    authenticated: false,
    isSystemKey: false,
    isAnonymousAllowed: !masterKey,
  };
}
