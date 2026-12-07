import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  createApiKeyForUser,
  hashSecret,
  parseCookies,
  resolveRequestAuth,
  sendOtpCode,
  verifyOtpCode,
  type RequestAuthContext,
} from "../src/auth/index.js";
import {
  buildGitHubAuthorizeUrl,
  clearGitHubOAuthCookie,
  completeGitHubSignIn,
  createGitHubOAuthState,
  exchangeGitHubCode,
  fetchGitHubIdentity,
  getGitHubOAuthConfig,
  githubAuthReturnPath,
  githubOAuthRedirectUri,
  githubOAuthStateCookie,
  GITHUB_OAUTH_STATE_COOKIE,
  isGitHubAuthConfigured,
  mapGitHubOAuthCallbackError,
  parseGitHubOAuthState,
  pickVerifiedGitHubEmail,
  sessionCookieValue,
  type GitHubAuthMode,
} from "../src/auth/github.js";
import {
  extractTurnstileToken,
  isBrowserOriginatedRequest,
  isTurnstileAction,
  isTurnstileConfigured,
  logTurnstileFailure,
  parseTurnstileHostnames,
  turnstileEmailDomain,
  turnstileRemoteIp,
  verifyTurnstile,
  type TurnstileEndpoint,
} from "../src/auth/turnstile.js";
import {
  CREDIT_PRICING,
  calculateRequestCredits,
  checkCreditsAvailable,
  estimateParseCredits,
  finalizeMeteredRequest,
  getUserUsageSummary,
} from "../src/billing/index.js";
import {
  fetchResource,
  ResourceTooLargeError,
  type FetchedResource,
} from "../src/engine/fetcher.js";
import {
  detectFileKind,
  FileTooLargeError,
  isBinaryKind,
  parseFile,
  parseUsageFromMeta,
  publicParseMeta,
  type ParseFileOptions,
  type ParseFileResult,
} from "../src/parse/index.js";
import { isBinaryContentType, looksLikeBinaryUrl } from "../src/parse/fetch.js";
import { maxDownloadBytes } from "../src/parse/limits.js";
import { parseYouTubeCached, youtubeVideoId, YouTubeError } from "../src/parse/youtube.js";
import { db, type DbUser } from "../src/db/index.js";
import {
  OVERAGE_CENTS_PER_CREDIT,
  PRO_TIERS,
  effectiveOverageCap,
  getProTier,
  overageEnabled,
  remainingCredits,
  spendableCredits,
} from "../src/billing/plans.js";
import {
  changeTier,
  createCheckoutSession,
  billingAvailableFor,
  createPortalSession,
  stripeConfigured,
  stripeTestMode,
} from "../src/billing/stripe.js";
import {
  checkUrlsStatusBatch,
  fetchWithTlsImpersonation,
  getCachedPageAsync,
  mapWebsiteUrls,
  setCachedPage,
  sha256,
} from "../src/engine.js";
import {
  fastHtmlToMarkdown,
  type MarkdownOptions,
} from "../src/engine/markdown.js";
import { needsBrowserEscalation } from "../src/engine/needs-browser.js";
import {
  extractSucceeded,
  hostedExtractWebsiteData,
  publicExtractData,
  type HostedExtractResult,
} from "../src/extract/hosted.js";
import { ENGINE_VERSION } from "../src/engine-version.js";
import {
  rankDocuments,
  type DecisionModelId,
  type RawCandidateDocument,
  type UserLocationContext,
} from "../src/ranker.js";
import { checkDemoRateLimit, runDemo } from "../src/demo.js";
import { escalateToSandboxOrBrowser } from "../src/sandbox.js";
import { isAntiBotChallenge } from "../src/engine/fetcher.js";
import { blockedScrapeError, isBlockedScrape, zeroChargeCredits } from "../src/scrape-blocked.js";
import {
  formatMonitorConditionJev,
  parseMonitorCondition,
  type MonitorCondition,
} from "../src/monitors/conditions.js";
import { sendMonitorNotifications } from "../src/monitors/notify.js";
import {
  buildMonitorSummaryForExisting,
  normalizeAndValidateMonitorUrls,
  runMonitorCheck,
} from "../src/monitors/runner.js";
import { assertSafeUrl, UnsafeUrlError } from "../src/engine/safe-url.js";
import { validateInteractRequest } from "../src/interact/validate.js";
import { interactBackend } from "../src/interact/driver.js";
import {
  describeRun,
  getOwnedRun,
  ownerKey,
  resolveCrawlPages,
  runEventsAsNdjson,
  startCrawlRun,
  startInteractRun,
  startParseRun,
  waitForRun,
  errorMessage,
} from "../src/runs/service.js";
import type { ParseRunResult } from "../workflows/parse.js";
import type { InteractRunResult } from "../workflows/interact.js";
import type { CrawlRunResult } from "../workflows/crawl.js";
import {
  fetchGoogleNewsSearchRss,
  getSearchCategoriesCatalog,
  searchWeb,
  type SearchAgentFilters,
} from "../src/search.js";
import {
  PAID_SEARCH_PROVIDERS,
  SEARCH_PROVIDER_CHOICES,
  SEARCH_PROVIDER_ENV_KEYS,
  type SearchProviderChoice,
} from "../src/search/catalog.js";
import { listTargets } from "../src/targets.js";
import { runWithRequestAnalyticsContext } from "../src/request-analytics-context.js";

/** Charge nothing for empty/failed extracts; keep the caller's credit balance headers. */
function extractZeroMeter(auth: RequestAuthContext) {
  const credits = zeroChargeCredits(auth.user);
  return {
    allowed: true,
    creditsCharged: 0,
    baseCredits: 0,
    structuredDataCredits: 0,
    creditsUsed: credits.used,
    creditsLimit: credits.limit,
    creditsRemaining: credits.remaining,
  };
}

/**
 * Extract cache hits bill like scrape cache hits: 1 page credit.
 * Fresh structured extracts bill the full 3 credits (1 page + 2 structured).
 */
function extractCostInput(cacheHit: boolean) {
  return cacheHit
    ? ({ endpoint: "/v1/scrape" as const, pagesCount: 1, hasStructuredData: false })
    : ({ endpoint: "/v1/extract" as const, hasStructuredData: true });
}

// In-memory store for async extract jobs (`/v1/extract/:jobId` compatibility)
const extractJobs = new Map<
  string,
  {
    id: string;
    status: "completed" | "processing" | "failed";
    data?: unknown;
    url: string;
    createdAt: number;
  }
>();

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string | string[]>
): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-API-Key, X-Retain-Images, X-No-Cache, X-User-Location, X-User-Country, X-User-City, X-User-Region, X-User-Timezone",
    "Access-Control-Expose-Headers":
      "X-Credits-Charged, X-Credits-Used, X-Credits-Remaining, X-Credits-Limit, X-Cache-Layer",
    "X-Powered-By": "webcrawl/1.0",
    ...extraHeaders,
  });
  res.end(body);
}

function sendRedirect(
  res: ServerResponse,
  location: string,
  extraHeaders?: Record<string, string | string[]>
): void {
  res.writeHead(302, {
    Location: location,
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end();
}

/** 400s the request when the target is not a public http(s) URL. Returns true when it replied. */
function pathList(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v.map((x) => String(x).trim()).filter(Boolean).slice(0, 100);
  return out.length ? out : undefined;
}

/** `sitemapUrl` / `sitemapUrls` from the body: absolute http(s) URLs, at most 5. */
function sitemapList(body: Record<string, unknown>): string[] | undefined {
  const raw = Array.isArray(body.sitemapUrls) ? body.sitemapUrls : body.sitemapUrl ? [body.sitemapUrl] : [];
  const out = raw.map((x) => String(x).trim()).filter((u) => /^https?:\/\//i.test(u)).slice(0, 5);
  return out.length ? out : undefined;
}

/** Sitemaps are fetched server-side, so each one gets the same SSRF check as `url`. */
async function rejectUnsafeSitemaps(res: ServerResponse, urls: string[] | undefined): Promise<boolean> {
  for (const u of urls ?? []) {
    if (await rejectUnsafeTarget(res, u)) return true;
  }
  return false;
}

async function rejectUnsafeTarget(
  res: ServerResponse,
  rawUrl: string
): Promise<boolean> {
  try {
    await assertSafeUrl(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    return false;
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      sendJson(res, 400, { success: false, error: err.message });
      return true;
    }
    throw err;
  }
}

/** Public origin for Stripe redirect URLs (behind Vercel's proxy). */
function publicBaseUrl(req: IncomingMessage): string {
  const fromEnv = process.env.PUBLIC_BASE_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "webcrawl.app");
  const proto = String(req.headers["x-forwarded-proto"] || (host.startsWith("localhost") ? "http" : "https"));
  return `${proto.split(",")[0]}://${host.split(",")[0]}`;
}

/** Plan + usage shape for the dashboard Billing view. */
function billingStatus(u: DbUser) {
  const tier = getProTier(u.proTier);
  const unlimited = u.plan === "enterprise";
  return {
    billingEnabled: billingAvailableFor(u.email),
    testMode: stripeTestMode(),
    plan: u.plan,
    unlimited,
    tier: tier ?? null,
    tiers: PRO_TIERS,
    subscriptionStatus: u.subscriptionStatus,
    currentPeriodEnd: u.currentPeriodEnd,
    hasBillingAccount: Boolean(u.stripeCustomerId),
    creditsLimit: u.creditsLimit,
    creditsUsed: u.creditsUsed,
    bonusCredits: u.bonusCredits ?? 0,
    creditsRemaining: remainingCredits(u),
    overageEnabled: overageEnabled(u),
    overageUsed: u.overageUsed,
    overageCap: effectiveOverageCap(u),
    overageCapSetting: u.overageCap,
    overageCostCents: (u.overageUsed * Number(OVERAGE_CENTS_PER_CREDIT)),
    spendableCredits: spendableCredits(u),
  };
}

/** Coupon redeem attempts: per user + IP, same sliding-window helper as demo/auth-sensitive routes. */
const REDEEM_RATE_LIMIT = { max: 10, windowMs: 60 * 60 * 1000 };

const REDEEM_HTTP_STATUS: Record<string, number> = {
  invalid: 400,
  expired: 410,
  already_used: 409,
  fully_redeemed: 409,
  unavailable: 503,
};

async function readJsonBody(
  req: IncomingMessage
): Promise<Record<string, unknown>> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === "object") {
    return preParsed as Record<string, unknown>;
  }
  if (typeof preParsed === "string" && preParsed.length > 0) {
    return JSON.parse(preParsed) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    return {};
  }
  return JSON.parse(raw) as Record<string, unknown>;
}

function isCacheDisabled(
  req: IncomingMessage,
  body: Record<string, unknown>
): boolean {
  if (body.bypassCache === true || body.noCache === true || body.cache === false) {
    return true;
  }
  const noCacheHeader = String(req.headers["x-no-cache"] || "").toLowerCase();
  if (noCacheHeader === "true" || noCacheHeader === "1") {
    return true;
  }
  const cacheControl = String(req.headers["cache-control"] || "").toLowerCase();
  if (cacheControl.includes("no-cache") || cacheControl.includes("no-store")) {
    return true;
  }
  return false;
}

function getClientIp(req: IncomingMessage): string {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "127.0.0.1";
}

/**
 * Gate OTP send/verify on Turnstile for browser-originated requests only.
 * CLI/SDK/curl/agents (no Origin / Sec-Fetch-*) skip Turnstile and still hit
 * existing OTP rate limits. Also skips when site key or secret is unset.
 * Returns true when the response was already sent (rejected).
 */
async function rejectFailedTurnstile(
  req: IncomingMessage,
  res: ServerResponse,
  body: Record<string, unknown>,
  endpoint: TurnstileEndpoint
): Promise<boolean> {
  if (!isBrowserOriginatedRequest(req.headers)) {
    return false;
  }

  const emailDomain = turnstileEmailDomain(body.email);

  // When Turnstile is on, the browser client must declare which surface issued the token.
  if (isTurnstileConfigured() && !isTurnstileAction(body.action)) {
    logTurnstileFailure({
      endpoint,
      reason: "missing-action",
      expectedAction: null,
      receivedAction: typeof body.action === "string" ? body.action : null,
      expectedHostnames: [...parseTurnstileHostnames()],
      emailDomain,
    });
    sendJson(res, 403, {
      success: false,
      error: "Bot verification failed. Please try again.",
    });
    return true;
  }

  const expectedAction = isTurnstileAction(body.action) ? body.action : "login";
  const result = await verifyTurnstile({
    token: extractTurnstileToken(body, req.headers),
    expectedAction,
    remoteip: turnstileRemoteIp(req.headers) ?? getClientIp(req),
  });

  if (!result.ok) {
    logTurnstileFailure({
      endpoint,
      reason: result.reason,
      expectedAction: result.expectedAction,
      receivedAction: result.receivedAction,
      expectedHostnames: result.expectedHostnames,
      receivedHostname: result.receivedHostname,
      cloudflareErrorCodes: result.cloudflareErrorCodes,
      emailDomain,
    });
    sendJson(res, 403, {
      success: false,
      error: result.error,
    });
    return true;
  }
  return false;
}

function creditHeaders(meter: {
  creditsCharged: number;
  creditsUsed: number;
  creditsRemaining: number;
  creditsLimit: number;
  unlimited?: boolean;
  cacheLayer?: string;
}): Record<string, string> {
  return {
    "X-Credits-Charged": String(meter.creditsCharged),
    "X-Credits-Used": String(meter.creditsUsed),
    "X-Credits-Remaining": String(meter.creditsRemaining),
    "X-Credits-Limit": String(meter.creditsLimit),
    ...(meter.unlimited ? { "X-Credits-Unlimited": "true" } : {}),
    ...(meter.cacheLayer ? { "X-Cache-Layer": meter.cacheLayer } : {}),
  };
}

/** Reads file-parse options from a request body (shared by /v1/scrape and /v1/parse). */
function readParseOptions(body: Record<string, unknown>): ParseFileOptions {
  const src = (body.parse && typeof body.parse === "object" ? body.parse : body) as Record<string, unknown>;
  const ocr = src.ocr === "force" || src.ocr === "off" || src.ocr === "auto" ? src.ocr : src.ocr === false ? "off" : undefined;
  const pages = Array.isArray(src.pages)
    ? src.pages.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 2000)
    : undefined;
  const maxOcrPages = Number(src.maxOcrPages);
  return {
    ocr,
    pages: pages?.length ? pages : undefined,
    maxOcrPages: Number.isFinite(maxOcrPages) && maxOcrPages > 0 ? Math.min(500, Math.floor(maxOcrPages)) : undefined,
    language: typeof src.language === "string" ? src.language.slice(0, 8) : undefined,
    captions: typeof src.captions === "string" ? src.captions.slice(0, 2_000_000) : undefined,
    describeVideo: src.describeVideo === true,
  };
}

/**
 * Parses a binary file and sends the scrape/parse response. Returns false when the bytes are
 * not a binary kind (caller falls back to HTML). Precheck uses a size-based estimate; the
 * final charge uses what the parse actually did.
 */
async function respondWithParsedFile(p: {
  req: IncomingMessage;
  res: ServerResponse;
  auth: RequestAuthContext;
  body: Record<string, unknown>;
  start: number;
  endpoint: "/v1/scrape" | "/v1/parse";
  resource: { body: Uint8Array; contentType: string; status?: number; url?: string };
  target: string;
  fileName?: string;
  hasStructuredData?: boolean;
  /** Set for YouTube links: read the video's captions instead of fetching a file. */
  youtubeId?: string;
}): Promise<boolean> {
  const fileName =
    p.fileName ||
    (() => {
      try {
        return new URL(p.resource.url || p.target).pathname.split("/").pop() || undefined;
      } catch {
        return undefined;
      }
    })();
  const { kind } = p.youtubeId
    ? { kind: "video" as const }
    : detectFileKind({ bytes: p.resource.body, contentType: p.resource.contentType, fileName });
  if (!isBinaryKind(kind)) return false;
  if (!p.youtubeId && (p.resource.status ?? 200) >= 400) {
    sendJson(p.res, 502, { success: false, error: `File request failed with HTTP ${p.resource.status}` });
    return true;
  }

  const options = { ...readParseOptions(p.body), bypassCache: isCacheDisabled(p.req, p.body) };
  const estimate = estimateParseCredits({
    kind,
    bytes: p.resource.body.byteLength,
    ocr: options.ocr,
    hasCaptions: Boolean(options.captions) || Boolean(p.youtubeId),
    describeVideo: options.describeVideo,
  });
  const precheck = await checkCreditsAvailable(p.auth, {
    endpoint: p.endpoint,
    parseEstimate: estimate,
    hasStructuredData: p.hasStructuredData,
  });
  if (!precheck.allowed) {
    sendJson(p.res, 402, { success: false, error: precheck.error, credits: precheck });
    return true;
  }

  let result: ParseFileResult;
  try {
    if (p.youtubeId) {
      result = await parseYouTubeCached(p.youtubeId, { language: options.language, bypassCache: options.bypassCache });
    } else {
      result = await parseFile({ bytes: p.resource.body, contentType: p.resource.contentType, fileName }, options);
    }
  } catch (err) {
    const status = err instanceof YouTubeError ? err.status : err instanceof FileTooLargeError ? 413 : 422;
    sendJson(p.res, status, { success: false, error: errorMessage(err), kind });
    return true;
  }

  let structuredData: Record<string, unknown> | null = null;
  if (p.hasStructuredData && result.markdown.length > 0) {
    const extracted = await hostedExtractWebsiteData(p.target, {
      prompt: p.body.prompt ? String(p.body.prompt) : undefined,
      schema: (p.body.schema as Record<string, unknown>) || undefined,
      markdown: result.markdown,
      aiDistinctId: p.auth.user?.id,
    }).catch(() => null);
    if (extracted && extractSucceeded(extracted)) {
      structuredData = publicExtractData(extracted);
      delete structuredData.cached;
      delete structuredData.cacheLayer;
    }
  }

  const latencyMs = Math.round(performance.now() - p.start);
  // A cache hit cost us nothing upstream, so it is billed as a native parse (1 credit).
  const usage = result.cached
    ? { kind, method: "native" as const }
    : parseUsageFromMeta(result.meta);
  const meter = await finalizeMeteredRequest({
    auth: p.auth,
    costInput: { endpoint: p.endpoint, parse: usage, hasStructuredData: p.hasStructuredData },
    targetUrlOrQuery: p.target,
    cacheHit: result.cached,
    cacheLayer: result.cacheLayer,
    latencyMs,
    metadata: { parse: { kind, method: result.meta.method, pagesOcr: result.meta.pagesOcr?.length ?? 0 } },
  });
  const parseMeta = publicParseMeta(result);
  const credits = {
    charged: meter.creditsCharged,
    baseCredits: meter.baseCredits,
    structuredDataCredits: meter.structuredDataCredits,
    used: meter.creditsUsed,
    remaining: meter.creditsRemaining,
    limit: meter.creditsLimit,
  };
  const title = result.title || fileName || p.target;
  const payload =
    p.endpoint === "/v1/scrape"
      ? {
          success: true,
          url: p.target,
          title,
          markdown: result.markdown,
          links: [] as string[],
          ...(structuredData ? { structuredData } : {}),
          cached: result.cached,
          cacheLayer: result.cacheLayer,
          credits,
          metadata: {
            title,
            statusCode: p.resource.status ?? 200,
            sourceURL: p.target,
            contentType: p.resource.contentType,
            contentHash: result.contentHash,
            tier: "file",
            cacheLayer: result.cacheLayer,
            latencyMs,
            parse: parseMeta,
          },
          data: {
            title,
            content: result.markdown,
            markdown: result.markdown,
            links: [] as string[],
            ...(structuredData ? { structuredData } : {}),
            metadata: { title, statusCode: p.resource.status ?? 200, sourceURL: p.target, parse: parseMeta },
          },
        }
      : {
          success: true,
          fileName: fileName || p.target,
          title,
          markdown: result.markdown,
          structuredData: {
            title,
            wordCount: result.markdown.split(/\s+/).filter(Boolean).length,
            ...structuredData,
          },
          metadata: { parse: parseMeta, contentType: p.resource.contentType },
          cached: result.cached,
          cacheLayer: result.cacheLayer,
          credits,
          latencyMs,
        };
  sendJson(p.res, 200, payload, creditHeaders({ ...meter, cacheLayer: result.cacheLayer }));
  return true;
}

/** 202 for a run that is still going (async mode, or sync past the wait budget). */
function sendRunAccepted(res: ServerResponse, id: string, kind: "interact" | "crawl" | "parse"): void {
  sendJson(
    res,
    202,
    { success: true, id, kind, status: "running", statusUrl: `/v1/runs/${id}` },
    { Location: `/v1/runs/${id}` }
  );
}

function runCreditHeaders(credits: {
  charged: number;
  used?: number;
  remaining?: number;
  limit?: number;
}): Record<string, string> {
  return {
    "X-Credits-Charged": String(credits.charged),
    ...(credits.used !== undefined ? { "X-Credits-Used": String(credits.used) } : {}),
    ...(credits.remaining !== undefined ? { "X-Credits-Remaining": String(credits.remaining) } : {}),
    ...(credits.limit !== undefined ? { "X-Credits-Limit": String(credits.limit) } : {}),
  };
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (req.method === "OPTIONS") {
    sendJson(res, 200, { ok: true });
    return;
  }

  const reqUrl = new URL(
    req.url || "/",
    `http://${req.headers.host || "localhost"}`
  );
  const rawPathname = reqUrl.pathname.replace(/\/$/, "") || "/";
  // Normalize `/api/...` prefix so `/api/v1/scrape`, `/api/scrape`, and `/v1/scrape` all work identically
  let pathname = rawPathname;
  if (pathname === "/api") {
    pathname = "/health";
  } else if (
    pathname.startsWith("/api/v1/") ||
    pathname.startsWith("/api/v2/")
  ) {
    pathname = pathname.slice(4); // `/api/v1/scrape` -> `/v1/scrape`
  } else if (pathname.startsWith("/api/")) {
    const sub = pathname.slice(5); // `/api/scrape` -> `/v1/scrape`, `/api/health` -> `/health`
    pathname = sub === "health" ? "/health" : `/v1/${sub}`;
  }

  await runWithRequestAnalyticsContext(
    {
      path: rawPathname,
      userAgent: String(req.headers["user-agent"] || ""),
    },
    () => handleRequest(req, res, reqUrl, pathname)
  );
}

async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
  reqUrl: URL,
  pathname: string
): Promise<void> {
  if (
    pathname === "/health" ||
    pathname === "/v1/health" ||
    pathname === "/v1"
  ) {
    const storageDriver = await db.getStorageDriver();
    sendJson(res, 200, {
      name: "webcrawl",
      version: ENGINE_VERSION,
      status: "ok",
      runtime: "vercel-fluid-sandbox",
      storageDriver,
      creditSchedule: CREDIT_PRICING,
      endpoints: [
        "POST /v1/auth/otp/send",
        "POST /v1/auth/otp/verify",
        "GET  /v1/auth/github",
        "GET  /v1/auth/github/callback",
        "GET  /v1/auth/me",
        "POST /v1/auth/logout",
        "GET  /v1/account/usage",
        "GET  /v1/account/activity",
        "GET  /v1/account/keys",
        "POST /v1/account/keys",
        "DELETE /v1/account/keys/:id",
        "PATCH /v1/account/settings",
        "POST /v1/credits/redeem",
        "POST /v1/search (1 credit | +2 structured vertical)",
        "POST /v1/scrape (1 credit/page | +2 structured schema)",
        "POST /v1/interact (3 credits for the first browser minute, +2 per extra minute; sessionSeconds default 120, max 600; async: true returns a run id)",
        "GET  /v1/runs/:id (run status, spans, result; ?stream=1 for NDJSON)",
        "POST /v1/parse (3 credits: 1 page + 2 structured parse)",
        "POST /v1/crawl (1 credit/page crawled, L3 Postgres URL cache)",
        "POST /v1/map (1 credit, L3 Postgres site cache)",
        "POST /v1/extract (3 credits: 1 page + 2 structured extraction)",
        "GET/POST/DELETE /v1/monitors (1 credit/check)",
        "POST /v1/rerank (1 credit)",
        "POST /v1/status-batch (1 credit)",
      ],
    });
    return;
  }

  try {
    // ========================================================================
    // A. Email OTP Authentication Endpoints (`/v1/auth/*`)
    // ========================================================================
    if (pathname === "/v1/auth/otp/send" && req.method === "POST") {
      const body = await readJsonBody(req);
      if (await rejectFailedTurnstile(req, res, body, "otp/send")) return;
      const email = String(body.email || "");
      const otpRes = await sendOtpCode(email, getClientIp(req));
      if (!otpRes.success) {
        sendJson(res, 400, otpRes);
        return;
      }
      sendJson(res, 200, otpRes);
      return;
    }

    if (pathname === "/v1/auth/otp/verify" && req.method === "POST") {
      const body = await readJsonBody(req);
      if (await rejectFailedTurnstile(req, res, body, "otp/verify")) return;
      const email = String(body.email || "");
      const code = String(body.code || "");
      const name = body.name ? String(body.name) : undefined;
      const verifyRes = await verifyOtpCode(email, code, {
        userAgent: String(req.headers["user-agent"] || ""),
        ipAddress: getClientIp(req),
        name,
      });
      if (!verifyRes.success || !verifyRes.sessionToken || !verifyRes.user) {
        sendJson(res, 400, verifyRes);
        return;
      }
      sendJson(
        res,
        200,
        {
          success: true,
          user: {
            ...verifyRes.user,
            unlimited: verifyRes.user.plan === "enterprise",
            creditsRemaining: remainingCredits(verifyRes.user),
          },
          sessionToken: verifyRes.sessionToken,
          apiKey: verifyRes.apiKey,
          apiKeys: verifyRes.apiKeys,
          isNewUser: verifyRes.isNewUser,
        },
        {
          "Set-Cookie": sessionCookieValue(verifyRes.sessionToken),
        }
      );
      return;
    }

    // ========================================================================
    // A2. GitHub OAuth (`/v1/auth/github*`) — website signup / login only
    // ========================================================================
    if (pathname === "/v1/auth/github" && req.method === "GET") {
      const urlObj = new URL(req.url || "/", "http://localhost");
      const mode: GitHubAuthMode =
        urlObj.searchParams.get("mode") === "signup" ? "signup" : "login";
      const next = urlObj.searchParams.get("next");
      if (!isGitHubAuthConfigured()) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, "github_unavailable", next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }
      const config = getGitHubOAuthConfig()!;
      const baseUrl = publicBaseUrl(req);
      const redirectUri = githubOAuthRedirectUri(baseUrl);
      const { state, nonce } = createGitHubOAuthState({ next, mode });
      const authorizeUrl = buildGitHubAuthorizeUrl({
        clientId: config.clientId,
        redirectUri,
        state,
      });
      sendRedirect(res, authorizeUrl, {
        "Set-Cookie": githubOAuthStateCookie(nonce),
      });
      return;
    }

    if (pathname === "/v1/auth/github/callback" && req.method === "GET") {
      const urlObj = new URL(req.url || "/", "http://localhost");
      const cookies = parseCookies(req.headers.cookie);
      const stateRaw = urlObj.searchParams.get("state");
      const parsedState = parseGitHubOAuthState(
        stateRaw,
        cookies[GITHUB_OAUTH_STATE_COOKIE]
      );
      const mode: GitHubAuthMode = parsedState?.mode ?? "login";
      const next = parsedState?.next ?? urlObj.searchParams.get("next");

      const oauthError = urlObj.searchParams.get("error");
      if (oauthError) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, mapGitHubOAuthCallbackError(oauthError), next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }

      if (!isGitHubAuthConfigured()) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, "github_unavailable", next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }

      if (!parsedState) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, "github_state", next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }

      const code = urlObj.searchParams.get("code");
      if (!code) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, "github_failed", next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }

      const config = getGitHubOAuthConfig()!;
      const baseUrl = publicBaseUrl(req);
      const redirectUri = githubOAuthRedirectUri(baseUrl);
      const tokenRes = await exchangeGitHubCode({
        code,
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        redirectUri,
      });
      if ("error" in tokenRes) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, "github_failed", next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }

      const identity = await fetchGitHubIdentity({
        accessToken: tokenRes.accessToken,
      });
      if ("error" in identity) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, "github_failed", next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }

      const email = pickVerifiedGitHubEmail(
        identity.emails,
        identity.profile.email
      );
      if (!email) {
        sendRedirect(
          res,
          githubAuthReturnPath(mode, "github_email", next),
          { "Set-Cookie": clearGitHubOAuthCookie() }
        );
        return;
      }

      const displayName =
        identity.profile.name?.trim() || identity.profile.login || undefined;
      const signedIn = await completeGitHubSignIn({
        email,
        name: displayName,
        userAgent: String(req.headers["user-agent"] || ""),
        ipAddress: getClientIp(req),
      });

      const destination = parsedState.next || "/app";
      sendRedirect(res, destination, {
        "Set-Cookie": [
          sessionCookieValue(signedIn.sessionToken),
          clearGitHubOAuthCookie(),
        ],
      });
      return;
    }

    if (pathname === "/v1/auth/logout" && req.method === "POST") {
      const auth = await resolveRequestAuth(req);
      if (auth.sessionTokenHash) {
        await db.deleteSessionByTokenHash(auth.sessionTokenHash);
      } else {
        const cookies = parseCookies(req.headers.cookie);
        if (cookies.wc_session) {
          await db.deleteSessionByTokenHash(hashSecret(cookies.wc_session));
        }
      }
      sendJson(
        res,
        200,
        { success: true },
        {
          "Set-Cookie":
            "wc_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
        }
      );
      return;
    }

    const auth = await resolveRequestAuth(req);

    if (pathname === "/v1/auth/me" && req.method === "GET") {
      if (!auth.user) {
        sendJson(res, 200, {
          success: true,
          authenticated: false,
          creditSchedule: CREDIT_PRICING,
          storageDriver: await db.getStorageDriver(),
        });
        return;
      }
      // Keys are opt-in (`?include=keys`): the dashboard refreshes /me after
      // every run and only needs the user, so skip the extra query by default.
      const wantKeys = reqUrl.searchParams.get("include") === "keys";
      const keys = wantKeys ? await db.listApiKeysByUser(auth.user.id) : null;
      sendJson(res, 200, {
        success: true,
        authenticated: true,
        storageDriver: await db.getStorageDriver(),
        creditSchedule: CREDIT_PRICING,
        user: {
          ...auth.user,
          unlimited: auth.user.plan === "enterprise",
          bonusCredits: auth.user.bonusCredits ?? 0,
          creditsRemaining: remainingCredits(auth.user),
        },
        ...(keys ? { apiKeys: keys.map(({ keyHash: _kh, ...rest }) => rest) } : {}),
      });
      return;
    }

    // ========================================================================
    // A1b. Coupon redeem (`POST /v1/credits/redeem`)
    // ========================================================================
    if (pathname === "/v1/credits/redeem" && req.method === "POST") {
      if (!auth.user) {
        sendJson(res, 401, {
          success: false,
          error: "Authentication required. Sign in with your email OTP.",
        });
        return;
      }
      const rlKey = `redeem:${auth.user.id}:${getClientIp(req)}`;
      const rl = checkDemoRateLimit(rlKey, Date.now(), REDEEM_RATE_LIMIT);
      if (!rl.allowed) {
        sendJson(
          res,
          429,
          {
            success: false,
            error: "Too many redeem attempts. Try again later.",
            code: "rate_limited",
          },
          { "Retry-After": String(rl.retryAfterSec) }
        );
        return;
      }
      const body = await readJsonBody(req);
      const result = await db.redeemCoupon(auth.user.id, String(body.code || ""));
      if (!result.ok) {
        sendJson(res, REDEEM_HTTP_STATUS[result.error] ?? 400, {
          success: false,
          error: result.message,
          code: result.error,
        });
        return;
      }
      sendJson(res, 200, {
        success: true,
        code: result.code,
        creditsGranted: result.creditsGranted,
        bonusCredits: result.bonusCredits,
        creditsRemaining: result.creditsRemaining,
      });
      return;
    }

    // ========================================================================
    // A2. Billing (`/v1/billing/*`): Stripe checkout, portal, overage cap
    // ========================================================================
    if (pathname.startsWith("/v1/billing/")) {
      if (!auth.user) {
        sendJson(res, 401, { success: false, error: "Sign in to manage billing." });
        return;
      }
      if (pathname === "/v1/billing/status" && req.method === "GET") {
        sendJson(res, 200, { success: true, ...billingStatus(auth.user) });
        return;
      }
      if (!stripeConfigured()) {
        sendJson(res, 503, { success: false, error: "Billing is not configured." });
        return;
      }
      // Test keys: only allowlisted accounts can start or change a plan (portal and cap stay open).
      if (
        (pathname === "/v1/billing/checkout" || pathname === "/v1/billing/change-tier") &&
        !billingAvailableFor(auth.user.email)
      ) {
        sendJson(res, 403, { success: false, error: "Pro isn't available yet." });
        return;
      }
      const baseUrl = publicBaseUrl(req);
      if (pathname === "/v1/billing/checkout" && req.method === "POST") {
        const body = await readJsonBody(req);
        const out = await createCheckoutSession(auth.user, String(body.tier || "pro_20"), baseUrl);
        if ("error" in out) {
          sendJson(res, out.status, { success: false, error: out.error });
          return;
        }
        sendJson(res, 200, { success: true, url: out.url });
        return;
      }
      if (pathname === "/v1/billing/change-tier" && req.method === "POST") {
        const body = await readJsonBody(req);
        const out = await changeTier(auth.user, String(body.tier || ""));
        if ("error" in out) {
          sendJson(res, out.status, { success: false, error: out.error });
          return;
        }
        sendJson(res, 200, { success: true, ...(out.user ? billingStatus(out.user) : {}) });
        return;
      }
      if (pathname === "/v1/billing/portal" && req.method === "POST") {
        const out = await createPortalSession(auth.user, baseUrl);
        if ("error" in out) {
          sendJson(res, out.status, { success: false, error: out.error });
          return;
        }
        sendJson(res, 200, { success: true, url: out.url });
        return;
      }
      if (pathname === "/v1/billing/overage-cap" && (req.method === "POST" || req.method === "PATCH")) {
        if (auth.user.plan === "enterprise") {
          sendJson(res, 409, { success: false, error: "Enterprise accounts already have unlimited credits." });
          return;
        }
        const body = await readJsonBody(req);
        let cap: number | null;
        if (body.cap === null || body.cap === "default") {
          cap = null;
        } else {
          const n = Number(body.cap);
          if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
            sendJson(res, 400, { success: false, error: "`cap` must be null (default) or a number of credits between 0 and 10,000,000." });
            return;
          }
          cap = Math.floor(n);
        }
        const updated = await db.setOverageCap(auth.user.id, cap);
        sendJson(res, 200, { success: Boolean(updated), ...(updated ? billingStatus(updated) : {}) });
        return;
      }
      sendJson(res, 404, { success: false, error: "Unknown billing endpoint" });
      return;
    }

    // ========================================================================
    // B. Account Dashboard Endpoints (`/v1/account/*`)
    // ========================================================================
    if (pathname.startsWith("/v1/account/")) {
      if (!auth.user) {
        sendJson(res, 401, {
          success: false,
          error: "Authentication required. Sign in with your email OTP.",
        });
        return;
      }

      if (pathname === "/v1/account/usage" && req.method === "GET") {
        const usage = await getUserUsageSummary(auth.user.id);
        sendJson(res, 200, {
          success: true,
          creditSchedule: CREDIT_PRICING,
          ...usage,
          plan: auth.user.plan,
          overageUsed: auth.user.overageUsed,
        });
        return;
      }

      if (pathname === "/v1/account/activity" && req.method === "GET") {
        const limit = Math.min(
          200,
          Math.max(1, Number(reqUrl.searchParams.get("limit")) || 50)
        );
        const offset = Math.max(
          0,
          Math.floor(Number(reqUrl.searchParams.get("offset")) || 0)
        );
        // Fetch one extra row to know whether another page exists.
        const rows = await db.listActivityLogs(auth.user.id, limit + 1, offset);
        sendJson(res, 200, {
          success: true,
          logs: rows.slice(0, limit),
          offset,
          limit,
          hasMore: rows.length > limit,
        });
        return;
      }

      if (pathname === "/v1/account/keys" && req.method === "GET") {
        const keys = await db.listApiKeysByUser(auth.user.id);
        sendJson(res, 200, {
          success: true,
          keys: keys.map(({ keyHash: _kh, ...rest }) => rest),
        });
        return;
      }

      if (pathname === "/v1/account/keys" && req.method === "POST") {
        const body = await readJsonBody(req);
        const name = String(body.name || "API Key").trim();
        const scopes = Array.isArray(body.scopes)
          ? body.scopes.map(String)
          : undefined;
        const created = await createApiKeyForUser(auth.user.id, name, scopes, {
          source: "dashboard",
        });
        sendJson(res, 200, {
          success: true,
          apiKey: created.rawKey,
          key: created.record,
        });
        return;
      }

      if (
        (pathname === "/v1/account/keys" ||
          pathname.startsWith("/v1/account/keys/")) &&
        (req.method === "DELETE" || req.method === "POST")
      ) {
        const keyIdFromPath = pathname.startsWith("/v1/account/keys/")
          ? pathname.split("/").pop() || ""
          : "";
        const body =
          req.method === "POST" ? await readJsonBody(req) : {};
        const keyId =
          keyIdFromPath ||
          String(body.id || reqUrl.searchParams.get("id") || "");
        if (!keyId) {
          sendJson(res, 400, { success: false, error: "Missing key `id`" });
          return;
        }
        const revoked = await db.revokeApiKey(auth.user.id, keyId);
        sendJson(res, 200, { success: revoked });
        return;
      }

      if (
        pathname === "/v1/account/settings" &&
        (req.method === "PATCH" || req.method === "POST")
      ) {
        const body = await readJsonBody(req);
        const updated = await db.updateUserSettings(auth.user.id, {
          name: body.name !== undefined ? String(body.name) : undefined,
          webhookUrl:
            body.webhookUrl !== undefined
              ? body.webhookUrl
                ? String(body.webhookUrl)
                : null
              : undefined,
          // Plan changes only come from Stripe (checkout + webhook).
        });
        sendJson(res, 200, {
          success: Boolean(updated),
          user: updated
            ? {
                ...updated,
                creditsRemaining: Math.max(
                  0,
                  updated.creditsLimit - updated.creditsUsed
                ),
              }
            : null,
        });
        return;
      }
    }

    // ========================================================================
    // C. Web Monitors Endpoints (`/v1/monitors`)
    // ========================================================================
    if (
      pathname === "/v1/monitors" ||
      pathname.startsWith("/v1/monitors/")
    ) {
      if (req.method === "GET") {
        if (!auth.user) {
          sendJson(res, 200, { success: true, monitors: [] });
          return;
        }
        const monitors = await db.listWebMonitors(auth.user.id);
        sendJson(res, 200, {
          success: true,
          monitors: monitors.map(buildMonitorSummaryForExisting),
        });
        return;
      }

      if (req.method === "DELETE") {
        if (!auth.user) {
          sendJson(res, 401, { success: false, error: "Unauthorized" });
          return;
        }
        const urlObj = new URL(req.url || "/v1/monitors", "http://localhost");
        const pathTail = pathname.replace(/^\/v1\/monitors\/?/, "").split("/")[0] || "";
        const monitorId = pathTail || urlObj.searchParams.get("id") || "";
        if (!monitorId) {
          sendJson(res, 400, { success: false, error: "Missing monitor id" });
          return;
        }
        const deleted = await db.deleteWebMonitor(auth.user.id, monitorId);
        sendJson(res, 200, { success: deleted, id: monitorId });
        return;
      }

      if (req.method === "PATCH") {
        if (!auth.user) {
          sendJson(res, 401, { success: false, error: "Unauthorized" });
          return;
        }
        const monitorId = pathname.replace(/^\/v1\/monitors\/?/, "").split("/")[0] || "";
        if (!monitorId) {
          sendJson(res, 400, { success: false, error: "Missing monitor id" });
          return;
        }
        const body = await readJsonBody(req);
        let parsedCondition: MonitorCondition | null | undefined = undefined;
        if (body.condition !== undefined) {
          try {
            parsedCondition = parseMonitorCondition(body.condition);
          } catch (err) {
            sendJson(res, 400, {
              success: false,
              error: (err as Error).message,
            });
            return;
          }
        }
        const updated = await db.updateWebMonitor(auth.user.id, monitorId, {
          name: body.name !== undefined ? (body.name ? String(body.name).trim() : null) : undefined,
          status:
            body.status === "paused" || body.status === "active"
              ? body.status
              : undefined,
          watchFor:
            body.watchFor !== undefined
              ? body.watchFor
                ? String(body.watchFor).trim()
                : null
              : undefined,
          condition:
            parsedCondition !== undefined
              ? (parsedCondition as unknown as Record<string, unknown> | null)
              : undefined,
          notifyEmail:
            body.notifyEmail !== undefined
              ? body.notifyEmail
                ? String(body.notifyEmail).trim()
                : null
              : undefined,
          webhookUrl:
            body.webhookUrl !== undefined
              ? body.webhookUrl
                ? String(body.webhookUrl).trim()
                : null
              : undefined,
          intervalMinutes:
            body.intervalMinutes !== undefined
              ? Number(body.intervalMinutes)
              : undefined,
        });
        if (!updated) {
          sendJson(res, 404, { success: false, error: "Monitor not found" });
          return;
        }
        sendJson(res, 200, {
          success: true,
          monitor: buildMonitorSummaryForExisting(updated),
        });
        return;
      }

      // POST /v1/monitors/:id/check — run an immediate check on an existing watch
      if (req.method === "POST" && /^\/v1\/monitors\/[^/]+\/check\/?$/.test(pathname)) {
        if (!auth.user) {
          sendJson(res, 401, { success: false, error: "Unauthorized" });
          return;
        }
        const start = performance.now();
        const parts = pathname.replace(/^\/v1\/monitors\//, "").split("/");
        const monitorId = parts[0] || "";
        const existing = await db.getWebMonitor(auth.user.id, monitorId);
        if (!existing) {
          sendJson(res, 404, { success: false, error: "Monitor not found" });
          return;
        }

        const estPages =
          existing.mode === "site"
            ? Math.min(25, Math.max(1, existing.maxPages || 5))
            : Math.max(1, existing.urls.length);
        const costCheck = await checkCreditsAvailable(auth, {
          endpoint: "/v1/monitors",
          pagesCount: estPages,
        });
        if (!costCheck.allowed) {
          sendJson(res, 402, {
            success: false,
            error: costCheck.error,
            credits: costCheck,
          });
          return;
        }

        let parsedCondition: MonitorCondition | null = null;
        if (existing.condition) {
          try {
            parsedCondition = parseMonitorCondition(existing.condition);
          } catch {
            parsedCondition = null;
          }
        }

        const checkResult = await runMonitorCheck({
          mode: existing.mode,
          url: existing.url,
          urls: existing.urls,
          maxPages: existing.maxPages,
          watchFor: existing.watchFor,
          condition: parsedCondition,
          bypassCache: true,
          isInitialBaseline: false,
          previousContentHash: existing.lastContentHash,
          previousSnapshot: existing.lastSnapshot,
          previousTitle: existing.lastTitle,
          previousTargetSnapshots: existing.targetSnapshots,
        });

        let notificationStatus: string | null = null;
        if (checkResult.triggered) {
          const notif = await sendMonitorNotifications({
            monitor: existing,
            userEmail: auth.user.email,
            userWebhookUrl: auth.user.webhookUrl,
            checkResult,
          });
          notificationStatus = notif.summary;
        }

        const updatedMonitor =
          (await db.recordWebMonitorCheck(existing.id, {
            urls: checkResult.trackedUrls,
            contentHash: checkResult.contentHash,
            title: checkResult.title,
            snapshot: checkResult.snapshot,
            diffSummary: checkResult.diffSummary,
            conditionMet: checkResult.conditionMet,
            triggered: checkResult.triggered,
            notificationStatus,
            targetSnapshots: checkResult.targetSnapshots,
            checkedAt: checkResult.checkedAt,
          })) || existing;

        const latencyMs = Math.round(performance.now() - start);
        const meter = await finalizeMeteredRequest({
          auth,
          costInput: {
            endpoint: "/v1/monitors",
            pagesCount: checkResult.pagesChecked,
          },
          targetUrlOrQuery: existing.url,
          cacheHit: false,
          cacheLayer: "miss",
          latencyMs,
        });

        sendJson(
          res,
          200,
          {
            success: true,
            monitor: buildMonitorSummaryForExisting(updatedMonitor),
            checkResult,
            snapshot: {
              title: checkResult.title,
              contentHash: checkResult.contentHash,
              markdownPreview: checkResult.snapshot,
              cached: false,
              cacheLayer: "miss",
            },
            credits: {
              charged: meter.creditsCharged,
              used: meter.creditsUsed,
              remaining: meter.creditsRemaining,
              limit: meter.creditsLimit,
            },
            latencyMs,
          },
          creditHeaders({ ...meter, cacheLayer: "miss" })
        );
        return;
      }

      if (req.method === "POST") {
        const start = performance.now();
        const body = await readJsonBody(req);

        let normalizedScope: Awaited<ReturnType<typeof normalizeAndValidateMonitorUrls>>;
        try {
          normalizedScope = await normalizeAndValidateMonitorUrls({
            mode: body.mode,
            url: body.url,
            urls: body.urls,
            maxPages: body.maxPages,
          });
        } catch (err) {
          sendJson(res, 400, {
            success: false,
            error: (err as Error).message,
          });
          return;
        }

        let parsedCondition: MonitorCondition | null = null;
        if (body.condition !== undefined && body.condition !== null && body.condition !== "") {
          try {
            parsedCondition = parseMonitorCondition(body.condition);
          } catch (err) {
            sendJson(res, 400, {
              success: false,
              error: (err as Error).message,
            });
            return;
          }
        }

        if (body.webhookUrl && String(body.webhookUrl).trim()) {
          if (await rejectUnsafeTarget(res, String(body.webhookUrl).trim())) return;
        }

        const estPages =
          normalizedScope.mode === "site"
            ? normalizedScope.maxPages
            : normalizedScope.urls.length;
        const costCheck = await checkCreditsAvailable(auth, {
          endpoint: "/v1/monitors",
          pagesCount: estPages,
        });
        if (!costCheck.allowed) {
          sendJson(res, 402, {
            success: false,
            error: costCheck.error,
            credits: costCheck,
          });
          return;
        }

        const watchFor = body.watchFor ? String(body.watchFor).trim() : null;
        const watchName = body.name ? String(body.name).trim() : null;
        const notifyEmail =
          body.notifyEmail !== undefined
            ? body.notifyEmail
              ? String(body.notifyEmail).trim()
              : "off"
            : auth.user?.email || null;

        const checkResult = await runMonitorCheck({
          mode: normalizedScope.mode,
          url: normalizedScope.primaryUrl,
          urls: normalizedScope.urls,
          maxPages: normalizedScope.maxPages,
          watchFor,
          condition: parsedCondition,
          bypassCache: body.checkNow !== false,
          isInitialBaseline: true,
        });

        let monitor = auth.user
          ? await db.createWebMonitor({
              userId: auth.user.id,
              name: watchName,
              mode: normalizedScope.mode,
              url: normalizedScope.primaryUrl,
              urls: checkResult.trackedUrls,
              maxPages: normalizedScope.maxPages,
              watchFor,
              condition: parsedCondition
                ? (parsedCondition as unknown as Record<string, unknown>)
                : null,
              notifyEmail,
              intervalMinutes: Number(body.intervalMinutes || 60),
              webhookUrl: body.webhookUrl ? String(body.webhookUrl).trim() : null,
              initialContentHash: checkResult.contentHash,
              lastTitle: checkResult.title,
              lastSnapshot: checkResult.snapshot,
              lastDiffSummary: checkResult.diffSummary,
              lastConditionMet: checkResult.conditionMet,
              targetSnapshots: checkResult.targetSnapshots,
              changeCount: checkResult.triggered ? 1 : 0,
              lastChangeDetectedAt: checkResult.triggered ? checkResult.checkedAt : null,
            })
          : {
              id: crypto.randomUUID(),
              userId: "anonymous",
              name: watchName,
              mode: normalizedScope.mode,
              url: normalizedScope.primaryUrl,
              urls: checkResult.trackedUrls,
              maxPages: normalizedScope.maxPages,
              watchFor,
              condition: parsedCondition
                ? (parsedCondition as unknown as Record<string, unknown>)
                : null,
              notifyEmail,
              intervalMinutes: Number(body.intervalMinutes || 60),
              lastContentHash: checkResult.contentHash,
              lastTitle: checkResult.title,
              lastSnapshot: checkResult.snapshot,
              lastDiffSummary: checkResult.diffSummary,
              lastConditionMet: checkResult.conditionMet,
              lastNotificationStatus: null,
              targetSnapshots: checkResult.targetSnapshots,
              changeCount: checkResult.triggered ? 1 : 0,
              lastCheckedAt: checkResult.checkedAt,
              lastChangeDetectedAt: checkResult.triggered ? checkResult.checkedAt : null,
              webhookUrl: body.webhookUrl ? String(body.webhookUrl).trim() : null,
              status: "active" as const,
              createdAt: checkResult.checkedAt,
            };

        if (checkResult.triggered && auth.user) {
          const notif = await sendMonitorNotifications({
            monitor,
            userEmail: auth.user.email,
            userWebhookUrl: auth.user.webhookUrl,
            checkResult,
          });
          monitor =
            (await db.recordWebMonitorCheck(monitor.id, {
              urls: checkResult.trackedUrls,
              contentHash: checkResult.contentHash,
              title: checkResult.title,
              snapshot: checkResult.snapshot,
              diffSummary: checkResult.diffSummary,
              conditionMet: checkResult.conditionMet,
              triggered: false,
              notificationStatus: notif.summary,
              targetSnapshots: checkResult.targetSnapshots,
              checkedAt: checkResult.checkedAt,
            })) || monitor;
        }

        const latencyMs = Math.round(performance.now() - start);
        const meter = await finalizeMeteredRequest({
          auth,
          costInput: {
            endpoint: "/v1/monitors",
            pagesCount: checkResult.pagesChecked,
          },
          targetUrlOrQuery: normalizedScope.primaryUrl,
          cacheHit: checkResult.cacheHit,
          cacheLayer: checkResult.cacheLayer,
          latencyMs,
        });

        sendJson(
          res,
          200,
          {
            success: true,
            monitor: {
              ...monitor,
              conditionJev: parsedCondition
                ? formatMonitorConditionJev(parsedCondition)
                : null,
            },
            checkResult,
            snapshot: {
              title: checkResult.title,
              contentHash: checkResult.contentHash,
              markdownPreview: checkResult.snapshot,
              cached: checkResult.cacheHit,
              cacheLayer: checkResult.cacheLayer,
            },
            credits: {
              charged: meter.creditsCharged,
              used: meter.creditsUsed,
              remaining: meter.creditsRemaining,
              limit: meter.creditsLimit,
            },
            latencyMs,
          },
          creditHeaders({ ...meter, cacheLayer: checkResult.cacheLayer })
        );
        return;
      }
    }

    // ========================================================================
    // 0. POST /v1/demo: anonymous landing-page demo (no credits, IP rate limit)
    // ========================================================================
    if (pathname === "/v1/demo" && req.method === "POST") {
      const ip = getClientIp(req);
      const rl = checkDemoRateLimit(ip);
      if (!rl.allowed) {
        sendJson(
          res,
          429,
          {
            success: false,
            error:
              "You've tried a lot of searches. Sign up free to keep going.",
            retryAfterSec: rl.retryAfterSec,
          },
          { "Retry-After": String(rl.retryAfterSec) }
        );
        return;
      }
      const hdr = (k: string) => {
        const v = req.headers[k];
        return typeof v === "string" && v ? v : undefined;
      };
      try {
        const body = await readJsonBody(req);
        const out = await runDemo(body, {
          location: {
            country: hdr("x-vercel-ip-country") || hdr("cf-ipcountry"),
            region: hdr("x-vercel-ip-country-region"),
            city: hdr("x-vercel-ip-city"),
            timezone: hdr("x-vercel-ip-timezone"),
          },
        });
        if (!out.success) {
          sendJson(res, out.status, { success: false, error: out.error });
          return;
        }
        sendJson(res, 200, out, {
          "X-Demo-Remaining": String(rl.remaining),
          "Cache-Control": "no-store",
        });
      } catch {
        sendJson(res, 500, {
          success: false,
          error: "Something went wrong. Try another search.",
        });
      }
      return;
    }

    // Enforce API key when WEBCRAWL_API_KEY is configured and caller is neither authenticated nor allowed anonymously
    if (!auth.authenticated && !auth.isAnonymousAllowed) {
      sendJson(res, 401, {
        success: false,
        error: auth.error || "Unauthorized API key",
      });
      return;
    }

    // ========================================================================
    // D. GET /v1/search/categories, GET /v1/targets & GET /v1/extract/:jobId
    // ========================================================================
    if (
      req.method === "GET" &&
      (pathname === "/v1/targets" || pathname === "/v2/targets")
    ) {
      sendJson(res, 200, {
        success: true,
        targets: listTargets().map((t) => ({
          id: t.id,
          name: t.name,
          category: t.category,
          returns: t.returns,
          requirements: t.requirements,
          examples: t.examples,
        })),
      });
      return;
    }

    if (
      req.method === "GET" &&
      (pathname === "/v1/search/categories" ||
        pathname === "/v2/search/categories")
    ) {
      sendJson(res, 200, { success: true, ...getSearchCategoriesCatalog() });
      return;
    }

    // GET /v1/runs/:id: status, spans and result of an interact/crawl run.
    // `?stream=1` streams the run's events as NDJSON instead.
    const runMatch = /^\/v[12]\/runs\/([^/]+)$/.exec(pathname);
    if (req.method === "GET" && runMatch) {
      const runId = decodeURIComponent(runMatch[1]!);
      const lookup = await getOwnedRun(runId, ownerKey(auth));
      if (!lookup) {
        sendJson(res, 404, { success: false, error: "Run not found" });
        return;
      }
      const wantsStream = reqUrl.searchParams.get("stream") === "1";
      const streamRes = res as ServerResponse & {
        sendWebStream?: (s: number, h: Record<string, string>, b: ReadableStream<Uint8Array>) => void;
      };
      if (wantsStream && streamRes.sendWebStream) {
        const startIndex = Math.max(0, Math.floor(Number(reqUrl.searchParams.get("startIndex") || 0)) || 0);
        streamRes.sendWebStream(
          200,
          {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "X-Run-Status": lookup.status,
          },
          runEventsAsNdjson(lookup.run, startIndex)
        );
        return;
      }
      sendJson(res, 200, await describeRun(runId, lookup));
      return;
    }

    if (req.method === "GET" && pathname.startsWith("/v1/extract/")) {
      const jobId = pathname.split("/").pop() || "";
      const job = extractJobs.get(jobId);
      if (!job) {
        sendJson(res, 404, {
          success: false,
          status: "failed",
          error: "Extract job not found",
        });
        return;
      }
      sendJson(res, 200, {
        success: true,
        id: job.id,
        status: job.status,
        data: job.data,
      });
      return;
    }

    if (req.method !== "POST") {
      sendJson(res, 405, {
        success: false,
        error: `Method ${req.method} not allowed`,
      });
      return;
    }

    const body = await readJsonBody(req);

    // ========================================================================
    // 1. POST /v1/scrape (1 credit/page | +2 credits if structured extraction requested)
    //    Uses 3-tier L1 Memory -> L2 Disk -> L3 Postgres (`crawled_pages`) cache!
    // ========================================================================
    if (pathname === "/v1/scrape" || pathname === "/v2/scrape") {
      const start = performance.now();
      const targetUrl = String(body.url || "").trim();
      if (!targetUrl) {
        sendJson(res, 400, {
          success: false,
          error: "Missing `url` parameter",
        });
        return;
      }
      if (await rejectUnsafeTarget(res, targetUrl)) return;

      const wantsStructured = Boolean(
        body.extract || body.schema || body.structuredData
      );
      const costInput = {
        endpoint: "/v1/scrape" as const,
        pagesCount: 1,
        hasStructuredData: wantsStructured,
      };
      const precheck = await checkCreditsAvailable(auth, costInput);
      if (!precheck.allowed) {
        sendJson(res, 402, {
          success: false,
          error: precheck.error,
          credits: precheck,
        });
        return;
      }

      const retainImages =
        body.retainImages === "none" ||
        req.headers["x-retain-images"] === "none"
          ? "none"
          : "all";
      const bypassCache = isCacheDisabled(req, body);
      const timeoutMs = Number(body.timeout || 15000);

      const asList = (v: unknown): string[] =>
        Array.isArray(v) ? v.map(String).map((x) => x.trim()).filter(Boolean).slice(0, 50) : [];
      // Default is full-page markdown. onlyMainContent:true opts into a trimmed extract.
      const onlyMainContent =
        body.onlyMainContent === true || body.onlyMainContent === "true";
      const mdOptions: MarkdownOptions = {
        retainImages: retainImages as "all" | "none",
        onlyMainContent,
        includeTags: asList(body.includeTags),
        excludeTags: asList(body.excludeTags),
      };
      const hasCustomMd =
        onlyMainContent ||
        (mdOptions.includeTags?.length ?? 0) > 0 ||
        (mdOptions.excludeTags?.length ?? 0) > 0;
      // Results shaped by custom options must not share cache entries with the default shape.
      // `|full` bumps the default cache namespace after switching away from main-content-only.
      const cacheVariant = hasCustomMd
        ? `${retainImages}|${sha256(JSON.stringify(mdOptions)).slice(0, 12)}`
        : `${retainImages}|full`;

      if (!bypassCache) {
        const cached = await getCachedPageAsync(targetUrl, cacheVariant);
        if (cached) {
          let structuredData = cached.structuredData ?? null;
          if (wantsStructured && !structuredData) {
            const extracted = await hostedExtractWebsiteData(targetUrl, {
              prompt: body.prompt ? String(body.prompt) : undefined,
              schema: (body.schema as Record<string, unknown>) || undefined,
              markdown: cached.markdown,
              title: cached.title,
              bypassCache: true,
              aiDistinctId: auth.user?.id,
            });
            if (extractSucceeded(extracted)) {
              structuredData = publicExtractData(extracted);
              delete structuredData.cached;
              delete structuredData.cacheLayer;
            }
          }
          const latencyMs = Math.round(performance.now() - start);
          const cacheLayer = cached.cacheLayer || "postgres";
          const meter = await finalizeMeteredRequest({
            auth,
            costInput,
            targetUrlOrQuery: targetUrl,
            cacheHit: true,
            cacheLayer,
            latencyMs,
          });
          sendJson(
            res,
            200,
            {
              success: true,
              url: targetUrl,
              title: cached.title,
              markdown: cached.markdown,
              links: cached.links,
              ...(structuredData ? { structuredData } : {}),
              cached: true,
              cacheLayer,
              credits: {
                charged: meter.creditsCharged,
                baseCredits: meter.baseCredits,
                structuredDataCredits: meter.structuredDataCredits,
                used: meter.creditsUsed,
                remaining: meter.creditsRemaining,
                limit: meter.creditsLimit,
              },
              metadata: {
                title: cached.title,
                statusCode: cached.statusCode,
                sourceURL: targetUrl,
                contentHash: cached.contentHash,
                tier: "cache",
                cacheLayer,
                cachedAt: new Date(cached.cachedAt).toISOString(),
                expiresAt: new Date(cached.expiresAt).toISOString(),
                latencyMs,
              },
              data: {
                title: cached.title,
                content: cached.markdown,
                markdown: cached.markdown,
                links: cached.links,
                ...(structuredData ? { structuredData } : {}),
                metadata: { statusCode: cached.statusCode, cacheLayer },
              },
            },
            creditHeaders({ ...meter, cacheLayer })
          );
          return;
        }
      }

      let statusCode = 200;
      let html = "";
      let tier: "static" | "sandbox" | "cloudflare" | "browser" = "static";

      // Special fast-path for Google Search / Google News Search URLs (?q=...) to bypass SG_REL JS gate
      let parsedGoogleSearch: {
        title: string;
        markdown: string;
        links: string[];
      } | null = null;
      try {
        const parsedTarget = new URL(targetUrl);
        const searchQuery = parsedTarget.searchParams.get("q");
        const isGoogleWebSearch =
          parsedTarget.hostname.includes("google.") &&
          parsedTarget.pathname.startsWith("/search") &&
          Boolean(searchQuery);
        const isGoogleNewsSearch =
          parsedTarget.hostname === "news.google.com" && Boolean(searchQuery);

        if ((isGoogleWebSearch || isGoogleNewsSearch) && searchQuery) {
          const [webSearch, newsItems] = await Promise.all([
            searchWeb({ query: searchQuery, limit: 10 }),
            fetchGoogleNewsSearchRss(searchQuery, 10),
          ]);
          const mdLines: string[] = [
            `# Google Search Results: ${searchQuery}\n`,
          ];
          const discoveredLinks: string[] = [];

          if (webSearch.data.length > 0 && !isGoogleNewsSearch) {
            mdLines.push(`## Organic Web Results\n`);
            for (const item of webSearch.data) {
              mdLines.push(`### [${item.title}](${item.url})`);
              if (item.description) {
                mdLines.push(`${item.description}\n`);
              }
              discoveredLinks.push(item.url);
            }
          }

          if (newsItems.length > 0) {
            mdLines.push(`## Google News Results\n`);
            for (const n of newsItems) {
              mdLines.push(`### [${n.title}](${n.url})`);
              if (n.description) {
                mdLines.push(`${n.description}\n`);
              }
              if (!discoveredLinks.includes(n.url)) {
                discoveredLinks.push(n.url);
              }
            }
          }

          if (discoveredLinks.length > 0) {
            parsedGoogleSearch = {
              title: `${searchQuery} - Google Search`,
              markdown: mdLines.join("\n").trim(),
              links: discoveredLinks,
            };
          }
        }
      } catch {
        // Not a valid Google search URL; proceed normally
      }

      if (!parsedGoogleSearch) {
        // YouTube links: read the captions as a transcript.
        const scrapeYtId = youtubeVideoId(targetUrl);
        if (scrapeYtId) {
          const handled = await respondWithParsedFile({
            req,
            res,
            auth,
            body,
            start,
            endpoint: "/v1/scrape",
            resource: { body: new Uint8Array(0), contentType: "video/youtube" },
            target: targetUrl,
            fileName: targetUrl,
            youtubeId: scrapeYtId,
          });
          if (handled) return;
        }
        // Binary files (PDF, Office, images, audio/video): parse instead of HTML conversion.
        let fileResource: FetchedResource | undefined;
        if (looksLikeBinaryUrl(targetUrl)) {
          try {
            fileResource = await fetchResource(targetUrl, {
              timeoutMs: Math.max(timeoutMs, 30_000),
              maxBytes: maxDownloadBytes(),
            });
          } catch (err) {
            if (err instanceof ResourceTooLargeError) {
              sendJson(res, 413, { success: false, error: err.message });
              return;
            }
          }
        }
        if (fileResource) {
          const handled = await respondWithParsedFile({
            req,
            res,
            auth,
            body,
            start,
            endpoint: "/v1/scrape",
            resource: fileResource,
            target: targetUrl,
            hasStructuredData: wantsStructured,
          });
          if (handled) return;
          html = new TextDecoder().decode(fileResource.body);
          statusCode = fileResource.status;
        } else {
          try {
            const upstreamRes = await fetchWithTlsImpersonation(
              targetUrl,
              timeoutMs
            );
            statusCode = upstreamRes.status;
            html = upstreamRes.html;
            // Extensionless file links (e.g. /download?id=1) are detected by content type.
            if (isBinaryContentType(upstreamRes.headers["content-type"])) {
              const resource = await fetchResource(targetUrl, {
                timeoutMs: Math.max(timeoutMs, 30_000),
                maxBytes: maxDownloadBytes(),
              });
              const handled = await respondWithParsedFile({
                req,
                res,
                auth,
                body,
                start,
                endpoint: "/v1/scrape",
                resource,
                target: targetUrl,
                hasStructuredData: wantsStructured,
              });
              if (handled) return;
            }
          } catch (err) {
            if (err instanceof ResourceTooLargeError) {
              sendJson(res, 413, { success: false, error: err.message });
              return;
            }
            statusCode = 503;
            html = "";
          }
        }
      }

      let parsed = parsedGoogleSearch
        ? parsedGoogleSearch
        : html
          ? fastHtmlToMarkdown(html, targetUrl, mdOptions)
          : { title: targetUrl, markdown: "", links: [] as string[] };

      // Check if we need Tier 2/3 escalation (JS SPA shell or WAF 403/503 challenge)
      if (
        Boolean(body.render) ||
        needsBrowserEscalation(statusCode, html, parsed.markdown)
      ) {
        const escalated = await escalateToSandboxOrBrowser(targetUrl, {
          retainImages,
          timeoutMs,
          // Only a bot check (not a thin JS shell) is worth a real-browser cold start.
          browser: body.stealth !== false && isAntiBotChallenge(html, statusCode),
          browserBudgetMs: 30_000,
        });
        if (escalated && escalated.markdown.length > parsed.markdown.length) {
          parsed = {
            title: escalated.title,
            markdown: escalated.markdown,
            links: escalated.links,
          };
          statusCode = escalated.statusCode;
          tier = escalated.tier;
        }
      }

      let structuredData: Record<string, unknown> | null = null;
      if (wantsStructured && parsed.markdown.length > 0) {
        const extracted = await hostedExtractWebsiteData(targetUrl, {
          prompt: body.prompt ? String(body.prompt) : undefined,
          schema: (body.schema as Record<string, unknown>) || undefined,
          markdown: parsed.markdown,
          title: parsed.title,
          bypassCache: true,
          aiDistinctId: auth.user?.id,
        });
        if (extractSucceeded(extracted)) {
          structuredData = publicExtractData(extracted);
          delete structuredData.cached;
          delete structuredData.cacheLayer;
        }
      }

      const contentHash = sha256(parsed.markdown);
      if (
        statusCode >= 200 &&
        statusCode < 400 &&
        parsed.markdown.length > 0 &&
        !isBlockedScrape(statusCode, parsed.title, parsed.markdown)
      ) {
        setCachedPage(targetUrl, cacheVariant, {
          title: parsed.title,
          markdown: parsed.markdown,
          links: parsed.links,
          structuredData,
          statusCode,
          contentHash,
        });
      }

      const latencyMs = Math.round(performance.now() - start);

      // The site still refused us after escalation: report failure, charge nothing.
      if (isBlockedScrape(statusCode, parsed.title, parsed.markdown)) {
        const error = blockedScrapeError(statusCode);
        const credits = zeroChargeCredits(auth.user);
        sendJson(
          res,
          200,
          {
            success: false,
            blocked: true,
            url: targetUrl,
            error,
            title: targetUrl,
            markdown: "",
            links: [],
            cached: false,
            cacheLayer: "miss",
            credits,
            metadata: { statusCode, sourceURL: targetUrl, tier, cacheLayer: "miss", latencyMs, blocked: true },
            data: { url: targetUrl, title: targetUrl, markdown: "", links: [] },
          },
          {
            "X-Credits-Charged": "0",
            "X-Credits-Used": String(credits.used),
            "X-Credits-Remaining": String(credits.remaining),
            "X-Credits-Limit": String(credits.limit),
            "X-Cache-Layer": "miss",
          }
        );
        return;
      }

      const meter = await finalizeMeteredRequest({
        auth,
        costInput,
        targetUrlOrQuery: targetUrl,
        statusCode,
        cacheHit: false,
        cacheLayer: "miss",
        latencyMs,
      });

      sendJson(
        res,
        200,
        {
          success: statusCode < 500,
          url: targetUrl,
          title: parsed.title,
          markdown: parsed.markdown,
          links: parsed.links,
          ...(structuredData ? { structuredData } : {}),
          cached: false,
          cacheLayer: "miss",
          credits: {
            charged: meter.creditsCharged,
            baseCredits: meter.baseCredits,
            structuredDataCredits: meter.structuredDataCredits,
            used: meter.creditsUsed,
            remaining: meter.creditsRemaining,
            limit: meter.creditsLimit,
          },
          metadata: {
            title: parsed.title,
            statusCode,
            sourceURL: targetUrl,
            contentHash,
            tier,
            cacheLayer: "miss",
            latencyMs,
          },
          data: {
            title: parsed.title,
            content: parsed.markdown,
            markdown: parsed.markdown,
            links: parsed.links,
            ...(structuredData ? { structuredData } : {}),
            metadata: {
              title: parsed.title,
              statusCode,
              sourceURL: targetUrl,
            },
          },
        },
        creditHeaders({ ...meter, cacheLayer: "miss" })
      );
      return;
    }

    // ========================================================================
    // 2. POST /v1/crawl ("Crawl entire website": 1 credit/page crawled, +2 if structured)
    //    Reuses pages already in L3 Postgres (`crawled_pages`) without re-crawling!
    // ========================================================================
    if (pathname === "/v1/crawl" || pathname === "/v2/crawl") {
      const targetUrl = String(body.url || "").trim();
      if (!targetUrl) {
        sendJson(res, 400, {
          success: false,
          error: "Missing `url` parameter",
        });
        return;
      }
      if (await rejectUnsafeTarget(res, targetUrl)) return;
      const sitemapUrls = sitemapList(body);
      if (await rejectUnsafeSitemaps(res, sitemapUrls)) return;
      const asyncMode = body.async === true || body.async === "true";
      const maxPages = resolveCrawlPages(body.maxPages ?? body.limit, asyncMode);
      const extractStructured = Boolean(body.extractStructured || body.structuredData);
      const bypassCache = isCacheDisabled(req, body);

      // Precheck against the full page budget so an unaffordable run fails fast.
      const precheck = await checkCreditsAvailable(auth, {
        endpoint: "/v1/crawl",
        pagesCount: maxPages,
        hasStructuredData: extractStructured,
      });
      if (!precheck.allowed) {
        sendJson(res, 402, {
          success: false,
          error: precheck.error,
          credits: precheck,
        });
        return;
      }

      let run: Awaited<ReturnType<typeof startCrawlRun>>;
      try {
        run = await startCrawlRun(
          {
            url: targetUrl,
            maxPages,
            includeSubdomains: Boolean(body.includeSubdomains),
            onlyRootDomain:
              typeof body.onlyRootDomain === "boolean" ? body.onlyRootDomain : undefined,
            includePaths: pathList(body.includePaths),
            excludePaths: pathList(body.excludePaths),
            sitemapUrls,
            restrictToSubpath: body.restrictToSubpath === false ? false : undefined,
            bypassCache,
            extractStructured,
            timeoutMs: body.timeout ? Number(body.timeout) : 20_000,
            stealth: body.stealth !== false,
            userId: auth.user?.id ?? null,
            apiKeyId: auth.apiKey?.id ?? null,
          },
          ownerKey(auth)
        );
      } catch (err) {
        sendJson(res, 503, { success: false, error: `Could not start crawl: ${errorMessage(err)}` });
        return;
      }

      if (asyncMode) {
        sendRunAccepted(res, run.runId, "crawl");
        return;
      }

      const waited = await waitForRun<CrawlRunResult>(run);
      if (waited.state === "running") {
        sendRunAccepted(res, run.runId, "crawl");
        return;
      }
      if (waited.state === "failed") {
        sendJson(res, 502, { success: false, id: run.runId, status: "failed", error: waited.error });
        return;
      }
      const result = waited.value;
      sendJson(
        res,
        result.success ? 200 : 502,
        { ...result, id: run.runId, status: "completed" },
        runCreditHeaders(result.credits)
      );
      return;
    }

    // ========================================================================
    // 3. POST /v1/interact ("Interact with a page": 3 credits for the first sandbox minute, +2 per extra minute)
    // ========================================================================
    if (pathname === "/v1/interact" || pathname === "/v2/interact") {
      const parsed = validateInteractRequest(body);
      if (!parsed.ok) {
        sendJson(res, 400, { success: false, error: parsed.error });
        return;
      }

      // Never fake success: without a browser, nothing runs and nothing is charged.
      if (interactBackend() === "none") {
        sendJson(res, 503, {
          success: false,
          code: "browser_unavailable",
          error: "No browser is available on this server, so the actions were not run. Nothing was charged.",
          url: parsed.url,
          actionsExecuted: parsed.actions.map((a, i) => ({
            step: i + 1,
            type: a.type,
            selector: a.selector,
            status: "skipped",
          })),
        });
        return;
      }

      // Precheck against the longest the session may run; the charge uses actual sandbox time.
      const precheck = await checkCreditsAvailable(auth, {
        endpoint: "/v1/interact",
        sessionMs: parsed.sessionSeconds * 1000,
      });
      if (!precheck.allowed) {
        sendJson(res, 402, {
          success: false,
          error: precheck.error,
          credits: precheck,
        });
        return;
      }

      let run: Awaited<ReturnType<typeof startInteractRun>>;
      try {
        run = await startInteractRun(
          {
            url: parsed.url,
            actions: parsed.actions,
            sessionSeconds: parsed.sessionSeconds,
            userId: auth.user?.id ?? null,
            apiKeyId: auth.apiKey?.id ?? null,
          },
          ownerKey(auth)
        );
      } catch (err) {
        sendJson(res, 503, { success: false, error: `Could not start interact run: ${errorMessage(err)}` });
        return;
      }

      const asyncMode = body.async === true || body.async === "true";
      if (asyncMode) {
        sendRunAccepted(res, run.runId, "interact");
        return;
      }

      const waited = await waitForRun<InteractRunResult>(run);
      if (waited.state === "running") {
        sendRunAccepted(res, run.runId, "interact");
        return;
      }
      if (waited.state === "failed") {
        // The workflow only fails outright when the browser could not start (nothing charged).
        sendJson(res, 503, {
          success: false,
          id: run.runId,
          status: "failed",
          code: "browser_unavailable",
          error: waited.error,
          url: parsed.url,
          credits: { charged: 0 },
        });
        return;
      }
      const result = waited.value;
      sendJson(
        res,
        // A failed action is the caller's input not matching the page: 422, with the trace.
        result.success ? 200 : 422,
        {
          success: result.success,
          id: run.runId,
          status: "completed",
          url: result.url,
          finalUrl: result.finalUrl,
          title: result.title,
          markdown: result.markdown,
          links: result.links,
          statusCode: result.statusCode,
          actionsExecuted: result.actions,
          ...(result.failedStep !== undefined ? { failedStep: result.failedStep } : {}),
          ...(result.error ? { error: result.error } : {}),
          cached: false,
          credits: result.credits,
          latencyMs: result.durationMs,
        },
        runCreditHeaders(result.credits)
      );
      return;
    }

    // ========================================================================
    // 4. POST /v1/parse ("Parse a file": URL, HTML, CSV, JSON, or Markdown -> structured tables + Markdown)
    // ========================================================================
    if (pathname === "/v1/parse" || pathname === "/v2/parse") {
      const start = performance.now();
      const fileUrl = body.url ? String(body.url).trim() : "";
      let rawContent = body.content ? String(body.content) : "";
      let fileName = body.fileName ? String(body.fileName) : fileUrl || "document.html";

      // Binary inputs: multipart/raw upload (via the bridge) or base64 in JSON.
      const upload = (req as IncomingMessage & { upload?: { bytes: Uint8Array; contentType: string; fileName?: string } }).upload;
      const b64Source =
        typeof body.base64 === "string"
          ? body.base64
          : body.file && typeof body.file === "object" && typeof (body.file as Record<string, unknown>).data === "string"
            ? String((body.file as Record<string, unknown>).data)
            : "";
      if (upload || b64Source) {
        let bytes: Uint8Array;
        let contentType = upload?.contentType || String(body.contentType || (body.file as Record<string, unknown> | undefined)?.contentType || "");
        if (upload) {
          bytes = upload.bytes;
        } else {
          const m = /^data:([^;,]+)?(;base64)?,/.exec(b64Source);
          if (m?.[1] && !contentType) contentType = m[1];
          const b64 = m ? b64Source.slice(m[0].length) : b64Source;
          bytes = new Uint8Array(Buffer.from(b64.replace(/\s+/g, ""), "base64"));
        }
        if (bytes.byteLength === 0) {
          sendJson(res, 400, { success: false, error: "The uploaded file is empty" });
          return;
        }
        if (bytes.byteLength > maxDownloadBytes()) {
          sendJson(res, 413, { success: false, error: `File is ${(bytes.byteLength / 1e6).toFixed(1)} MB; the limit is ${(maxDownloadBytes() / 1e6).toFixed(0)} MB` });
          return;
        }
        const name =
          upload?.fileName ||
          (body.fileName ? String(body.fileName) : undefined) ||
          ((body.file as Record<string, unknown> | undefined)?.fileName as string | undefined);
        const handled = await respondWithParsedFile({
          req,
          res,
          auth,
          body,
          start,
          endpoint: "/v1/parse",
          resource: { body: bytes, contentType: contentType.split(";")[0].trim().toLowerCase() },
          target: name || "upload",
          fileName: name,
        });
        if (handled) return;
        // Not a binary kind (e.g. an uploaded .html/.csv): fall through to the text path.
        if (!rawContent) {
          rawContent = new TextDecoder().decode(bytes);
          if (name) fileName = name;
        }
      }

      if (!fileUrl && !rawContent) {
        sendJson(res, 400, {
          success: false,
          error: "Provide `url`, `content`, `base64`, or upload a file (multipart/form-data `file`)",
        });
        return;
      }

      // Durable run for big PDFs / long media: `async: true` returns 202 + run id; sync waits
      // up to the route budget then hands back the run id if it is still going.
      if (fileUrl && (body.async === true || body.async === "true")) {
        const opts = readParseOptions(body);
        const precheck = await checkCreditsAvailable(auth, { endpoint: "/v1/parse", parseEstimate: 1 });
        if (!precheck.allowed) {
          sendJson(res, 402, { success: false, error: precheck.error, credits: precheck });
          return;
        }
        let run: Awaited<ReturnType<typeof startParseRun>>;
        try {
          run = await startParseRun(
            {
              url: fileUrl,
              ...opts,
              bypassCache: isCacheDisabled(req, body),
              userId: auth.user?.id ?? null,
              apiKeyId: auth.apiKey?.id ?? null,
            },
            ownerKey(auth)
          );
        } catch (err) {
          sendJson(res, 503, { success: false, error: `Could not start parse: ${errorMessage(err)}` });
          return;
        }
        if (body.wait !== true) {
          sendRunAccepted(res, run.runId, "parse");
          return;
        }
        const waited = await waitForRun<ParseRunResult>(run);
        if (waited.state === "running") {
          sendRunAccepted(res, run.runId, "parse");
          return;
        }
        if (waited.state === "failed") {
          sendJson(res, 502, { success: false, id: run.runId, status: "failed", error: waited.error });
          return;
        }
        sendJson(
          res,
          waited.value.success ? 200 : 422,
          { ...waited.value, id: run.runId, status: "completed" },
          runCreditHeaders(waited.value.credits)
        );
        return;
      }

      // YouTube links: read the captions as a transcript.
      const ytId = fileUrl ? youtubeVideoId(fileUrl) : undefined;
      if (ytId) {
        const handled = await respondWithParsedFile({
          req,
          res,
          auth,
          body,
          start,
          endpoint: "/v1/parse",
          resource: { body: new Uint8Array(0), contentType: "video/youtube" },
          target: fileUrl,
          fileName: fileUrl,
          youtubeId: ytId,
        });
        if (handled) return;
      }

      // File URLs (PDF, Office, image, audio/video) go to the file parser.
      if (fileUrl) {
        try {
          let resource: FetchedResource | undefined;
          if (looksLikeBinaryUrl(fileUrl)) {
            resource = await fetchResource(fileUrl, { timeoutMs: 30_000, maxBytes: maxDownloadBytes() });
          } else {
            const probe = await fetchWithTlsImpersonation(fileUrl, 12_000);
            if (isBinaryContentType(probe.headers["content-type"])) {
              resource = await fetchResource(fileUrl, { timeoutMs: 30_000, maxBytes: maxDownloadBytes() });
            }
          }
          if (resource) {
            const handled = await respondWithParsedFile({
              req,
              res,
              auth,
              body,
              start,
              endpoint: "/v1/parse",
              resource,
              target: fileUrl,
            });
            if (handled) return;
          }
        } catch (err) {
          if (err instanceof ResourceTooLargeError) {
            sendJson(res, 413, { success: false, error: err.message });
            return;
          }
          // Fall through to the HTML path, which reports its own errors.
        }
      }

      const precheck = await checkCreditsAvailable(auth, {
        endpoint: "/v1/parse",
        hasStructuredData: true,
      });
      if (!precheck.allowed) {
        sendJson(res, 402, {
          success: false,
          error: precheck.error,
          credits: precheck,
        });
        return;
      }

      let title = fileName;
      let markdown = "";
      let links: string[] = [];
      let cacheHit = false;
      let cacheLayer: "memory" | "disk" | "postgres" | "miss" = "miss";

      if (fileUrl) {
        const cached = !isCacheDisabled(req, body)
          ? await getCachedPageAsync(fileUrl, "all")
          : undefined;
        if (cached && cached.markdown.length > 0) {
          title = cached.title;
          markdown = cached.markdown;
          links = cached.links;
          cacheHit = true;
          cacheLayer = cached.cacheLayer || "postgres";
        } else {
          const fetched = await fetchWithTlsImpersonation(fileUrl, 12_000);
          const parsed = fastHtmlToMarkdown(fetched.html, fileUrl);
          title = parsed.title;
          markdown = parsed.markdown;
          links = parsed.links;
          if (markdown.length > 0) {
            setCachedPage(fileUrl, "all", {
              title,
              markdown,
              links,
              statusCode: fetched.status,
              contentHash: sha256(markdown),
            });
          }
        }
      } else {
        if (/<[a-z][\s\S]*>/i.test(rawContent)) {
          const parsed = fastHtmlToMarkdown(rawContent, "https://file.local/");
          title = parsed.title || fileName;
          markdown = parsed.markdown;
          links = parsed.links;
        } else {
          markdown = rawContent.trim();
        }
      }

      const headings = Array.from(markdown.matchAll(/^(#{1,4})\s+([^\n]+)/gm)).map(
        (m) => ({
          level: m[1].length,
          text: m[2].trim(),
        })
      );
      const wordCount = markdown.split(/\s+/).filter(Boolean).length;

      const latencyMs = Math.round(performance.now() - start);
      const meter = await finalizeMeteredRequest({
        auth,
        costInput: { endpoint: "/v1/parse", hasStructuredData: true },
        targetUrlOrQuery: fileUrl || fileName,
        cacheHit,
        cacheLayer,
        latencyMs,
      });

      sendJson(
        res,
        200,
        {
          success: true,
          fileName,
          title,
          markdown,
          structuredData: {
            title,
            wordCount,
            headingsCount: headings.length,
            headings: headings.slice(0, 25),
            linksCount: links.length,
            links: links.slice(0, 25),
          },
          cached: cacheHit,
          cacheLayer,
          credits: {
            charged: meter.creditsCharged,
            baseCredits: meter.baseCredits,
            structuredDataCredits: meter.structuredDataCredits,
            used: meter.creditsUsed,
            remaining: meter.creditsRemaining,
            limit: meter.creditsLimit,
          },
          latencyMs,
        },
        creditHeaders({ ...meter, cacheLayer })
      );
      return;
    }

    // ========================================================================
    // 5. POST /v1/map (Replaces `fireCrawlApp.mapUrl`: L3 Postgres site cache)
    // ========================================================================
    if (pathname === "/v1/map" || pathname === "/v2/map") {
      const targetUrl = String(body.url || "");
      if (!targetUrl) {
        sendJson(res, 400, {
          success: false,
          error: "Missing `url` parameter",
        });
        return;
      }
      if (await rejectUnsafeTarget(res, targetUrl)) return;

      const precheck = await checkCreditsAvailable(auth, {
        endpoint: "/v1/map",
      });
      if (!precheck.allowed) {
        sendJson(res, 402, {
          success: false,
          error: precheck.error,
          credits: precheck,
        });
        return;
      }

      const bypassCache = isCacheDisabled(req, body);
      const mapSitemaps = sitemapList(body);
      if (await rejectUnsafeSitemaps(res, mapSitemaps)) return;
      const rawDomains = Array.isArray(body.selectedDomains)
        ? body.selectedDomains
        : Array.isArray(body.allowedDomains)
          ? body.allowedDomains
          : undefined;
      const result = await mapWebsiteUrls(targetUrl, {
        onlyRootDomain:
          typeof body.onlyRootDomain === "boolean"
            ? body.onlyRootDomain
            : undefined,
        includeSubdomains: Boolean(body.includeSubdomains),
        selectedDomains: rawDomains ? rawDomains.map(String) : undefined,
        limit: body.limit ? Number(body.limit) : undefined,
        maxCrawlPages:
          body.maxCrawlPages !== undefined
            ? Number(body.maxCrawlPages)
            : body.maxCrawl !== undefined
              ? Number(body.maxCrawl)
              : undefined,
        timeoutMs: body.timeout ? Number(body.timeout) : undefined,
        maxDepth: body.maxDepth ? Number(body.maxDepth) : undefined,
        includePaths: pathList(body.includePaths),
        excludePaths: pathList(body.excludePaths),
        sitemapUrls: mapSitemaps,
        restrictToSubpath: body.restrictToSubpath === false ? false : undefined,
        bypassCache,
        // Sync route caps at 60s: keep the stealth browser well inside that.
        stealth: body.stealth !== false,
        stealthBudgetMs: 30_000,
      });

      const cacheLayer = result.cached
        ? result.cacheLayer || "postgres"
        : "miss";
      const meter = await finalizeMeteredRequest({
        auth,
        costInput: { endpoint: "/v1/map" },
        targetUrlOrQuery: targetUrl,
        cacheHit: Boolean(result.cached),
        cacheLayer,
        latencyMs: result.latencyMs,
      });

      sendJson(
        res,
        200,
        {
          ...result,
          credits: {
            charged: meter.creditsCharged,
            used: meter.creditsUsed,
            remaining: meter.creditsRemaining,
            limit: meter.creditsLimit,
          },
        },
        creditHeaders({ ...meter, cacheLayer })
      );
      return;
    }

    // ========================================================================
    // 6. POST /v1/status-batch (Replaces `websiteDeletedPages.ts` `scrapeUrl` status checks)
    // ========================================================================
    if (pathname === "/v1/status-batch") {
      const urls = Array.isArray(body.urls) ? body.urls.map(String) : [];
      if (urls.length === 0) {
        sendJson(res, 400, { success: false, error: "Missing `urls` array" });
        return;
      }
      const start = performance.now();
      const results = await checkUrlsStatusBatch(
        urls,
        Number(body.timeout || 8000)
      );
      const latencyMs = Math.round(performance.now() - start);
      const meter = await finalizeMeteredRequest({
        auth,
        costInput: { endpoint: "/v1/status-batch" },
        targetUrlOrQuery: urls[0] || "batch",
        latencyMs,
      });
      sendJson(
        res,
        200,
        {
          success: true,
          results,
          latencyMs,
          credits: {
            charged: meter.creditsCharged,
            used: meter.creditsUsed,
            remaining: meter.creditsRemaining,
            limit: meter.creditsLimit,
          },
        },
        creditHeaders(meter)
      );
      return;
    }

    // ========================================================================
    // 7. POST /v1/extract (3 credits: 1 page + 2 structured data extraction)
    //     Cache hits bill 1 credit (same as scrape cache hits). Empty/error: 0.
    // ========================================================================
    if (pathname === "/v1/extract" || pathname === "/v2/extract") {
      const urls = Array.isArray(body.urls)
        ? body.urls.map(String)
        : body.url
          ? [String(body.url)]
          : [];
      const targetUrl = urls[0];
      if (!targetUrl) {
        sendJson(res, 400, {
          success: false,
          error: "Missing `url` or `urls`",
        });
        return;
      }

      const precheck = await checkCreditsAvailable(auth, {
        endpoint: "/v1/extract",
        hasStructuredData: true,
      });
      if (!precheck.allowed) {
        sendJson(res, 402, {
          success: false,
          error: precheck.error,
          credits: precheck,
        });
        return;
      }

      const start = performance.now();
      const raw = (await hostedExtractWebsiteData(targetUrl, {
        prompt: body.prompt ? String(body.prompt) : undefined,
        schema: (body.schema as Record<string, unknown>) || undefined,
        bypassCache: isCacheDisabled(req, body),
        aiDistinctId: auth.user?.id,
      })) as HostedExtractResult;
      const ok = extractSucceeded(raw);
      const data = publicExtractData(raw);
      const jobId = crypto.randomUUID();
      extractJobs.set(jobId, {
        id: jobId,
        status: ok ? "completed" : "failed",
        data,
        url: targetUrl,
        createdAt: Date.now(),
      });
      const latencyMs = Math.round(performance.now() - start);
      const cacheHit = Boolean(raw.cached);
      const cacheLayer = cacheHit ? raw.cacheLayer || "postgres" : "miss";

      let meter;
      if (!ok) {
        // Empty or failed extraction: do not charge.
        meter = extractZeroMeter(auth);
      } else {
        meter = await finalizeMeteredRequest({
          auth,
          costInput: extractCostInput(cacheHit),
          targetUrlOrQuery: targetUrl,
          cacheHit,
          cacheLayer,
          latencyMs,
          metadata: {
            extractModel: raw.extractModel,
          },
        });
      }

      sendJson(
        res,
        200,
        {
          success: ok,
          id: jobId,
          status: ok ? "completed" : "failed",
          data,
          ...(raw.extractError ? { error: raw.extractError } : {}),
          cached: cacheHit,
          cacheLayer,
          credits: {
            charged: meter.creditsCharged,
            baseCredits: meter.baseCredits,
            structuredDataCredits: meter.structuredDataCredits,
            used: meter.creditsUsed,
            remaining: meter.creditsRemaining,
            limit: meter.creditsLimit,
          },
          latencyMs,
        },
        creditHeaders({ ...meter, cacheLayer })
      );
      return;
    }

    const extractUserLocationFromRequest = (
      reqMsg: IncomingMessage,
      reqBody: Record<string, unknown>
    ): UserLocationContext => {
      const getHeader = (name: string): string | undefined => {
        const val = reqMsg.headers[name.toLowerCase()];
        if (typeof val === "string" && val.trim()) {
          try {
            return decodeURIComponent(val.trim());
          } catch {
            return val.trim();
          }
        }
        return undefined;
      };

      const loc: UserLocationContext = {};

      // 1. Vercel / Cloudflare Edge Geo IP headers (baseline fallback)
      const edgeCountry =
        getHeader("x-vercel-ip-country") || getHeader("cf-ipcountry");
      const edgeRegion =
        getHeader("x-vercel-ip-country-region") || getHeader("cf-region");
      const edgeCity = getHeader("x-vercel-ip-city") || getHeader("cf-ipcity");
      const edgeTimezone =
        getHeader("x-vercel-ip-timezone") || getHeader("cf-timezone");

      const bodyHasPlace =
        (typeof reqBody.location === "string" &&
          reqBody.location.trim().length > 0) ||
        (typeof reqBody.location === "object" && reqBody.location !== null) ||
        ["country", "region", "city"].some(
          (k) =>
            typeof reqBody[k] === "string" &&
            String(reqBody[k]).trim().length > 0
        );
      const headerHasPlace = [
        "x-user-location",
        "x-user-country",
        "x-user-region",
        "x-user-city",
      ].some((h) => Boolean(getHeader(h)));
      const hasExplicitPlace = bodyHasPlace || headerHasPlace;

      if (!hasExplicitPlace) {
        if (edgeCountry && edgeCountry !== "XX") {
          loc.country = edgeCountry.toUpperCase();
        }
        if (edgeRegion) {
          loc.region = edgeRegion;
        }
        if (edgeCity) {
          loc.city = edgeCity;
        }
        if (edgeTimezone) {
          loc.timezone = edgeTimezone;
        }
      }

      // 2. Explicit custom headers (`X-User-Location`, `X-User-Country`, `X-User-City`, `X-User-Region`)
      const customLocation = getHeader("x-user-location");
      if (customLocation) {
        const parts = customLocation
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length === 1) {
          if (parts[0].length === 2) {
            loc.country = parts[0].toUpperCase();
          } else {
            loc.city = parts[0];
          }
        } else if (parts.length >= 2) {
          loc.city = parts[0];
          loc.country = parts[parts.length - 1].toUpperCase();
          if (parts.length >= 3) {
            loc.region = parts[1];
          }
        }
      }
      const customCountry = getHeader("x-user-country");
      const customRegion = getHeader("x-user-region");
      const customCity = getHeader("x-user-city");
      const customTimezone = getHeader("x-user-timezone");
      if (customCountry) {
        loc.country = customCountry.toUpperCase();
      }
      if (customRegion) {
        loc.region = customRegion;
      }
      if (customCity) {
        loc.city = customCity;
      }
      if (customTimezone) {
        loc.timezone = customTimezone;
      }

      // 3. Explicit request body fields (`location`, `country`, `region`, `city`, `timezone`)
      if (typeof reqBody.location === "string" && reqBody.location.trim()) {
        const parts = reqBody.location
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length === 1) {
          if (parts[0].length === 2) {
            loc.country = parts[0].toUpperCase();
          } else {
            loc.city = parts[0];
          }
        } else if (parts.length >= 2) {
          loc.city = parts[0];
          loc.country = parts[parts.length - 1].toUpperCase();
          if (parts.length >= 3) {
            loc.region = parts[1];
          }
        }
      } else if (reqBody.location && typeof reqBody.location === "object") {
        const locObj = reqBody.location as Record<string, unknown>;
        if (locObj.country) {
          loc.country = String(locObj.country).toUpperCase();
        }
        if (locObj.region) {
          loc.region = String(locObj.region);
        }
        if (locObj.city) {
          loc.city = String(locObj.city);
        }
        if (locObj.timezone) {
          loc.timezone = String(locObj.timezone);
        }
      }

      if (reqBody.country) {
        loc.country = String(reqBody.country).toUpperCase();
      }
      if (reqBody.region) {
        loc.region = String(reqBody.region);
      }
      if (reqBody.city) {
        loc.city = String(reqBody.city);
      }
      if (reqBody.timezone) {
        loc.timezone = String(reqBody.timezone);
      }

      return loc;
    };

    // ========================================================================
    // 8. POST /v1/search & /v2/search (1 credit | +2 structured vertical data)
    // ========================================================================
    if (pathname === "/v1/search" || pathname === "/v2/search") {
      const query = String(body.query || "");
      if (!query) {
        sendJson(res, 400, {
          success: false,
          error: "Missing `query` parameter",
        });
        return;
      }

      const categoryParam =
        typeof body.category === "string" ? body.category : undefined;
      const costInput = {
        endpoint: "/v1/search" as const,
        category: categoryParam,
        scrapeContent: Boolean(body.scrapeOptions),
      };
      let preMs = 0;
      const tPre = performance.now();
      const precheckPromise = checkCreditsAvailable(auth, costInput).then((r) => {
        preMs = Math.round(performance.now() - tPre);
        return r;
      });

      const bypassCache = isCacheDisabled(req, body);
      let provider: SearchProviderChoice = "auto";
      if (body.provider !== undefined && body.provider !== null && body.provider !== "") {
        const requested = String(body.provider).toLowerCase();
        if (!(SEARCH_PROVIDER_CHOICES as readonly string[]).includes(requested)) {
          sendJson(res, 400, {
            success: false,
            error: `Unknown provider "${requested}". Use one of: ${SEARCH_PROVIDER_CHOICES.join(", ")}.`,
          });
          return;
        }
        provider = requested as SearchProviderChoice;
        const envKey = SEARCH_PROVIDER_ENV_KEYS[provider];
        if (envKey && !process.env[envKey]) {
          sendJson(res, 400, {
            success: false,
            error: `Provider "${provider}" is not available on this deployment.`,
          });
          return;
        }
      }
      const userLocation = extractUserLocationFromRequest(req, body);
      const rawCategories = Array.isArray(body.categories)
        ? body.categories.map(String)
        : undefined;
      const rawSub = body.subcategory;
      const subcategory = Array.isArray(rawSub)
        ? rawSub.map(String)
        : typeof rawSub === "string" && rawSub
          ? rawSub
          : undefined;
      const filters =
        body.filters && typeof body.filters === "object"
          ? (body.filters as SearchAgentFilters)
          : undefined;

      const [precheck, result] = await Promise.all([precheckPromise, searchWeb({
        query,
        limit: body.limit ? Number(body.limit) : 5,
        tbs: body.tbs ? String(body.tbs) : undefined,
        lang: body.lang ? String(body.lang) : undefined,
        country: userLocation.country,
        region: userLocation.region,
        city: userLocation.city,
        timezone: userLocation.timezone,
        location: userLocation,
        category: categoryParam,
        subcategory,
        filters,
        categories: rawCategories,
        includeDomains: Array.isArray(body.includeDomains)
          ? body.includeDomains.map(String)
          : undefined,
        excludeDomains: Array.isArray(body.excludeDomains)
          ? body.excludeDomains.map(String)
          : undefined,
        bypassCache,
        provider,
        rankOptions: {
          useDecisionModel:
            typeof (body.rankOptions as Record<string, unknown> | undefined)
              ?.useDecisionModel === "boolean"
              ? Boolean(
                  (body.rankOptions as Record<string, unknown>).useDecisionModel
                )
              : typeof body.useDecisionModel === "boolean"
                ? body.useDecisionModel
                : true,
          decisionModel: ((
            body.rankOptions as Record<string, unknown> | undefined
          )?.decisionModel ||
            body.decisionModel ||
            "auto") as DecisionModelId,
          decisionTimeoutMs: Number(
            (body.rankOptions as Record<string, unknown> | undefined)
              ?.decisionTimeoutMs ||
              body.decisionTimeoutMs ||
              1200
          ),
        },
        scrapeOptions: body.scrapeOptions as {
          formats?: Array<"markdown" | "links" | "html">;
          retainImages?: "all" | "none";
          scrapeTimeoutMs?: number;
        },
      })]);
      if (!precheck.allowed) {
        sendJson(res, 402, {
          success: false,
          error: precheck.error,
          credits: precheck,
        });
        return;
      }

      const hasStructuredVerticalOutput = Boolean(
        (result.offers && result.offers.length > 0) ||
          (result.listings && result.listings.length > 0) ||
          (result.flights && result.flights.length > 0) ||
          (result.hotels && result.hotels.length > 0) ||
          (result.businesses && result.businesses.length > 0)
      );

      const tMeter = performance.now();
      const meter = await finalizeMeteredRequest({
        auth,
        costInput: {
          endpoint: "/v1/search",
          category: categoryParam,
          hasStructuredData: hasStructuredVerticalOutput,
          scrapeContent: Boolean(body.scrapeOptions),
          usedFallback:
            !result.cached &&
            (result.fallback === "jina" ||
              (PAID_SEARCH_PROVIDERS.has(provider) && result.data.length > 0)),
        },
        targetUrlOrQuery: query,
        cacheHit: Boolean(result.cached),
        cacheLayer: result.cached ? "memory" : "miss",
        latencyMs: result.latencyMs,
      });
      const meterMs = Math.round(performance.now() - tMeter);

      sendJson(
        res,
        200,
        {
          ...result,
          credits: {
            charged: meter.creditsCharged,
            baseCredits: meter.baseCredits,
            structuredDataCredits: meter.structuredDataCredits,
            used: meter.creditsUsed,
            remaining: meter.creditsRemaining,
            limit: meter.creditsLimit,
          },
        },
        {
          ...creditHeaders(meter),
          "Server-Timing": `precheck;dur=${preMs}, search;dur=${result.latencyMs}, meter;dur=${meterMs}`,
        }
      );
      return;
    }

    // ========================================================================
    // 9. POST /v1/rerank & /v2/rerank
    // ========================================================================
    if (pathname === "/v1/rerank" || pathname === "/v2/rerank") {
      const query = String(body.query || "");
      const rawDocs = Array.isArray(body.documents) ? body.documents : [];
      if (!query || rawDocs.length === 0) {
        sendJson(res, 400, {
          success: false,
          error: "Missing `query` or `documents` array",
        });
        return;
      }

      const candidates: RawCandidateDocument[] = rawDocs.map((d, idx) => {
        if (typeof d === "string") {
          return {
            title: d.slice(0, 120),
            url: `https://document.local/${idx + 1}`,
            description: d,
            markdown: d,
            engineRank: idx + 1,
          };
        }
        const obj = d as Record<string, unknown>;
        return {
          title: String(obj.title || ""),
          url: String(obj.url || `https://document.local/${idx + 1}`),
          description: String(
            obj.description || obj.snippet || obj.text || ""
          ),
          markdown: obj.markdown ? String(obj.markdown) : undefined,
          publishedDate: obj.publishedDate
            ? String(obj.publishedDate)
            : undefined,
          engineRank: typeof obj.rank === "number" ? obj.rank : idx + 1,
        };
      });

      const modelParam = String(
        body.decisionModel || body.model || "auto"
      ) as DecisionModelId;
      const topK = body.topK
        ? Number(body.topK)
        : body.limit
          ? Number(body.limit)
          : candidates.length;

      const rerankStart = performance.now();
      const ranked = await rankDocuments(query, candidates, {
        topK,
        useDecisionModel:
          typeof body.useDecisionModel === "boolean"
            ? body.useDecisionModel
            : true,
        decisionModel: modelParam,
        decisionTimeoutMs: Number(body.decisionTimeoutMs || 1500),
      });
      const rerankLatencyMs = Math.round(performance.now() - rerankStart);

      const meter = await finalizeMeteredRequest({
        auth,
        costInput: { endpoint: "/v1/rerank" },
        targetUrlOrQuery: query,
        latencyMs: rerankLatencyMs,
      });

      sendJson(
        res,
        200,
        {
          success: true,
          ...ranked,
          credits: {
            charged: meter.creditsCharged,
            used: meter.creditsUsed,
            remaining: meter.creditsRemaining,
            limit: meter.creditsLimit,
          },
        },
        creditHeaders(meter)
      );
      return;
    }

    sendJson(res, 404, {
      success: false,
      error: `Unknown endpoint: ${pathname}`,
    });
  } catch (err) {
    sendJson(res, 500, {
      success: false,
      error: err instanceof Error ? err.message : "Internal server error",
    });
  }
}
