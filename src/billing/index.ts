import { waitUntil } from "@vercel/functions";
import crypto from "node:crypto";
import type { RequestAuthContext } from "../auth/index.js";
import { trackApiKeyFirstUsed, trackApiRequest } from "../posthog-analytics.js";
import {
  getRequestAnalyticsContext,
  resolveUsageSource,
  targetHostname,
} from "../request-analytics-context.js";
import {
  effectiveOverageCap,
  overageEnabled,
  remainingCredits,
  splitDeduction,
  type PlanState,
} from "./plans.js";
import { reportOverage } from "./stripe.js";
import { notifyLimitBlocked, notifyOverageCharge } from "./emails.js";
import {
  DEFAULT_MONTHLY_CREDITS,
  db,
  type DbActivityLog,
  type DbCreditLedgerEntry,
} from "../db/index.js";

export const CREDIT_PRICING = {
  MONTHLY_FREE_CREDITS: DEFAULT_MONTHLY_CREDITS,
  PAGE_CRAWL_CREDIT: 1,
  SEARCH_BASE_CREDIT: 1,
  /** Surcharge when the paid Jina fallback engine served the search. */
  SEARCH_FALLBACK_ADDITIONAL_CREDITS: 1,
  STRUCTURED_DATA_ADDITIONAL_CREDITS: 2,
  INTERACT_ADDITIONAL_CREDITS: 2,
  /** Each started sandbox minute after the first (the first is in the 3-credit base). */
  INTERACT_EXTRA_MINUTE_CREDIT: 2,
  /** Default and maximum browser session length for /v1/interact. */
  INTERACT_DEFAULT_SESSION_SECONDS: 120,
  INTERACT_MAX_SESSION_SECONDS: 600,
  PARSE_STRUCTURED_ADDITIONAL_CREDITS: 2,
  MONITOR_CHECK_CREDIT: 1,
  /** Text PDFs and Office files: pages (or sheets/slides) covered by one credit. */
  PARSE_NATIVE_PAGES_PER_CREDIT: 10,
  /** Each page that needed OCR. */
  PARSE_OCR_PAGE_CREDIT: 1,
  /** Image description + text. */
  PARSE_IMAGE_CREDIT: 2,
  /** Audio/video transcription via Groq Whisper turbo, per started minute. */
  PARSE_TRANSCRIPT_MINUTE_CREDIT: 1,
  /** Transcription via the AI Gateway (spacexai/grok-stt, ~$0.0017/min), per started minute. */
  PARSE_TRANSCRIPT_GATEWAY_MINUTE_CREDIT: 2,
  /** Video on-screen description, per started minute of video. */
  PARSE_VIDEO_DESCRIBE_CREDIT: 2,
  /**
   * Each page read through a remote stealth browser (Browser Use: $5/GB residential
   * proxy, ~1 MB/page with images/fonts blocked => ~$0.005). 8 credits total at the
   * cheapest credit price ($0.00143) is $0.0114, so >= 50% margin.
   */
  REMOTE_STEALTH_PAGE_ADDITIONAL_CREDITS: 7,
} as const;

/** Lowest price we sell a credit for (pro_500: $500 / 350k), the basis for every margin check. */
export const MIN_CREDIT_USD = 500 / 350_000;

/**
 * Surcharge for pages read through a remote stealth browser: the flat per-page
 * rate, raised when the provider's reported cost would leave under 50% margin.
 * `totalOtherCredits` is what the request already charges, which counts toward the floor.
 */
export function remoteStealthSurcharge(input: { pages: number; providerCostUsd?: number; totalOtherCredits?: number }): number {
  if (input.pages <= 0 && !input.providerCostUsd) return 0;
  const flat = Math.max(0, input.pages) * CREDIT_PRICING.REMOTE_STEALTH_PAGE_ADDITIONAL_CREDITS;
  const cost = Math.max(0, input.providerCostUsd ?? 0);
  // Revenue must be at least 2x cost: (other + surcharge) * MIN_CREDIT_USD >= 2 * cost.
  const floor = Math.ceil((2 * cost) / MIN_CREDIT_USD - 1e-9) - Math.max(0, input.totalOtherCredits ?? 0);
  return Math.max(flat, floor, 0);
}

/** Credits for an interact session that kept a sandbox for `sessionMs`. */
export function interactCredits(sessionMs?: number): number {
  const P = CREDIT_PRICING;
  const minutes = Math.max(1, Math.ceil((sessionMs ?? 0) / 60_000));
  return P.PAGE_CRAWL_CREDIT + P.INTERACT_ADDITIONAL_CREDITS + (minutes - 1) * P.INTERACT_EXTRA_MINUTE_CREDIT;
}

function startedMinutes(seconds?: number): number {
  return Math.max(1, Math.ceil((seconds ?? 0) / 60));
}

/** What a binary parse actually used; drives usage-based pricing. */
export interface ParseUsage {
  kind: string;
  method: "native" | "ocr" | "vision" | "transcript";
  /** Pages (PDF), sheets (XLSX) or slides (PPTX) parsed natively. */
  pagesNative?: number;
  pagesOcr?: number;
  durationSeconds?: number;
  /** True when a model actually produced the transcript (captions are free to read). */
  transcribed?: boolean;
  /** Which model produced the transcript; the gateway fallback is priced higher. */
  transcriptProvider?: string;
  videoDescribed?: boolean;
  /** Image described by a model. */
  imageDescribed?: boolean;
}

export function calculateParseCredits(u: ParseUsage): { credits: number; reason: string } {
  const P = CREDIT_PRICING;
  let credits = 0;
  if (u.pagesNative) credits += Math.ceil(u.pagesNative / P.PARSE_NATIVE_PAGES_PER_CREDIT);
  if (u.pagesOcr) credits += u.pagesOcr * P.PARSE_OCR_PAGE_CREDIT;
  if (u.imageDescribed) credits += P.PARSE_IMAGE_CREDIT;
  if (u.transcribed && u.durationSeconds) {
    const perMinute = u.transcriptProvider?.startsWith("gateway")
      ? P.PARSE_TRANSCRIPT_GATEWAY_MINUTE_CREDIT
      : P.PARSE_TRANSCRIPT_MINUTE_CREDIT;
    credits += Math.ceil(u.durationSeconds / 60) * perMinute;
  }
  if (u.videoDescribed) credits += startedMinutes(u.durationSeconds) * P.PARSE_VIDEO_DESCRIBE_CREDIT;
  return { credits: Math.max(1, credits), reason: `parse_${u.kind}` };
}

/** Upper-bound estimate before parsing, from what is known up front. */
export function estimateParseCredits(input: {
  kind: string;
  bytes: number;
  ocr?: "auto" | "force" | "off";
  hasCaptions?: boolean;
  describeVideo?: boolean;
  /** False when only the pricier gateway transcriber is configured. Defaults to process env. */
  groqAvailable?: boolean;
}): number {
  input = { ...input, groqAvailable: input.groqAvailable ?? Boolean(process.env.GROQ_API_KEY) };
  const P = CREDIT_PRICING;
  switch (input.kind) {
    case "image":
      return P.PARSE_IMAGE_CREDIT;
    case "audio":
    case "video": {
      // ~128 kbps audio is ~1 MB/min; video is far denser, so this over-estimates audio only.
      const minutes = Math.max(1, Math.ceil(input.bytes / (input.kind === "audio" ? 960_000 : 8_000_000)));
      const describe = input.kind === "video" && input.describeVideo ? minutes * P.PARSE_VIDEO_DESCRIBE_CREDIT : 0;
      if (input.hasCaptions) return 1 + describe;
      const perMinute = input.groqAvailable === false
        ? P.PARSE_TRANSCRIPT_GATEWAY_MINUTE_CREDIT
        : P.PARSE_TRANSCRIPT_MINUTE_CREDIT;
      return minutes * perMinute + describe;
    }
    default:
      return 1;
  }
}

const STRUCTURED_SEARCH_CATEGORIES = new Set([
  "shopping",
  "real-estate",
  "realestate",
  "property",
  "housing",
  "flights",
  "flight",
  "airfare",
  "hotels",
  "hotel",
  "stays",
  "accommodation",
  "business",
  "businesses",
  "local",
  "places",
  "directory",
  "security",
  "cve",
  "cves",
  "vulnerability",
  "vulnerabilities",
]);

export interface CreditCostInput {
  endpoint:
    | "/v1/scrape"
    | "/v1/map"
    | "/v1/crawl"
    | "/v1/search"
    | "/v1/extract"
    | "/v1/interact"
    | "/v1/parse"
    | "/v1/monitors"
    | "/v1/rerank"
    | "/v1/status-batch";
  pagesCount?: number;
  category?: string;
  hasStructuredData?: boolean;
  scrapeContent?: boolean;
  /** A paid fallback engine served this search. */
  usedFallback?: boolean;
  /** Binary file parse (scrape of a PDF link, /v1/parse upload): usage-based base cost. */
  parse?: ParseUsage;
  /** Pre-parse estimate used for the credit precheck when usage is not known yet. */
  parseEstimate?: number;
  /** /v1/interact: how long the browser sandbox ran (or may run, for the precheck). */
  sessionMs?: number;
  /** /v1/crawl: billed pages that were read through a remote stealth browser. */
  remoteStealthPages?: number;
  /** /v1/crawl: what the remote stealth provider charged for this run, in USD. */
  remoteStealthCostUsd?: number;
}

export interface CreditCostBreakdown {
  baseCredits: number;
  structuredDataCredits: number;
  totalCredits: number;
  reason: string;
}

/**
 * Calculates credit cost for a request:
 * - Page crawl / scrape: 1 credit per page
 * - Structured data extraction (JSON schema, shopping/real-estate/flights/hotels/business verticals): +2 additional credits
 * - Interactive sandbox / structured file parsing: +2 additional credits
 */
export function calculateRequestCredits(
  input: CreditCostInput
): CreditCostBreakdown {
  const pages = Math.max(1, Math.round(input.pagesCount ?? 1));
  const cat = (input.category || "").trim().toLowerCase();
  const isStructuredCategory = STRUCTURED_SEARCH_CATEGORIES.has(cat);

  if ((input.parse || input.parseEstimate) && (input.endpoint === "/v1/scrape" || input.endpoint === "/v1/parse")) {
    const { credits, reason } = input.parse
      ? calculateParseCredits(input.parse)
      : { credits: Math.max(1, input.parseEstimate ?? 1), reason: "parse_estimate" };
    const structuredDataCredits =
      input.endpoint === "/v1/scrape" && input.hasStructuredData
        ? CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS
        : 0;
    return {
      baseCredits: credits,
      structuredDataCredits,
      totalCredits: credits + structuredDataCredits,
      reason,
    };
  }

  switch (input.endpoint) {
    case "/v1/scrape": {
      const baseCredits = pages * CREDIT_PRICING.PAGE_CRAWL_CREDIT;
      const structuredDataCredits = input.hasStructuredData
        ? CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS
        : 0;
      return {
        baseCredits,
        structuredDataCredits,
        totalCredits: baseCredits + structuredDataCredits,
        reason: input.hasStructuredData ? "scrape_structured" : "scrape",
      };
    }

    case "/v1/crawl": {
      const pageCredits = pages * CREDIT_PRICING.PAGE_CRAWL_CREDIT;
      const structuredDataCredits = input.hasStructuredData
        ? CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS
        : 0;
      const stealthCredits =
        input.remoteStealthPages || input.remoteStealthCostUsd
          ? remoteStealthSurcharge({
              pages: Math.min(pages, Math.max(0, Math.round(input.remoteStealthPages ?? 0))),
              providerCostUsd: input.remoteStealthCostUsd,
              totalOtherCredits: pageCredits + structuredDataCredits,
            })
          : 0;
      const baseCredits = pageCredits + stealthCredits;
      return {
        baseCredits,
        structuredDataCredits,
        totalCredits: baseCredits + structuredDataCredits,
        reason: stealthCredits > 0 ? "crawl_stealth" : "crawl",
      };
    }

    case "/v1/map": {
      return {
        baseCredits: CREDIT_PRICING.PAGE_CRAWL_CREDIT,
        structuredDataCredits: 0,
        totalCredits: CREDIT_PRICING.PAGE_CRAWL_CREDIT,
        reason: "map",
      };
    }

    case "/v1/search": {
      const baseCredits = CREDIT_PRICING.SEARCH_BASE_CREDIT;
      const hasStructured =
        Boolean(input.hasStructuredData) ||
        isStructuredCategory ||
        Boolean(input.scrapeContent);
      const structuredDataCredits = hasStructured
        ? CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS
        : 0;
      const fallbackCredits = input.usedFallback
        ? CREDIT_PRICING.SEARCH_FALLBACK_ADDITIONAL_CREDITS
        : 0;
      return {
        baseCredits: baseCredits + fallbackCredits,
        structuredDataCredits,
        totalCredits: baseCredits + fallbackCredits + structuredDataCredits,
        reason: hasStructured ? "search_structured" : "search",
      };
    }

    case "/v1/extract": {
      const baseCredits = pages * CREDIT_PRICING.PAGE_CRAWL_CREDIT;
      const structuredDataCredits =
        CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS;
      return {
        baseCredits,
        structuredDataCredits,
        totalCredits: baseCredits + structuredDataCredits,
        reason: "structured_extract",
      };
    }

    case "/v1/interact": {
      const totalCredits = interactCredits(input.sessionMs);
      return {
        baseCredits: CREDIT_PRICING.PAGE_CRAWL_CREDIT,
        structuredDataCredits: totalCredits - CREDIT_PRICING.PAGE_CRAWL_CREDIT,
        totalCredits,
        reason: "interact",
      };
    }

    case "/v1/parse": {
      const structuredDataCredits =
        input.hasStructuredData !== false
          ? CREDIT_PRICING.PARSE_STRUCTURED_ADDITIONAL_CREDITS
          : 0;
      return {
        baseCredits: CREDIT_PRICING.PAGE_CRAWL_CREDIT,
        structuredDataCredits,
        totalCredits: CREDIT_PRICING.PAGE_CRAWL_CREDIT + structuredDataCredits,
        reason: "parse",
      };
    }

    case "/v1/monitors": {
      const baseCredits = pages * CREDIT_PRICING.MONITOR_CHECK_CREDIT;
      return {
        baseCredits,
        structuredDataCredits: 0,
        totalCredits: baseCredits,
        reason: "monitor",
      };
    }

    default: {
      return {
        baseCredits: 1,
        structuredDataCredits: 0,
        totalCredits: 1,
        reason: "api_request",
      };
    }
  }
}

export interface MeteredRequestResult {
  allowed: boolean;
  creditsCharged: number;
  baseCredits: number;
  structuredDataCredits: number;
  creditsUsed: number;
  creditsLimit: number;
  creditsRemaining: number;
  unlimited?: boolean;
  error?: string;
}

/**
 * Checks whether an authenticated user has enough monthly credits before running an operation.
 */
function runInBackground(p: Promise<unknown>): void {
  const safe = p.catch(() => {});
  try {
    waitUntil(safe);
  } catch {
    void safe;
  }
}

export async function checkCreditsAvailable(
  auth: RequestAuthContext,
  costInput: CreditCostInput
): Promise<MeteredRequestResult> {
  const breakdown = calculateRequestCredits(costInput);
  if (!auth.user) {
    return {
      allowed: true,
      creditsCharged: breakdown.totalCredits,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
      creditsUsed: 0,
      creditsLimit: DEFAULT_MONTHLY_CREDITS,
      creditsRemaining: DEFAULT_MONTHLY_CREDITS,
    };
  }

  const freshUser = (await db.getUserById(auth.user.id)) || auth.user;
  const unlimited = freshUser.plan === "enterprise";
  const remaining = remainingCredits(freshUser);
  const split = splitDeduction(freshUser, breakdown.totalCredits);

  if (!split.allowed) {
    // Pro user blocked at the cap (or with extra usage off): tell them once per period.
    if (freshUser.plan === "pro") runInBackground(notifyLimitBlocked(freshUser));
    return {
      allowed: false,
      creditsCharged: breakdown.totalCredits,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
      creditsUsed: freshUser.creditsUsed,
      creditsLimit: freshUser.creditsLimit,
      creditsRemaining: remaining,
      unlimited,
      error: limitMessage(freshUser),
    };
  }

  return {
    allowed: true,
    creditsCharged: breakdown.totalCredits,
    baseCredits: breakdown.baseCredits,
    structuredDataCredits: breakdown.structuredDataCredits,
    creditsUsed: freshUser.creditsUsed,
    creditsLimit: freshUser.creditsLimit,
    creditsRemaining: remaining,
    unlimited,
  };
}

function limitMessage(u: PlanState): string {
  const used = `${u.creditsUsed}/${u.creditsLimit} credits used`;
  if (u.plan !== "pro") {
    return `Monthly credit limit reached (${used}). Upgrade to Pro in Dashboard > Billing to keep going.`;
  }
  if (!overageEnabled(u)) {
    return `Monthly credit limit reached (${used}). Overage is paused until your subscription payment succeeds. Update it in Dashboard > Billing.`;
  }
  return `Overage spend cap reached (${u.overageUsed ?? 0}/${effectiveOverageCap(u)} extra credits). Raise the cap in Dashboard > Billing to continue.`;
}

/**
 * Atomically deducts credits and logs the request in `activity_logs` and `credit_ledger`.
 */
export async function finalizeMeteredRequest(params: {
  auth: RequestAuthContext;
  costInput: CreditCostInput;
  targetUrlOrQuery: string;
  method?: string;
  statusCode?: number;
  cacheHit?: boolean;
  cacheLayer?: "memory" | "disk" | "postgres" | "miss";
  latencyMs?: number;
  metadata?: Record<string, unknown>;
  /** Stable id (e.g. workflow runId) so a retried charge is not billed twice. */
  requestId?: string;
}): Promise<MeteredRequestResult> {
  const breakdown = calculateRequestCredits(params.costInput);
  const requestId = params.requestId || crypto.randomUUID();
  const statusCode = params.statusCode ?? 200;
  const cacheHit = Boolean(params.cacheHit);
  const cacheLayer = params.cacheLayer ?? (cacheHit ? "postgres" : "miss");
  const latencyMs = Math.max(0, Math.round(params.latencyMs ?? 0));

  if (!params.auth.user) {
    // Still log anonymous Playground activity for system telemetry
    void db
      .insertActivityLog({
        userId: null,
        apiKeyId: null,
        endpoint: params.costInput.endpoint,
        method: params.method || "POST",
        targetUrlOrQuery: params.targetUrlOrQuery,
        category: params.costInput.category || null,
        statusCode,
        creditsCharged: breakdown.totalCredits,
        cacheHit,
        cacheLayer,
        latencyMs,
        metadata: {
          ...params.metadata,
          baseCredits: breakdown.baseCredits,
          structuredDataCredits: breakdown.structuredDataCredits,
        },
      })
      .catch(() => {});

    return {
      allowed: true,
      creditsCharged: breakdown.totalCredits,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
      creditsUsed: 0,
      creditsLimit: DEFAULT_MONTHLY_CREDITS,
      creditsRemaining: DEFAULT_MONTHLY_CREDITS,
    };
  }

  const deduction = await db.deductUserCredits({
    userId: params.auth.user.id,
    apiKeyId: params.auth.apiKey?.id ?? null,
    cost: breakdown.totalCredits,
    reason: breakdown.reason,
    requestId,
    metadata: {
      endpoint: params.costInput.endpoint,
      target: params.targetUrlOrQuery,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
      cacheHit,
      cacheLayer,
    },
  });

  // Same requestId already charged and logged (e.g. a retried workflow step): report, don't re-log.
  if (deduction.replayed) {
    return {
      allowed: true,
      creditsCharged: breakdown.totalCredits,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
      creditsUsed: deduction.creditsUsed,
      creditsLimit: deduction.creditsLimit,
      creditsRemaining: deduction.creditsRemaining,
      unlimited: params.auth.user.plan === "enterprise",
    };
  }

  // Overage goes to the Stripe meter after the response; the requestId dedupes retries.
  if (deduction.allowed && deduction.overageCharged && deduction.stripeCustomerId) {
    runInBackground(reportOverage(deduction.stripeCustomerId, deduction.overageCharged, `wc-${requestId}`));
    // Overage started / 80% of cap / cap reached: each once per period.
    runInBackground(notifyOverageCharge(params.auth.user.id, deduction.overageCharged));
  }

  const method = params.method || "POST";
  const creditsCharged = deduction.allowed ? breakdown.totalCredits : 0;
  const analyticsCtx = getRequestAnalyticsContext();
  const usageSource = resolveUsageSource({
    source:
      params.auth.authVia === "mcp_oauth"
        ? "mcp"
        : analyticsCtx.source,
    path: analyticsCtx.path,
    userAgent: analyticsCtx.userAgent,
  });
  const userAgent = analyticsCtx.userAgent || null;
  const mcpClientName =
    analyticsCtx.mcpClientName || params.auth.mcpClientName || null;
  const apiKeyId = params.auth.apiKey?.id ?? null;
  // lastUsedAt on the auth key is the pre-update value (see findActiveApiKeyByHash).
  // Strict null check: workflow stubs may pass `{ id }` without lastUsedAt.
  const isFirstKeyUse = Boolean(
    apiKeyId && params.auth.apiKey && params.auth.apiKey.lastUsedAt === null
  );

  // The log row is telemetry: write it after the response instead of on the request path.
  runInBackground(db.insertActivityLog({
    userId: params.auth.user.id,
    apiKeyId,
    endpoint: params.costInput.endpoint,
    method,
    targetUrlOrQuery: params.targetUrlOrQuery,
    category: params.costInput.category || null,
    statusCode,
    creditsCharged,
    cacheHit,
    cacheLayer,
    latencyMs,
    metadata: {
      ...params.metadata,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
    },
  }));

  // Attributed usage events (same moment as activity_logs). Never await — failures are swallowed.
  const userId = params.auth.user.id;
  if (isFirstKeyUse && params.auth.apiKey) {
    // Mark locally so a second finalize in the same request cannot double-fire.
    params.auth.apiKey.lastUsedAt = new Date().toISOString();
  }
  runInBackground(
    Promise.resolve().then(() => {
      trackApiRequest(userId, {
        apiKeyId,
        endpoint: params.costInput.endpoint,
        method,
        status: statusCode,
        credits: creditsCharged,
        cached: cacheHit,
        latencyMs,
        source: usageSource,
        targetHost: targetHostname(params.targetUrlOrQuery),
        mcpClientName,
        userAgent,
      });
      if (isFirstKeyUse && apiKeyId) {
        trackApiKeyFirstUsed(userId, {
          apiKeyId,
          source: usageSource,
          endpoint: params.costInput.endpoint,
          userAgent,
          mcpClientName,
        });
      }
    })
  );

  return {
    allowed: deduction.allowed,
    creditsCharged,
    baseCredits: breakdown.baseCredits,
    structuredDataCredits: breakdown.structuredDataCredits,
    creditsUsed: deduction.creditsUsed,
    creditsLimit: deduction.creditsLimit,
    creditsRemaining: deduction.creditsRemaining,
    unlimited: params.auth.user.plan === "enterprise",
  };
}

export async function getUserUsageSummary(userId: string): Promise<{
  creditsLimit: number;
  creditsUsed: number;
  bonusCredits: number;
  creditsRemaining: number;
  unlimited: boolean;
  usagePercent: number;
  billingCycleAnchor: string;
  nextResetAt: string;
  totalRequests: number;
  cacheHitRate: number;
  postgresCacheHits: number;
  byEndpoint: Record<string, { requests: number; credits: number }>;
  ledger: DbCreditLedgerEntry[];
  recentActivity: DbActivityLog[];
}> {
  const user = await db.getUserById(userId);
  const unlimited = user?.plan === "enterprise";
  const creditsLimit = user?.creditsLimit ?? DEFAULT_MONTHLY_CREDITS;
  const creditsUsed = user?.creditsUsed ?? 0;
  const bonusCredits = user?.bonusCredits ?? 0;
  const creditsRemaining = user
    ? remainingCredits(user)
    : Math.max(0, creditsLimit - creditsUsed);
  const anchor = user?.billingCycleAnchor || new Date().toISOString();
  const nextResetAt = new Date(
    new Date(anchor).getTime() + 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const [recentActivity, ledger] = await Promise.all([
    db.listActivityLogs(userId, 100),
    db.listCreditLedger(userId, 50),
  ]);

  const byEndpoint: Record<string, { requests: number; credits: number }> = {};
  let cacheHits = 0;
  let postgresCacheHits = 0;

  for (const log of recentActivity) {
    const bucket = byEndpoint[log.endpoint] || { requests: 0, credits: 0 };
    bucket.requests += 1;
    bucket.credits += log.creditsCharged;
    byEndpoint[log.endpoint] = bucket;
    if (log.cacheHit) {
      cacheHits += 1;
    }
    if (log.cacheLayer === "postgres") {
      postgresCacheHits += 1;
    }
  }

  const totalRequests = recentActivity.length;
  const cacheHitRate =
    totalRequests > 0 ? Math.round((cacheHits / totalRequests) * 100) : 0;

  return {
    creditsLimit,
    creditsUsed,
    bonusCredits,
    creditsRemaining,
    unlimited,
    usagePercent:
      !unlimited && creditsLimit > 0
        ? Math.min(100, Math.round((creditsUsed / creditsLimit) * 100))
        : 0,
    billingCycleAnchor: anchor,
    nextResetAt,
    totalRequests,
    cacheHitRate,
    postgresCacheHits,
    byEndpoint,
    ledger,
    recentActivity: recentActivity.slice(0, 25),
  };
}
