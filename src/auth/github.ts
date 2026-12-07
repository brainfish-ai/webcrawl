/**
 * GitHub OAuth for website signup / login.
 *
 * Enabled only when GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are both set.
 * New users go through the same findOrCreateUserByEmail path as email OTP
 * (1,000 free credits, default API key, analytics). Existing users with the
 * same verified email land on that account — no duplicate rows.
 */

import crypto from "node:crypto";
import { safeNextPath } from "../mcp-oauth/next-path.js";
import {
  establishAuthenticatedSession,
  hashSecret,
  SESSION_COOKIE_MAX_AGE_SEC,
  type AuthAttribution,
} from "./index.js";

export const GITHUB_OAUTH_CALLBACK_PATH = "/v1/auth/github/callback";
export const GITHUB_OAUTH_START_PATH = "/v1/auth/github";
export const GITHUB_OAUTH_STATE_COOKIE = "wc_github_oauth";
export const GITHUB_OAUTH_SCOPE = "read:user user:email";

const STATE_TTL_MS = 10 * 60 * 1000;
const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_USER_URL = "https://api.github.com/user";
const GITHUB_EMAILS_URL = "https://api.github.com/user/emails";

export type GitHubAuthMode = "login" | "signup";

export type GitHubOAuthState = {
  nonce: string;
  next: string | null;
  mode: GitHubAuthMode;
  exp: number;
};

export type GitHubEmailEntry = {
  email: string;
  primary?: boolean;
  verified?: boolean;
  visibility?: string | null;
};

export type GitHubUserProfile = {
  id: number;
  login: string;
  name?: string | null;
  email?: string | null;
};

export type GitHubAuthErrorCode =
  | "github_cancelled"
  | "github_failed"
  | "github_email"
  | "github_unavailable"
  | "github_state";

type EnvLike = Record<string, string | undefined>;

/** True only when both GitHub OAuth app credentials are configured. */
export function isGitHubAuthConfigured(env: EnvLike = process.env): boolean {
  const id = env.GITHUB_CLIENT_ID?.trim();
  const secret = env.GITHUB_CLIENT_SECRET?.trim();
  return Boolean(id && secret);
}

export function getGitHubOAuthConfig(env: EnvLike = process.env): {
  clientId: string;
  clientSecret: string;
} | null {
  if (!isGitHubAuthConfigured(env)) return null;
  return {
    clientId: env.GITHUB_CLIENT_ID!.trim(),
    clientSecret: env.GITHUB_CLIENT_SECRET!.trim(),
  };
}

/** Prefer PUBLIC_BASE_URL, else the request origin (preview-friendly). */
export function githubOAuthRedirectUri(baseUrl: string): string {
  const override = process.env.GITHUB_OAUTH_REDIRECT_URI?.trim();
  if (override) return override.replace(/\/$/, "");
  return `${baseUrl.replace(/\/$/, "")}${GITHUB_OAUTH_CALLBACK_PATH}`;
}

export function createGitHubOAuthState(input: {
  next?: string | null;
  mode?: string | null;
}): { state: string; nonce: string; parsed: GitHubOAuthState } {
  const nonce = crypto.randomBytes(16).toString("hex");
  const parsed: GitHubOAuthState = {
    nonce,
    next: safeNextPath(input.next ?? null),
    mode: input.mode === "signup" ? "signup" : "login",
    exp: Date.now() + STATE_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(parsed), "utf8").toString(
    "base64url"
  );
  const sig = signState(payload);
  return { state: `${payload}.${sig}`, nonce, parsed };
}

export function parseGitHubOAuthState(
  rawState: string | null | undefined,
  expectedNonce: string | null | undefined
): GitHubOAuthState | null {
  if (!rawState || !expectedNonce) return null;
  const dot = rawState.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = rawState.slice(0, dot);
  const sig = rawState.slice(dot + 1);
  const expectedSig = signState(payload);
  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  let parsed: GitHubOAuthState;
  try {
    parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as GitHubOAuthState;
  } catch {
    return null;
  }

  if (
    !parsed ||
    typeof parsed.nonce !== "string" ||
    typeof parsed.exp !== "number" ||
    (parsed.mode !== "login" && parsed.mode !== "signup")
  ) {
    return null;
  }
  if (parsed.exp < Date.now()) return null;
  if (!timingSafeEqualStr(parsed.nonce, expectedNonce)) return null;
  parsed.next = safeNextPath(parsed.next);
  return parsed;
}

function signState(payload: string): string {
  const secret =
    process.env.GITHUB_CLIENT_SECRET?.trim() ||
    process.env.GITHUB_OAUTH_STATE_SECRET?.trim() ||
    "webcrawl-github-oauth-dev";
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function buildGitHubAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", GITHUB_OAUTH_SCOPE);
  url.searchParams.set("state", params.state);
  return url.toString();
}

/**
 * Prefer primary verified email, else any verified email.
 * Unverified addresses are never used for account linking.
 */
export function pickVerifiedGitHubEmail(
  emails: GitHubEmailEntry[] | null | undefined,
  profileEmail?: string | null
): string | null {
  const list = Array.isArray(emails) ? emails : [];
  const verified = list.filter(
    (e) => e && e.verified === true && typeof e.email === "string" && e.email.includes("@")
  );
  const primary = verified.find((e) => e.primary === true);
  if (primary) return primary.email.trim().toLowerCase();
  if (verified[0]) return verified[0].email.trim().toLowerCase();

  // Profile.email is only usable when GitHub also listed it as verified above.
  // If the emails endpoint was empty but profile has a public email, require it
  // to appear verified — without the emails list we cannot trust it alone.
  if (profileEmail && verified.some((e) => e.email.toLowerCase() === profileEmail.trim().toLowerCase())) {
    return profileEmail.trim().toLowerCase();
  }
  return null;
}

export async function exchangeGitHubCode(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetchImpl?: typeof fetch;
}): Promise<{ accessToken: string } | { error: string }> {
  const fetchFn = params.fetchImpl ?? fetch;
  const res = await fetchFn(GITHUB_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": "webcrawl.app",
    },
    body: JSON.stringify({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      code: params.code,
      redirect_uri: params.redirectUri,
    }),
  });
  if (!res.ok) {
    return { error: `token_http_${res.status}` };
  }
  const data = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!data.access_token) {
    return { error: data.error || "missing_access_token" };
  }
  return { accessToken: data.access_token };
}

export async function fetchGitHubIdentity(params: {
  accessToken: string;
  fetchImpl?: typeof fetch;
}): Promise<
  | { profile: GitHubUserProfile; emails: GitHubEmailEntry[] }
  | { error: string }
> {
  const fetchFn = params.fetchImpl ?? fetch;
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${params.accessToken}`,
    "User-Agent": "webcrawl.app",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  const [userRes, emailRes] = await Promise.all([
    fetchFn(GITHUB_USER_URL, { headers }),
    fetchFn(GITHUB_EMAILS_URL, { headers }),
  ]);

  if (!userRes.ok) {
    return { error: `user_http_${userRes.status}` };
  }
  const profile = (await userRes.json()) as GitHubUserProfile;
  if (!profile || typeof profile.id !== "number" || !profile.login) {
    return { error: "invalid_profile" };
  }

  let emails: GitHubEmailEntry[] = [];
  if (emailRes.ok) {
    const raw = (await emailRes.json()) as GitHubEmailEntry[];
    if (Array.isArray(raw)) emails = raw;
  }

  return { profile, emails };
}

export async function completeGitHubSignIn(params: {
  email: string;
  name?: string | null;
  userAgent?: string;
  ipAddress?: string;
}): Promise<{
  success: true;
  user: Awaited<ReturnType<typeof establishAuthenticatedSession>>["user"];
  sessionToken: string;
  apiKey?: string;
  isNewUser: boolean;
}> {
  const auth: AuthAttribution = { method: "github", provider: "github" };
  const result = await establishAuthenticatedSession(params.email, {
    name: params.name?.trim() || undefined,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    auth,
  });
  return {
    success: true,
    user: result.user,
    sessionToken: result.sessionToken,
    apiKey: result.apiKey,
    isNewUser: result.isNewUser,
  };
}

export function githubAuthReturnPath(
  mode: GitHubAuthMode,
  error: GitHubAuthErrorCode,
  next?: string | null
): string {
  const base = mode === "signup" ? "/signup" : "/login";
  const params = new URLSearchParams();
  params.set("error", error);
  const safe = safeNextPath(next ?? null);
  if (safe) params.set("next", safe);
  return `${base}?${params.toString()}`;
}

export function sessionCookieValue(sessionToken: string): string {
  return `wc_session=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_COOKIE_MAX_AGE_SEC}`;
}

export function clearGitHubOAuthCookie(): string {
  return `${GITHUB_OAUTH_STATE_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function githubOAuthStateCookie(nonce: string): string {
  return `${GITHUB_OAUTH_STATE_COOKIE}=${encodeURIComponent(nonce)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(
    STATE_TTL_MS / 1000
  )}`;
}

/** Exported for tests that assert cookie hashing is not needed for the nonce. */
export function hashGitHubOAuthNonce(nonce: string): string {
  return hashSecret(nonce);
}

export function mapGitHubOAuthCallbackError(
  error: string | null | undefined
): GitHubAuthErrorCode {
  if (!error) return "github_failed";
  if (error === "access_denied") return "github_cancelled";
  return "github_failed";
}
