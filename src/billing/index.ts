import crypto from "node:crypto";
import type { RequestAuthContext } from "../auth/index.js";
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
  STRUCTURED_DATA_ADDITIONAL_CREDITS: 2,
  INTERACT_ADDITIONAL_CREDITS: 2,
  PARSE_STRUCTURED_ADDITIONAL_CREDITS: 2,
  MONITOR_CHECK_CREDIT: 1,
} as const;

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
      const baseCredits = pages * CREDIT_PRICING.PAGE_CRAWL_CREDIT;
      const structuredDataCredits = input.hasStructuredData
        ? CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS
        : 0;
      return {
        baseCredits,
        structuredDataCredits,
        totalCredits: baseCredits + structuredDataCredits,
        reason: "crawl",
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
      return {
        baseCredits,
        structuredDataCredits,
        totalCredits: baseCredits + structuredDataCredits,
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
      return {
        baseCredits: CREDIT_PRICING.PAGE_CRAWL_CREDIT,
        structuredDataCredits: CREDIT_PRICING.INTERACT_ADDITIONAL_CREDITS,
        totalCredits:
          CREDIT_PRICING.PAGE_CRAWL_CREDIT +
          CREDIT_PRICING.INTERACT_ADDITIONAL_CREDITS,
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
      return {
        baseCredits: CREDIT_PRICING.MONITOR_CHECK_CREDIT,
        structuredDataCredits: 0,
        totalCredits: CREDIT_PRICING.MONITOR_CHECK_CREDIT,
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
  error?: string;
}

/**
 * Checks whether an authenticated user has enough monthly credits before running an operation.
 */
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
  const remaining = Math.max(
    0,
    freshUser.creditsLimit - freshUser.creditsUsed
  );

  if (freshUser.creditsUsed + breakdown.totalCredits > freshUser.creditsLimit) {
    return {
      allowed: false,
      creditsCharged: breakdown.totalCredits,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
      creditsUsed: freshUser.creditsUsed,
      creditsLimit: freshUser.creditsLimit,
      creditsRemaining: remaining,
      error: `Monthly credit limit reached (${freshUser.creditsUsed}/${freshUser.creditsLimit} credits used). Upgrade your plan in Account > Settings to continue.`,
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
  };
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
    };
  }

  await db.insertActivityLog({
    userId: params.auth.user.id,
    apiKeyId: params.auth.apiKey?.id ?? null,
    endpoint: params.costInput.endpoint,
    method: params.method || "POST",
    targetUrlOrQuery: params.targetUrlOrQuery,
    category: params.costInput.category || null,
    statusCode,
    creditsCharged: deduction.allowed ? breakdown.totalCredits : 0,
    cacheHit,
    cacheLayer,
    latencyMs,
    metadata: {
      ...params.metadata,
      baseCredits: breakdown.baseCredits,
      structuredDataCredits: breakdown.structuredDataCredits,
    },
  });

  return {
    allowed: deduction.allowed,
    creditsCharged: deduction.allowed ? breakdown.totalCredits : 0,
    baseCredits: breakdown.baseCredits,
    structuredDataCredits: breakdown.structuredDataCredits,
    creditsUsed: deduction.creditsUsed,
    creditsLimit: deduction.creditsLimit,
    creditsRemaining: deduction.creditsRemaining,
  };
}

export async function getUserUsageSummary(userId: string): Promise<{
  creditsLimit: number;
  creditsUsed: number;
  creditsRemaining: number;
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
  const creditsLimit = user?.creditsLimit ?? DEFAULT_MONTHLY_CREDITS;
  const creditsUsed = user?.creditsUsed ?? 0;
  const creditsRemaining = Math.max(0, creditsLimit - creditsUsed);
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
    creditsRemaining,
    usagePercent:
      creditsLimit > 0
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
