import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import {
  BILLING_SCHEMA_SQL,
  COUPON_SCHEMA_SQL,
  INIT_SCHEMA_SQL,
  LEDGER_IDEMPOTENCY_SQL,
  MONITOR_SCHEMA_SQL,
  OAUTH_SCHEMA_SQL,
  type DbActivityLog,
  type DbApiKey,
  type DbCoupon,
  type DbCouponRedemption,
  type DbCrawledPage,
  type DbCrawledSite,
  type DbCreditLedgerEntry,
  type DbMonitorTargetSnapshot,
  type DbOauthClient,
  type DbOauthCode,
  type DbOauthGrant,
  type DbOtpCode,
  type DbUser,
  type DbUserSession,
  type DbWebMonitor,
} from "./schema.js";
import { remainingCredits, splitDeduction } from "../billing/plans.js";

const { Pool } = pg;

export * from "./schema.js";

export const DEFAULT_MONTHLY_CREDITS = 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const FALLBACK_STORE_PATH = "/tmp/webcrawl-db-fallback-v1.json";

let pgPool: pg.Pool | null = null;
let schemaInitialized = false;
let pgHealthy: boolean | null = null;
let billingSchemaReady = false;
let schemaInit: Promise<boolean> | null = null;

export function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_POSTGRES_URL ||
    (process.env.WEBCRAWL_LOCAL_DB === "true"
      ? "postgres://webcrawl:webcrawl@127.0.0.1:54322/webcrawl"
      : undefined)
  );
}

export function isSupabaseConnectionString(connStr: string): boolean {
  return (
    connStr.includes(".supabase.co") ||
    connStr.includes(".supabase.com") ||
    connStr.includes("sslmode=require")
  );
}

export async function getPgPool(): Promise<pg.Pool | null> {
  const connStr = getDatabaseUrl();
  if (!connStr) {
    return null;
  }
  if (pgHealthy === false) {
    return null;
  }
  if (!pgPool) {
    const useSsl =
      isSupabaseConnectionString(connStr) ||
      process.env.DATABASE_SSL === "true";
    pgPool = new Pool({
      connectionString: connStr,
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 3_500,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });
    pgPool.on("error", () => {
      // Prevent unhandled pool idle client errors
    });
  }
  if (!schemaInitialized || !billingSchemaReady) {
    if (!schemaInit) schemaInit = initSchemaOnce(pgPool);
    if (!(await schemaInit)) return null;
  }
  return pgPool;
}

/**
 * One catalog probe per process. Runs DDL only when tables or billing columns
 * are missing, and never retries a failed migration per request: the app role
 * usually can't ALTER, so a retry loop made every query pay a failed DDL.
 * Apply real migrations with `scripts/migrate.ts` as the table owner.
 */
async function initSchemaOnce(pool: pg.Pool): Promise<boolean> {
  let state: {
    has_users: boolean;
    has_billing: boolean;
    has_bonus_credits: boolean;
    has_coupons: boolean;
    has_redemptions: boolean;
  };
  try {
    const res = await pool.query(
      `SELECT to_regclass('public.users') IS NOT NULL AS has_users,
              EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'overage_cap')
              AND to_regclass('public.billing_emails') IS NOT NULL AS has_billing,
              EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'bonus_credits')
              AS has_bonus_credits,
              to_regclass('public.coupons') IS NOT NULL AS has_coupons,
              to_regclass('public.coupon_redemptions') IS NOT NULL AS has_redemptions`
    );
    state = res.rows[0];
  } catch (err) {
    console.error("[db] schema probe failed", { error: (err as Error).message });
    pgHealthy = false;
    schemaInit = null;
    return false;
  }
  if (!state.has_users) {
    try {
      await pool.query(INIT_SCHEMA_SQL);
    } catch (err) {
      console.error("[db] init schema failed", { error: (err as Error).message });
      pgHealthy = false;
      schemaInit = null;
      return false;
    }
  }
  schemaInitialized = true;
  pgHealthy = true;
  if (!state.has_billing || !state.has_users) {
    try {
      await pool.query(BILLING_SCHEMA_SQL);
    } catch (err) {
      console.error("[db] billing schema missing; run scripts/migrate.ts as the table owner", {
        error: (err as Error).message,
      });
    }
  }
  billingSchemaReady = true;

  applyCouponProbe({
    column: Boolean(state.has_bonus_credits),
    tables: Boolean(state.has_coupons) && Boolean(state.has_redemptions),
  });
  // Best-effort lazy migrate. App roles often cannot ALTER; never assume success.
  if (!bonusCreditsColumnReady || !couponTablesReady) {
    try {
      await pool.query(COUPON_SCHEMA_SQL);
    } catch (err) {
      console.error("[db] coupon schema missing; run scripts/migrate.ts as the table owner", {
        error: (err as Error).message,
      });
    }
    try {
      applyCouponProbe(await probeCouponFeatures(pool));
    } catch {
      // keep previous probe result
    }
  }
  return true;
}

// ============================================================================
// High-speed In-Memory + /tmp Fallback Store (used when DATABASE_URL is unset
// or during unit tests, with identical semantics to Postgres/Supabase)
// ============================================================================

interface FallbackState {
  users: Record<string, DbUser>;
  otpCodes: DbOtpCode[];
  sessions: Record<string, DbUserSession>;
  apiKeys: Record<string, DbApiKey>;
  creditLedger: DbCreditLedgerEntry[];
  activityLogs: DbActivityLog[];
  crawledPages: Record<string, DbCrawledPage>;
  crawledSites: Record<string, DbCrawledSite>;
  webMonitors: Record<string, DbWebMonitor>;
  oauthClients: Record<string, DbOauthClient>;
  oauthCodes: Record<string, DbOauthCode>;
  oauthGrants: Record<string, DbOauthGrant>;
  coupons: Record<string, DbCoupon>;
  couponRedemptions: DbCouponRedemption[];
}

const memState: FallbackState = loadFallbackState();
const memStripeEvents = new Set<string>();
const memBillingEmails = new Set<string>();

function loadFallbackState(): FallbackState {
  try {
    if (fs.existsSync(FALLBACK_STORE_PATH)) {
      const raw = fs.readFileSync(FALLBACK_STORE_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<FallbackState>;
      const users: Record<string, DbUser> = {};
      for (const [id, u] of Object.entries(parsed.users || {})) {
        users[id] = { ...EMPTY_BILLING, ...u };
      }
      return {
        users,
        otpCodes: parsed.otpCodes || [],
        sessions: parsed.sessions || {},
        apiKeys: parsed.apiKeys || {},
        creditLedger: parsed.creditLedger || [],
        activityLogs: parsed.activityLogs || [],
        crawledPages: parsed.crawledPages || {},
        crawledSites: parsed.crawledSites || {},
        webMonitors: parsed.webMonitors || {},
        oauthClients: parsed.oauthClients || {},
        oauthCodes: parsed.oauthCodes || {},
        oauthGrants: parsed.oauthGrants || {},
        coupons: parsed.coupons || {},
        couponRedemptions: parsed.couponRedemptions || [],
      };
    }
  } catch {
    // ignore
  }
  return {
    users: {},
    otpCodes: [],
    sessions: {},
    apiKeys: {},
    creditLedger: [],
    activityLogs: [],
    crawledPages: {},
    crawledSites: {},
    webMonitors: {},
    oauthClients: {},
    oauthCodes: {},
    oauthGrants: {},
    coupons: {},
    couponRedemptions: [],
  };
}

function persistFallbackState(): void {
  try {
    fs.writeFileSync(FALLBACK_STORE_PATH, JSON.stringify(memState));
  } catch {
    // ignore read-only fs errors
  }
}

export function resetMemoryStoreForTests(): void {
  memState.users = {};
  memState.otpCodes = [];
  memState.sessions = {};
  memState.apiKeys = {};
  memState.creditLedger = [];
  memState.activityLogs = [];
  memState.crawledPages = {};
  memState.crawledSites = {};
  memState.webMonitors = {};
  memState.oauthClients = {};
  memState.oauthCodes = {};
  memState.oauthGrants = {};
  memState.coupons = {};
  memState.couponRedemptions = [];
  couponFeaturesTestOverride = null;
  persistFallbackState();
}

function mapRowToUser(row: Record<string, unknown>): DbUser {
  return {
    id: String(row.id),
    email: String(row.email).toLowerCase(),
    name: row.name ? String(row.name) : null,
    plan: (row.plan as DbUser["plan"]) || "free",
    creditsLimit: Number(row.credits_limit ?? DEFAULT_MONTHLY_CREDITS),
    creditsUsed: Number(row.credits_used ?? 0),
    bonusCredits: Number(row.bonus_credits ?? 0),
    billingCycleAnchor: new Date(
      String(row.billing_cycle_anchor || Date.now())
    ).toISOString(),
    webhookUrl: row.webhook_url ? String(row.webhook_url) : null,
    createdAt: new Date(String(row.created_at || Date.now())).toISOString(),
    lastLoginAt: new Date(
      String(row.last_login_at || Date.now())
    ).toISOString(),
    ...mapBillingColumns(row),
  };
}

function mapRowToCoupon(row: Record<string, unknown>): DbCoupon {
  return {
    id: String(row.id),
    code: String(row.code),
    credits: Number(row.credits),
    maxRedemptions:
      row.max_redemptions === null || row.max_redemptions === undefined
        ? null
        : Number(row.max_redemptions),
    redeemedCount: Number(row.redeemed_count ?? 0),
    expiresAt: row.expires_at ? new Date(String(row.expires_at)).toISOString() : null,
    active: row.active !== false && row.active !== "f",
    createdAt: new Date(String(row.created_at || Date.now())).toISOString(),
    note: row.note ? String(row.note) : null,
  };
}

/** Billing columns; `prefix` handles aliased joins (e.g. "u_"). */
function mapBillingColumns(
  row: Record<string, unknown>,
  prefix = ""
): Pick<
  DbUser,
  | "stripeCustomerId"
  | "stripeSubscriptionId"
  | "subscriptionStatus"
  | "proTier"
  | "currentPeriodEnd"
  | "overageUsed"
  | "overageCap"
> {
  const str = (k: string) => {
    const v = row[prefix + k];
    return v === null || v === undefined ? null : String(v);
  };
  const periodEnd = row[prefix + "current_period_end"];
  const cap = row[prefix + "overage_cap"];
  return {
    stripeCustomerId: str("stripe_customer_id"),
    stripeSubscriptionId: str("stripe_subscription_id"),
    subscriptionStatus: str("subscription_status"),
    proTier: str("pro_tier"),
    currentPeriodEnd: periodEnd ? new Date(String(periodEnd)).toISOString() : null,
    overageUsed: Number(row[prefix + "overage_used"] ?? 0),
    overageCap: cap === null || cap === undefined ? null : Number(cap),
  };
}

const EMPTY_BILLING = {
  bonusCredits: 0,
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  subscriptionStatus: null,
  proTier: null,
  currentPeriodEnd: null,
  overageUsed: 0,
  overageCap: null,
} as const;

let oauthTablesReady = false;
let ledgerIdempotencyReady = false;
/** Postgres has `users.bonus_credits` (probed; do not assume after a failed lazy ALTER). */
let bonusCreditsColumnReady = false;
/** Postgres has `coupons` + `coupon_redemptions`. */
let couponTablesReady = false;
let monitorColumnsState: boolean | null = null;
/** Serializes in-memory coupon redemptions so concurrent tests stay atomic. */
let memCouponLock: Promise<void> = Promise.resolve();
/** Test-only override for coupon/bonus schema readiness. `null` = use real probe / memory defaults. */
let couponFeaturesTestOverride: { column: boolean; tables: boolean } | null = null;

export type CouponRedeemError =
  | "invalid"
  | "expired"
  | "already_used"
  | "fully_redeemed"
  | "unavailable";

function applyCouponProbe(p: { column: boolean; tables: boolean }): void {
  bonusCreditsColumnReady = p.column;
  couponTablesReady = p.tables;
}

async function probeCouponFeatures(pool: pg.Pool): Promise<{ column: boolean; tables: boolean }> {
  const res = await pool.query(
    `SELECT
       EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'bonus_credits'
       ) AS has_bonus_credits,
       to_regclass('public.coupons') IS NOT NULL AS has_coupons,
       to_regclass('public.coupon_redemptions') IS NOT NULL AS has_redemptions`
  );
  const r = res.rows[0];
  return {
    column: Boolean(r.has_bonus_credits),
    tables: Boolean(r.has_coupons) && Boolean(r.has_redemptions),
  };
}

/** True when Postgres (or the in-memory store) can read/write `users.bonus_credits`. */
export function isBonusCreditsColumnReady(): boolean {
  if (couponFeaturesTestOverride !== null) return couponFeaturesTestOverride.column;
  // Memory fallback always supports the field on DbUser.
  if (!getDatabaseUrl() || pgHealthy === false) return true;
  return bonusCreditsColumnReady;
}

/** True when coupon tables exist and bonus credits can be granted. */
export function couponsAvailable(): boolean {
  if (couponFeaturesTestOverride !== null) {
    return couponFeaturesTestOverride.column && couponFeaturesTestOverride.tables;
  }
  if (!getDatabaseUrl() || pgHealthy === false) return true;
  return bonusCreditsColumnReady && couponTablesReady;
}

/**
 * Test helper: force the pre-migration or post-migration code paths.
 * Pass `null` to clear the override.
 */
export function setCouponSchemaReadyForTests(ready: boolean | null): void {
  couponFeaturesTestOverride =
    ready === null ? null : { column: ready, tables: ready };
}

/**
 * SELECT list for the api_keys ⋈ users auth join. Exported so tests can assert
 * the pre-migration path never references `bonus_credits`.
 */
export function buildApiKeyAuthSelectSql(includeBonusCredits: boolean): string {
  const bonusLine = includeBonusCredits
    ? `\n                u.bonus_credits AS u_bonus_credits,`
    : "";
  return `SELECT k.*,
                u.id AS u_id, u.email AS u_email, u.name AS u_name, u.plan AS u_plan,
                u.credits_limit AS u_credits_limit, u.credits_used AS u_credits_used,${bonusLine}
                u.billing_cycle_anchor AS u_billing_cycle_anchor, u.webhook_url AS u_webhook_url,
                u.created_at AS u_created_at, u.last_login_at AS u_last_login_at,
                u.stripe_customer_id AS u_stripe_customer_id,
                u.stripe_subscription_id AS u_stripe_subscription_id,
                u.subscription_status AS u_subscription_status,
                u.pro_tier AS u_pro_tier, u.current_period_end AS u_current_period_end,
                u.overage_used AS u_overage_used, u.overage_cap AS u_overage_cap
         FROM api_keys k
         JOIN users u ON u.id = k.user_id
         WHERE k.key_hash = $1 AND k.revoked_at IS NULL
         LIMIT 1`;
}

/** UPDATE used by credit deduction; pre-migration omits `bonus_credits`. */
export function buildDeductCreditsUpdateSql(includeBonusCredits: boolean): string {
  if (includeBonusCredits) {
    return `UPDATE users SET credits_used = credits_used + $2,
         bonus_credits = GREATEST(0, bonus_credits - $3),
         overage_used = overage_used + $4
        WHERE id = $1 RETURNING *`;
  }
  return `UPDATE users SET credits_used = credits_used + $2, overage_used = overage_used + $3
        WHERE id = $1 RETURNING *`;
}

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function couponRejectReason(
  coupon: DbCoupon
): { ok: false; error: CouponRedeemError; message: string } | null {
  if (!coupon.active) {
    return { ok: false, error: "invalid", message: "That code is not valid." };
  }
  if (coupon.expiresAt && Date.parse(coupon.expiresAt) <= Date.now()) {
    return { ok: false, error: "expired", message: "That code has expired." };
  }
  if (coupon.maxRedemptions !== null && coupon.redeemedCount >= coupon.maxRedemptions) {
    return {
      ok: false,
      error: "fully_redeemed",
      message: "This code has already been fully redeemed.",
    };
  }
  return null;
}

function isUniqueViolation(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && "code" in err && (err as { code: string }).code === "23505");
}

async function withMemCouponLock<T>(fn: () => T | Promise<T>): Promise<T> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const prev = memCouponLock;
  memCouponLock = prev.then(() => gate);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

function redeemCouponMemory(
  userId: string,
  code: string
):
  | {
      ok: true;
      creditsGranted: number;
      bonusCredits: number;
      creditsRemaining: number;
      code: string;
    }
  | { ok: false; error: CouponRedeemError; message: string } {
  const coupon = Object.values(memState.coupons).find(
    (c) => c.code.toLowerCase() === code.toLowerCase()
  );
  if (!coupon) {
    return { ok: false, error: "invalid", message: "That code is not valid." };
  }
  const reject = couponRejectReason(coupon);
  if (reject) return reject;

  const user = memState.users[userId];
  if (!user) {
    return { ok: false, error: "invalid", message: "Account not found." };
  }
  if (memState.couponRedemptions.some((r) => r.couponId === coupon.id && r.userId === userId)) {
    return {
      ok: false,
      error: "already_used",
      message: "You already redeemed this code.",
    };
  }

  coupon.redeemedCount += 1;
  user.bonusCredits = (user.bonusCredits ?? 0) + coupon.credits;
  const rem = remainingCredits(user);
  const nowIso = new Date().toISOString();
  memState.couponRedemptions.push({
    id: crypto.randomUUID(),
    couponId: coupon.id,
    userId,
    redeemedAt: nowIso,
  });
  memState.creditLedger.unshift({
    id: crypto.randomUUID(),
    userId,
    apiKeyId: null,
    delta: coupon.credits,
    balanceAfter: rem,
    reason: `coupon:${coupon.code}`,
    requestId: null,
    metadata: { couponId: coupon.id },
    createdAt: nowIso,
  });
  persistFallbackState();
  return {
    ok: true,
    creditsGranted: coupon.credits,
    bonusCredits: user.bonusCredits,
    creditsRemaining: rem,
    code: coupon.code,
  };
}

interface MonitorExtendedMeta {
  name?: string | null;
  mode?: "page" | "urls" | "site";
  urls?: string[];
  maxPages?: number;
  watchFor?: string | null;
  condition?: Record<string, unknown> | null;
  notifyEmail?: string | null;
  lastTitle?: string | null;
  lastSnapshot?: string | null;
  lastDiffSummary?: string | null;
  lastConditionMet?: boolean | null;
  lastNotificationStatus?: string | null;
  targetSnapshots?: DbMonitorTargetSnapshot[];
  changeCount?: number;
}

const MONITOR_STATE_PREFIX = "wc_m2:";

function encodeMonitorHashState(
  contentHash: string | null | undefined,
  meta: MonitorExtendedMeta
): string {
  const cleanHash = contentHash || "";
  const encoded = Buffer.from(JSON.stringify(meta), "utf8").toString("base64url");
  return `${MONITOR_STATE_PREFIX}${cleanHash}:${encoded}`;
}

function decodeMonitorHashState(raw: string | null | undefined): {
  contentHash: string | null;
  meta: MonitorExtendedMeta;
} {
  if (!raw) return { contentHash: null, meta: {} };
  if (!raw.startsWith(MONITOR_STATE_PREFIX)) {
    return { contentHash: raw, meta: {} };
  }
  const rest = raw.slice(MONITOR_STATE_PREFIX.length);
  const sep = rest.indexOf(":");
  if (sep === -1) return { contentHash: rest || null, meta: {} };
  const contentHash = rest.slice(0, sep) || null;
  const b64 = rest.slice(sep + 1);
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
    return {
      contentHash,
      meta: parsed && typeof parsed === "object" ? (parsed as MonitorExtendedMeta) : {},
    };
  } catch {
    return { contentHash, meta: {} };
  }
}

async function ensureMonitorColumns(pool: pg.Pool): Promise<boolean> {
  if (monitorColumnsState !== null) return monitorColumnsState;
  try {
    const check = await pool.query(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'web_monitors' AND column_name = 'name'
       ) AS has_cols`
    );
    if (check.rows[0]?.has_cols) {
      monitorColumnsState = true;
      return true;
    }
    for (const stmt of MONITOR_SCHEMA_SQL.split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean)) {
      await pool.query(stmt);
    }
    monitorColumnsState = true;
    return true;
  } catch {
    monitorColumnsState = false;
    return false;
  }
}

function mapRowToWebMonitor(r: Record<string, unknown>): DbWebMonitor {
  const url = String(r.url || "");
  const rawHashField = r.last_content_hash ? String(r.last_content_hash) : null;
  const decoded = decodeMonitorHashState(rawHashField);
  const meta = decoded.meta;

  const rawUrls = Array.isArray(r.urls)
    ? r.urls.map((u) => String(u)).filter(Boolean)
    : Array.isArray(meta.urls)
      ? meta.urls.map((u) => String(u)).filter(Boolean)
      : [];
  const rawCondition = r.condition !== undefined ? r.condition : meta.condition;
  let condition: Record<string, unknown> | null = null;
  if (rawCondition && typeof rawCondition === "object" && !Array.isArray(rawCondition)) {
    condition = rawCondition as Record<string, unknown>;
  } else if (typeof rawCondition === "string" && rawCondition.trim()) {
    try {
      condition = JSON.parse(rawCondition) as Record<string, unknown>;
    } catch {
      condition = null;
    }
  }
  const rawSnaps = r.target_snapshots !== undefined ? r.target_snapshots : meta.targetSnapshots;
  let targetSnapshots: DbMonitorTargetSnapshot[] = [];
  if (Array.isArray(rawSnaps)) {
    targetSnapshots = rawSnaps as DbMonitorTargetSnapshot[];
  } else if (typeof rawSnaps === "string" && rawSnaps.trim()) {
    try {
      const parsed = JSON.parse(rawSnaps);
      if (Array.isArray(parsed)) targetSnapshots = parsed as DbMonitorTargetSnapshot[];
    } catch {
      targetSnapshots = [];
    }
  }
  const rawMode = String(r.mode || meta.mode || "page");
  const mode: "page" | "urls" | "site" =
    rawMode === "urls" || rawMode === "site" ? rawMode : "page";

  return {
    id: String(r.id),
    userId: String(r.user_id),
    name: r.name ? String(r.name) : meta.name ?? null,
    mode,
    url,
    urls: rawUrls.length > 0 ? rawUrls : url ? [url] : [],
    maxPages: Number(r.max_pages ?? meta.maxPages ?? 5),
    watchFor: r.watch_for ? String(r.watch_for) : meta.watchFor ?? null,
    condition,
    notifyEmail: r.notify_email ? String(r.notify_email) : meta.notifyEmail ?? null,
    intervalMinutes: Number(r.interval_minutes ?? 60),
    lastContentHash: decoded.contentHash,
    lastTitle: r.last_title ? String(r.last_title) : meta.lastTitle ?? null,
    lastSnapshot: r.last_snapshot ? String(r.last_snapshot) : meta.lastSnapshot ?? null,
    lastDiffSummary: r.last_diff_summary
      ? String(r.last_diff_summary)
      : meta.lastDiffSummary ?? null,
    lastConditionMet:
      typeof r.last_condition_met === "boolean"
        ? r.last_condition_met
        : typeof meta.lastConditionMet === "boolean"
          ? meta.lastConditionMet
          : null,
    lastNotificationStatus: r.last_notification_status
      ? String(r.last_notification_status)
      : meta.lastNotificationStatus ?? null,
    targetSnapshots,
    changeCount: Number(r.change_count ?? meta.changeCount ?? 0),
    lastCheckedAt: r.last_checked_at
      ? new Date(String(r.last_checked_at)).toISOString()
      : null,
    lastChangeDetectedAt: r.last_change_detected_at
      ? new Date(String(r.last_change_detected_at)).toISOString()
      : null,
    webhookUrl: r.webhook_url ? String(r.webhook_url) : null,
    status: (r.status as "active" | "paused") || "active",
    createdAt: new Date(String(r.created_at || Date.now())).toISOString(),
  };
}

function normalizeMemMonitor(m: Partial<DbWebMonitor> & { id: string; userId: string; url: string }): DbWebMonitor {
  return {
    id: m.id,
    userId: m.userId,
    name: m.name ?? null,
    mode: m.mode || "page",
    url: m.url,
    urls: Array.isArray(m.urls) && m.urls.length > 0 ? m.urls : [m.url],
    maxPages: m.maxPages ?? 5,
    watchFor: m.watchFor ?? null,
    condition: m.condition ?? null,
    notifyEmail: m.notifyEmail ?? null,
    intervalMinutes: m.intervalMinutes ?? 60,
    lastContentHash: m.lastContentHash ?? null,
    lastTitle: m.lastTitle ?? null,
    lastSnapshot: m.lastSnapshot ?? null,
    lastDiffSummary: m.lastDiffSummary ?? null,
    lastConditionMet: m.lastConditionMet ?? null,
    lastNotificationStatus: m.lastNotificationStatus ?? null,
    targetSnapshots: Array.isArray(m.targetSnapshots) ? m.targetSnapshots : [],
    changeCount: m.changeCount ?? 0,
    lastCheckedAt: m.lastCheckedAt ?? null,
    lastChangeDetectedAt: m.lastChangeDetectedAt ?? null,
    webhookUrl: m.webhookUrl ?? null,
    status: m.status || "active",
    createdAt: m.createdAt || new Date().toISOString(),
  };
}

async function ensureLedgerIdempotency(pool: pg.Pool): Promise<void> {
  if (ledgerIdempotencyReady) return;
  // Best effort: if the index can't be built (e.g. legacy duplicate ids), the
  // advisory lock + lookup in deductPg still prevents double charges.
  await pool.query(LEDGER_IDEMPOTENCY_SQL).catch(() => {});
  ledgerIdempotencyReady = true;
}

/** Try lazy coupon DDL once, then re-probe. Returns true only when column + tables exist. */
async function ensureCouponSchema(pool: pg.Pool): Promise<boolean> {
  if (couponsAvailable()) return true;
  try {
    await pool.query(COUPON_SCHEMA_SQL);
  } catch (err) {
    console.error("[db] coupon schema missing; run scripts/migrate.ts as the table owner", {
      error: (err as Error).message,
    });
  }
  try {
    applyCouponProbe(await probeCouponFeatures(pool));
  } catch {
    // keep previous probe result
  }
  return couponsAvailable();
}

type DeductResult = {
  allowed: boolean;
  creditsUsed: number;
  creditsLimit: number;
  creditsRemaining: number;
  bonusCredits?: number;
  /** True when this requestId was already charged; nothing was deducted this time. */
  replayed?: boolean;
  /** Credits from this request billed as Pro overage (0 when all came from the allowance). */
  overageCharged?: number;
  overageUsed?: number;
  stripeCustomerId?: string | null;
};

function deductResultFor(
  u: Pick<DbUser, "creditsUsed" | "creditsLimit" | "bonusCredits" | "overageUsed" | "stripeCustomerId">,
  allowed: boolean,
  overageCharged = 0
): DeductResult {
  return {
    allowed,
    creditsUsed: u.creditsUsed,
    creditsLimit: u.creditsLimit,
    creditsRemaining: remainingCredits(u),
    bonusCredits: u.bonusCredits ?? 0,
    overageCharged,
    overageUsed: u.overageUsed,
    stripeCustomerId: u.stripeCustomerId,
  };
}

/**
 * Lock the user row, split the cost into included + overage (see
 * billing/plans.ts), and write both counters plus the ledger row in one
 * transaction. With a requestId, a prior ledger row makes this a no-op replay.
 */
async function deductPg(
  pool: pg.Pool,
  params: { userId: string; apiKeyId?: string | null; cost: number; reason: string; requestId?: string; metadata?: Record<string, unknown> }
): Promise<DeductResult> {
  if (params.requestId) await ensureLedgerIdempotency(pool);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (params.requestId) {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`ledger:${params.requestId}`]);
      const existing = await client.query(
        `SELECT u.* FROM credit_ledger l JOIN users u ON u.id = l.user_id
          WHERE l.request_id = $1 LIMIT 1`,
        [params.requestId]
      );
      if (existing.rows.length > 0) {
        await client.query("COMMIT");
        return { ...deductResultFor(mapRowToUser(existing.rows[0]), true), replayed: true };
      }
    }
    const locked = await client.query(`SELECT * FROM users WHERE id = $1 FOR UPDATE`, [params.userId]);
    if (locked.rows.length === 0) {
      await client.query("ROLLBACK");
      return { allowed: false, creditsUsed: 0, creditsLimit: 0, creditsRemaining: 0 };
    }
    const current = mapRowToUser(locked.rows[0]);
    const bonusReady = isBonusCreditsColumnReady();
    if (!bonusReady) current.bonusCredits = 0;
    const split = splitDeduction(current, params.cost);
    if (!split.allowed) {
      await client.query("ROLLBACK");
      return deductResultFor(current, false);
    }
    const updated = bonusReady
      ? await client.query(buildDeductCreditsUpdateSql(true), [
          params.userId,
          split.included,
          split.bonus,
          split.overage,
        ])
      : await client.query(buildDeductCreditsUpdateSql(false), [
          params.userId,
          split.included,
          split.overage,
        ]);
    const after = mapRowToUser(updated.rows[0]);
    if (!bonusReady) after.bonusCredits = 0;
    const result = deductResultFor(after, true, split.overage);
    const meta: Record<string, unknown> = { ...(params.metadata || {}) };
    if (split.bonus > 0) meta.bonusCredits = split.bonus;
    if (split.overage > 0) meta.overageCredits = split.overage;
    await client.query(
      `INSERT INTO credit_ledger (user_id, api_key_id, delta, balance_after, reason, request_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        params.userId,
        params.apiKeyId ?? null,
        -params.cost,
        result.creditsRemaining,
        params.reason,
        params.requestId ?? null,
        JSON.stringify(meta),
      ]
    );
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function getOauthPool(): Promise<pg.Pool | null> {
  const pool = await getPgPool();
  if (!pool) {
    return null;
  }
  if (!oauthTablesReady) {
    await pool.query(OAUTH_SCHEMA_SQL);
    oauthTablesReady = true;
  }
  return pool;
}

function isoDate(v: unknown): string {
  return new Date(String(v)).toISOString();
}

function mapRowToGrant(r: Record<string, unknown>): DbOauthGrant {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    clientId: String(r.client_id),
    scopes: (r.scopes as string[]) || [],
    accessHash: String(r.access_hash),
    accessExpiresAt: isoDate(r.access_expires_at),
    refreshHash: String(r.refresh_hash),
    previousRefreshHash: r.previous_refresh_hash
      ? String(r.previous_refresh_hash)
      : null,
    refreshExpiresAt: isoDate(r.refresh_expires_at),
    revokedAt: r.revoked_at ? isoDate(r.revoked_at) : null,
    createdAt: isoDate(r.created_at),
  };
}

export const db = {
  async getStorageDriver(): Promise<"postgres" | "supabase" | "memory-store"> {
    // Derived from config; no DB round trip (health checks stay cheap).
    const connStr = getDatabaseUrl();
    if (!connStr || pgHealthy === false) return "memory-store";
    return isSupabaseConnectionString(connStr) ? "supabase" : "postgres";
  },

  /** Session + user in one round trip. Null when expired, missing or orphaned. */
  async getSessionUser(tokenHash: string): Promise<DbUser | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT u.* FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()
         LIMIT 1`,
        [tokenHash]
      );
      if (res.rows.length === 0) return null;
      return this.ensureMonthlyCycleReset(mapRowToUser(res.rows[0]));
    }
    const session = await this.getSessionByTokenHash(tokenHash);
    return session ? this.getUserById(session.userId) : null;
  },

  // --------------------------------------------------------------------------
  // Users & Monthly Credit Cycle
  // --------------------------------------------------------------------------
  async findOrCreateUserByEmail(
    rawEmail: string,
    name?: string
  ): Promise<{ user: DbUser; isNewUser: boolean }> {
    const email = rawEmail.trim().toLowerCase();
    const derivedName =
      name?.trim() ||
      email
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const pool = await getPgPool();
    if (pool) {
      const existing = await pool.query(
        `SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1`,
        [email]
      );
      if (existing.rows.length > 0) {
        const updated = await pool.query(
          `UPDATE users SET last_login_at = NOW(), name = COALESCE(users.name, $2) WHERE id = $1 RETURNING *`,
          [existing.rows[0].id, derivedName]
        );
        const user = await this.ensureMonthlyCycleReset(
          mapRowToUser(updated.rows[0])
        );
        return { user, isNewUser: false };
      }
      const inserted = await pool.query(
        `INSERT INTO users (email, name, plan, credits_limit, credits_used, billing_cycle_anchor)
         VALUES ($1, $2, 'free', $3, 0, NOW())
         RETURNING *`,
        [email, derivedName, DEFAULT_MONTHLY_CREDITS]
      );
      const user = mapRowToUser(inserted.rows[0]);
      await pool.query(
        `INSERT INTO credit_ledger (user_id, delta, balance_after, reason, metadata)
         VALUES ($1, $2, $2, 'monthly_grant', $3)`,
        [
          user.id,
          DEFAULT_MONTHLY_CREDITS,
          JSON.stringify({ note: "Initial 1,000 monthly free credits" }),
        ]
      );
      return { user, isNewUser: true };
    }

    const existingUser = Object.values(memState.users).find(
      (u) => u.email.toLowerCase() === email
    );
    if (existingUser) {
      existingUser.lastLoginAt = new Date().toISOString();
      if (!existingUser.name && derivedName) {
        existingUser.name = derivedName;
      }
      const refreshed = await this.ensureMonthlyCycleReset(existingUser);
      persistFallbackState();
      return { user: refreshed, isNewUser: false };
    }

    const nowIso = new Date().toISOString();
    const newUser: DbUser = {
      id: crypto.randomUUID(),
      email,
      name: derivedName,
      plan: "free",
      creditsLimit: DEFAULT_MONTHLY_CREDITS,
      creditsUsed: 0,
      billingCycleAnchor: nowIso,
      webhookUrl: null,
      createdAt: nowIso,
      lastLoginAt: nowIso,
      ...EMPTY_BILLING,
    };
    memState.users[newUser.id] = newUser;
    memState.creditLedger.unshift({
      id: crypto.randomUUID(),
      userId: newUser.id,
      apiKeyId: null,
      delta: DEFAULT_MONTHLY_CREDITS,
      balanceAfter: DEFAULT_MONTHLY_CREDITS,
      reason: "monthly_grant",
      requestId: null,
      metadata: { note: "Initial 1,000 monthly free credits" },
      createdAt: nowIso,
    });
    persistFallbackState();
    return { user: newUser, isNewUser: true };
  },

  async getUserById(userId: string): Promise<DbUser | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM users WHERE id = $1 LIMIT 1`,
        [userId]
      );
      if (res.rows.length === 0) {
        return null;
      }
      return this.ensureMonthlyCycleReset(mapRowToUser(res.rows[0]));
    }
    const u = memState.users[userId];
    if (!u) {
      return null;
    }
    return this.ensureMonthlyCycleReset(u);
  },

  async updateUserSettings(
    userId: string,
    patch: { name?: string; webhookUrl?: string | null }
  ): Promise<DbUser | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `UPDATE users
         SET name = COALESCE($2, name),
             webhook_url = CASE WHEN $3::boolean THEN $4 ELSE webhook_url END
         WHERE id = $1
         RETURNING *`,
        [userId, patch.name ?? null, patch.webhookUrl !== undefined, patch.webhookUrl ?? null]
      );
      if (res.rows.length === 0) {
        return null;
      }
      return mapRowToUser(res.rows[0]);
    }
    const u = memState.users[userId];
    if (!u) {
      return null;
    }
    if (patch.name !== undefined) {
      u.name = patch.name;
    }
    if (patch.webhookUrl !== undefined) {
      u.webhookUrl = patch.webhookUrl;
    }
    persistFallbackState();
    return u;
  },

  // --------------------------------------------------------------------------
  // Billing (written only by Stripe webhooks / checkout, never by user input)
  // --------------------------------------------------------------------------
  async getUserByStripeCustomerId(customerId: string): Promise<DbUser | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(`SELECT * FROM users WHERE stripe_customer_id = $1 LIMIT 1`, [customerId]);
      return res.rows.length ? mapRowToUser(res.rows[0]) : null;
    }
    return Object.values(memState.users).find((u) => u.stripeCustomerId === customerId) ?? null;
  },

  async setStripeCustomerId(userId: string, customerId: string): Promise<void> {
    const pool = await getPgPool();
    if (pool) {
      await pool.query(`UPDATE users SET stripe_customer_id = $2 WHERE id = $1`, [userId, customerId]);
      return;
    }
    const u = memState.users[userId];
    if (u) {
      u.stripeCustomerId = customerId;
      persistFallbackState();
    }
  },

  /**
   * Apply subscription state from Stripe. `plan`/`creditsLimit` follow the
   * tier; null tier = back to Free.
   */
  async applySubscription(
    userId: string,
    s: {
      plan: DbUser["plan"];
      creditsLimit: number;
      proTier: string | null;
      stripeSubscriptionId: string | null;
      subscriptionStatus: string | null;
      currentPeriodEnd: string | null;
    }
  ): Promise<DbUser | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `UPDATE users SET plan = $2, credits_limit = $3, pro_tier = $4,
           stripe_subscription_id = $5, subscription_status = $6, current_period_end = $7
         WHERE id = $1 RETURNING *`,
        [userId, s.plan, s.creditsLimit, s.proTier, s.stripeSubscriptionId, s.subscriptionStatus, s.currentPeriodEnd]
      );
      return res.rows.length ? mapRowToUser(res.rows[0]) : null;
    }
    const u = memState.users[userId];
    if (!u) return null;
    Object.assign(u, s);
    persistFallbackState();
    return u;
  },

  /** New billing period: zero monthly/overage counters (bonus credits are kept) and grant the allowance. */
  async resetBillingPeriod(userId: string, note: string): Promise<DbUser | null> {
    const nowIso = new Date().toISOString();
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `UPDATE users SET credits_used = 0, overage_used = 0, billing_cycle_anchor = $2
         WHERE id = $1 RETURNING *`,
        [userId, nowIso]
      );
      if (!res.rows.length) return null;
      const u = mapRowToUser(res.rows[0]);
      await pool.query(
        `INSERT INTO credit_ledger (user_id, delta, balance_after, reason, metadata)
         VALUES ($1, $2, $3, 'monthly_grant', $4)`,
        [userId, u.creditsLimit, remainingCredits(u), JSON.stringify({ note })]
      );
      return u;
    }
    const u = memState.users[userId];
    if (!u) return null;
    u.creditsUsed = 0;
    u.overageUsed = 0;
    u.billingCycleAnchor = nowIso;
    memState.creditLedger.unshift({
      id: crypto.randomUUID(),
      userId,
      apiKeyId: null,
      delta: u.creditsLimit,
      balanceAfter: remainingCredits(u),
      reason: "monthly_grant",
      requestId: null,
      metadata: { note },
      createdAt: nowIso,
    });
    persistFallbackState();
    return u;
  },

  /** null = default cap; 0 = overage off. */
  async setOverageCap(userId: string, cap: number | null): Promise<DbUser | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(`UPDATE users SET overage_cap = $2 WHERE id = $1 RETURNING *`, [userId, cap]);
      return res.rows.length ? mapRowToUser(res.rows[0]) : null;
    }
    const u = memState.users[userId];
    if (!u) return null;
    u.overageCap = cap;
    persistFallbackState();
    return u;
  },

  /**
   * Record a Stripe event id; returns false if it was already processed
   * (webhook retry), so the handler can skip it.
   */
  async claimStripeEvent(id: string, type: string): Promise<boolean> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `INSERT INTO stripe_events (id, type) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`,
        [id, type]
      );
      return (res.rowCount ?? 0) > 0;
    }
    if (memStripeEvents.has(id)) return false;
    memStripeEvents.add(id);
    return true;
  },

  /** Undo a claim when processing failed, so Stripe's retry runs it again. */
  async releaseStripeEvent(id: string): Promise<void> {
    const pool = await getPgPool();
    if (pool) {
      await pool.query(`DELETE FROM stripe_events WHERE id = $1`, [id]).catch(() => {});
      return;
    }
    memStripeEvents.delete(id);
  },

  /**
   * Reserve a billing email (user + kind + dedupe key). Returns false when it
   * was already sent, so repeat triggers stay silent.
   */
  async claimBillingEmail(userId: string, kind: string, key: string): Promise<boolean> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `INSERT INTO billing_emails (user_id, kind, dedupe_key) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [userId, kind, key]
      );
      return (res.rowCount ?? 0) > 0;
    }
    const k = `${userId}|${kind}|${key}`;
    if (memBillingEmails.has(k)) return false;
    memBillingEmails.add(k);
    return true;
  },

  /** Undo a claim when the send failed, so the next trigger retries it. */
  async releaseBillingEmail(userId: string, kind: string, key: string): Promise<void> {
    const pool = await getPgPool();
    if (pool) {
      await pool
        .query(`DELETE FROM billing_emails WHERE user_id = $1 AND kind = $2 AND dedupe_key = $3`, [userId, kind, key])
        .catch(() => {});
      return;
    }
    memBillingEmails.delete(`${userId}|${kind}|${key}`);
  },

  /** Pro subscribers whose current period ends in [fromIso, toIso). */
  async listProUsersRenewingBetween(fromIso: string, toIso: string): Promise<DbUser[]> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM users
         WHERE plan = 'pro' AND stripe_subscription_id IS NOT NULL
           AND subscription_status IN ('active', 'trialing')
           AND current_period_end >= $1 AND current_period_end < $2`,
        [fromIso, toIso]
      );
      return res.rows.map(mapRowToUser);
    }
    const from = Date.parse(fromIso);
    const to = Date.parse(toIso);
    return Object.values(memState.users).filter((u) => {
      if (u.plan !== "pro" || !u.stripeSubscriptionId || !u.currentPeriodEnd) return false;
      if (u.subscriptionStatus !== "active" && u.subscriptionStatus !== "trialing") return false;
      const end = Date.parse(u.currentPeriodEnd);
      return end >= from && end < to;
    });
  },

  async ensureMonthlyCycleReset(user: DbUser): Promise<DbUser> {
    // Paid plans reset on Stripe's invoice.paid webhook, aligned to the billing period.
    if (user.plan === "pro" && user.stripeSubscriptionId) {
      return user;
    }
    const anchorMs = new Date(user.billingCycleAnchor).getTime();
    if (Date.now() - anchorMs < THIRTY_DAYS_MS) {
      return user;
    }
    const newAnchor = new Date().toISOString();
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `UPDATE users
         SET credits_used = 0, billing_cycle_anchor = $2
         WHERE id = $1
         RETURNING *`,
        [user.id, newAnchor]
      );
      const updated = mapRowToUser(res.rows[0]);
      await pool.query(
        `INSERT INTO credit_ledger (user_id, delta, balance_after, reason, metadata)
         VALUES ($1, $2, $3, 'monthly_grant', $4)`,
        [
          user.id,
          updated.creditsLimit,
          remainingCredits(updated),
          JSON.stringify({ note: "Monthly credit cycle reset" }),
        ]
      );
      return updated;
    }
    user.creditsUsed = 0;
    user.billingCycleAnchor = newAnchor;
    memState.creditLedger.unshift({
      id: crypto.randomUUID(),
      userId: user.id,
      apiKeyId: null,
      delta: user.creditsLimit,
      balanceAfter: remainingCredits(user),
      reason: "monthly_grant",
      requestId: null,
      metadata: { note: "Monthly credit cycle reset" },
      createdAt: newAnchor,
    });
    persistFallbackState();
    return user;
  },

  // --------------------------------------------------------------------------
  // OTP Codes
  // --------------------------------------------------------------------------
  async insertOtpCode(
    email: string,
    codeHash: string,
    expiresAt: Date,
    ipAddress?: string
  ): Promise<DbOtpCode> {
    const normalizedEmail = email.trim().toLowerCase();
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `INSERT INTO otp_codes (email, code_hash, expires_at, ip_address)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [normalizedEmail, codeHash, expiresAt.toISOString(), ipAddress ?? null]
      );
      const r = res.rows[0];
      return {
        id: String(r.id),
        email: String(r.email),
        codeHash: String(r.code_hash),
        attempts: Number(r.attempts ?? 0),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
        consumedAt: r.consumed_at
          ? new Date(String(r.consumed_at)).toISOString()
          : null,
        ipAddress: r.ip_address ? String(r.ip_address) : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }
    const otp: DbOtpCode = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      codeHash,
      attempts: 0,
      expiresAt: expiresAt.toISOString(),
      consumedAt: null,
      ipAddress: ipAddress ?? null,
      createdAt: new Date().toISOString(),
    };
    memState.otpCodes.unshift(otp);
    if (memState.otpCodes.length > 500) {
      memState.otpCodes.length = 500;
    }
    persistFallbackState();
    return otp;
  },

  async getLatestActiveOtp(email: string): Promise<DbOtpCode | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM otp_codes
         WHERE LOWER(email) = $1
           AND consumed_at IS NULL
           AND expires_at > NOW()
         ORDER BY created_at DESC
         LIMIT 1`,
        [normalizedEmail]
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
      return {
        id: String(r.id),
        email: String(r.email),
        codeHash: String(r.code_hash),
        attempts: Number(r.attempts ?? 0),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
        consumedAt: r.consumed_at
          ? new Date(String(r.consumed_at)).toISOString()
          : null,
        ipAddress: r.ip_address ? String(r.ip_address) : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }
    const now = Date.now();
    return (
      memState.otpCodes.find(
        (o) =>
          o.email === normalizedEmail &&
          !o.consumedAt &&
          new Date(o.expiresAt).getTime() > now
      ) || null
    );
  },

  async incrementOtpAttempts(otpId: string): Promise<number> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts`,
        [otpId]
      );
      return Number(res.rows[0]?.attempts ?? 1);
    }
    const otp = memState.otpCodes.find((o) => o.id === otpId);
    if (!otp) {
      return 1;
    }
    otp.attempts += 1;
    persistFallbackState();
    return otp.attempts;
  },

  async consumeOtpCode(otpId: string): Promise<void> {
    const pool = await getPgPool();
    if (pool) {
      await pool.query(
        `UPDATE otp_codes SET consumed_at = NOW() WHERE id = $1`,
        [otpId]
      );
      return;
    }
    const otp = memState.otpCodes.find((o) => o.id === otpId);
    if (otp) {
      otp.consumedAt = new Date().toISOString();
      persistFallbackState();
    }
  },

  // --------------------------------------------------------------------------
  // User Sessions
  // --------------------------------------------------------------------------
  async createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    userAgent?: string,
    ipAddress?: string
  ): Promise<DbUserSession> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at, user_agent, ip_address)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          userId,
          tokenHash,
          expiresAt.toISOString(),
          userAgent ?? null,
          ipAddress ?? null,
        ]
      );
      const r = res.rows[0];
      return {
        id: String(r.id),
        userId: String(r.user_id),
        tokenHash: String(r.token_hash),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
        userAgent: r.user_agent ? String(r.user_agent) : null,
        ipAddress: r.ip_address ? String(r.ip_address) : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }
    const session: DbUserSession = {
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      expiresAt: expiresAt.toISOString(),
      userAgent: userAgent ?? null,
      ipAddress: ipAddress ?? null,
      createdAt: new Date().toISOString(),
    };
    memState.sessions[tokenHash] = session;
    persistFallbackState();
    return session;
  },

  async getSessionByTokenHash(tokenHash: string): Promise<DbUserSession | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM user_sessions
         WHERE token_hash = $1 AND expires_at > NOW()
         LIMIT 1`,
        [tokenHash]
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
      return {
        id: String(r.id),
        userId: String(r.user_id),
        tokenHash: String(r.token_hash),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
        userAgent: r.user_agent ? String(r.user_agent) : null,
        ipAddress: r.ip_address ? String(r.ip_address) : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }
    const s = memState.sessions[tokenHash];
    if (!s) {
      return null;
    }
    if (new Date(s.expiresAt).getTime() <= Date.now()) {
      delete memState.sessions[tokenHash];
      return null;
    }
    return s;
  },

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    const pool = await getPgPool();
    if (pool) {
      await pool.query(`DELETE FROM user_sessions WHERE token_hash = $1`, [
        tokenHash,
      ]);
      return;
    }
    delete memState.sessions[tokenHash];
    persistFallbackState();
  },

  // --------------------------------------------------------------------------
  // OAuth (hosted MCP): clients, authorization codes, token grants
  // --------------------------------------------------------------------------
  async insertOauthClient(params: {
    clientId: string;
    clientName: string | null;
    redirectUris: string[];
  }): Promise<DbOauthClient> {
    const pool = await getOauthPool();
    if (pool) {
      const res = await pool.query(
        `INSERT INTO oauth_clients (client_id, client_name, redirect_uris)
         VALUES ($1, $2, $3) RETURNING *`,
        [params.clientId, params.clientName, params.redirectUris]
      );
      const r = res.rows[0];
      return {
        clientId: String(r.client_id),
        clientName: r.client_name ? String(r.client_name) : null,
        redirectUris: r.redirect_uris as string[],
        createdAt: isoDate(r.created_at),
      };
    }
    const client: DbOauthClient = {
      clientId: params.clientId,
      clientName: params.clientName,
      redirectUris: params.redirectUris,
      createdAt: new Date().toISOString(),
    };
    memState.oauthClients[client.clientId] = client;
    persistFallbackState();
    return client;
  },

  async getOauthClient(clientId: string): Promise<DbOauthClient | null> {
    const pool = await getOauthPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM oauth_clients WHERE client_id = $1 LIMIT 1`,
        [clientId]
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
      return {
        clientId: String(r.client_id),
        clientName: r.client_name ? String(r.client_name) : null,
        redirectUris: r.redirect_uris as string[],
        createdAt: isoDate(r.created_at),
      };
    }
    return memState.oauthClients[clientId] ?? null;
  },

  async insertOauthCode(code: DbOauthCode): Promise<void> {
    const pool = await getOauthPool();
    if (pool) {
      // Opportunistic prune keeps the table small without a cron.
      await pool.query(`DELETE FROM oauth_codes WHERE expires_at < NOW()`);
      await pool.query(
        `INSERT INTO oauth_codes
           (code_hash, client_id, user_id, redirect_uri, code_challenge, scopes, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          code.codeHash,
          code.clientId,
          code.userId,
          code.redirectUri,
          code.codeChallenge,
          code.scopes,
          code.expiresAt,
        ]
      );
      return;
    }
    for (const [k, v] of Object.entries(memState.oauthCodes)) {
      if (new Date(v.expiresAt).getTime() < Date.now()) {
        delete memState.oauthCodes[k];
      }
    }
    memState.oauthCodes[code.codeHash] = code;
    persistFallbackState();
  },

  /** Atomically deletes and returns the code, so it can be exchanged only once. */
  async consumeOauthCode(codeHash: string): Promise<DbOauthCode | null> {
    const pool = await getOauthPool();
    if (pool) {
      const res = await pool.query(
        `DELETE FROM oauth_codes WHERE code_hash = $1 RETURNING *`,
        [codeHash]
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
      if (new Date(String(r.expires_at)).getTime() <= Date.now()) {
        return null;
      }
      return {
        codeHash: String(r.code_hash),
        clientId: String(r.client_id),
        userId: String(r.user_id),
        redirectUri: String(r.redirect_uri),
        codeChallenge: String(r.code_challenge),
        scopes: r.scopes as string[],
        expiresAt: isoDate(r.expires_at),
      };
    }
    const rec = memState.oauthCodes[codeHash];
    if (!rec) {
      return null;
    }
    delete memState.oauthCodes[codeHash];
    persistFallbackState();
    return new Date(rec.expiresAt).getTime() > Date.now() ? rec : null;
  },

  async createOauthGrant(
    g: Omit<DbOauthGrant, "id" | "createdAt" | "revokedAt" | "previousRefreshHash">
  ): Promise<DbOauthGrant> {
    const pool = await getOauthPool();
    if (pool) {
      await pool.query(
        `DELETE FROM oauth_tokens
         WHERE refresh_expires_at < NOW() - INTERVAL '7 days'`
      );
      const res = await pool.query(
        `INSERT INTO oauth_tokens
           (user_id, client_id, scopes, access_hash, access_expires_at, refresh_hash, refresh_expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [
          g.userId,
          g.clientId,
          g.scopes,
          g.accessHash,
          g.accessExpiresAt,
          g.refreshHash,
          g.refreshExpiresAt,
        ]
      );
      return mapRowToGrant(res.rows[0]);
    }
    const grant: DbOauthGrant = {
      ...g,
      id: crypto.randomUUID(),
      previousRefreshHash: null,
      revokedAt: null,
      createdAt: new Date().toISOString(),
    };
    memState.oauthGrants[grant.id] = grant;
    persistFallbackState();
    return grant;
  },

  /** Active (not revoked, not expired) grant for an access token hash. */
  async getOauthGrantByAccessHash(
    accessHash: string
  ): Promise<DbOauthGrant | null> {
    const pool = await getOauthPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM oauth_tokens
         WHERE access_hash = $1 AND revoked_at IS NULL AND access_expires_at > NOW()
         LIMIT 1`,
        [accessHash]
      );
      return res.rows[0] ? mapRowToGrant(res.rows[0]) : null;
    }
    return (
      Object.values(memState.oauthGrants).find(
        (g) =>
          g.accessHash === accessHash &&
          !g.revokedAt &&
          new Date(g.accessExpiresAt).getTime() > Date.now()
      ) ?? null
    );
  },

  /**
   * Finds a grant by its current or previous refresh hash. Returns revoked and
   * expired grants too; the caller decides (a hit on the previous hash means reuse).
   */
  async findOauthGrantByRefreshHash(
    refreshHash: string
  ): Promise<{ grant: DbOauthGrant; matched: "current" | "previous" } | null> {
    const pool = await getOauthPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM oauth_tokens
         WHERE refresh_hash = $1 OR previous_refresh_hash = $1
         LIMIT 1`,
        [refreshHash]
      );
      if (!res.rows[0]) {
        return null;
      }
      const grant = mapRowToGrant(res.rows[0]);
      return {
        grant,
        matched: grant.refreshHash === refreshHash ? "current" : "previous",
      };
    }
    const grant = Object.values(memState.oauthGrants).find(
      (g) =>
        g.refreshHash === refreshHash || g.previousRefreshHash === refreshHash
    );
    if (!grant) {
      return null;
    }
    return {
      grant,
      matched: grant.refreshHash === refreshHash ? "current" : "previous",
    };
  },

  async rotateOauthGrant(
    id: string,
    next: {
      accessHash: string;
      accessExpiresAt: string;
      refreshHash: string;
      refreshExpiresAt: string;
      previousRefreshHash: string;
    }
  ): Promise<void> {
    const pool = await getOauthPool();
    if (pool) {
      await pool.query(
        `UPDATE oauth_tokens
         SET access_hash = $2, access_expires_at = $3,
             refresh_hash = $4, refresh_expires_at = $5,
             previous_refresh_hash = $6
         WHERE id = $1 AND revoked_at IS NULL`,
        [
          id,
          next.accessHash,
          next.accessExpiresAt,
          next.refreshHash,
          next.refreshExpiresAt,
          next.previousRefreshHash,
        ]
      );
      return;
    }
    const g = memState.oauthGrants[id];
    if (g && !g.revokedAt) {
      Object.assign(g, next);
      persistFallbackState();
    }
  },

  async revokeOauthGrant(id: string): Promise<void> {
    const pool = await getOauthPool();
    if (pool) {
      await pool.query(
        `UPDATE oauth_tokens SET revoked_at = NOW()
         WHERE id = $1 AND revoked_at IS NULL`,
        [id]
      );
      return;
    }
    const g = memState.oauthGrants[id];
    if (g && !g.revokedAt) {
      g.revokedAt = new Date().toISOString();
      persistFallbackState();
    }
  },

  async findOauthGrantByAccessHash(
    accessHash: string
  ): Promise<DbOauthGrant | null> {
    const pool = await getOauthPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM oauth_tokens WHERE access_hash = $1 LIMIT 1`,
        [accessHash]
      );
      return res.rows[0] ? mapRowToGrant(res.rows[0]) : null;
    }
    return (
      Object.values(memState.oauthGrants).find(
        (g) => g.accessHash === accessHash
      ) ?? null
    );
  },

  // --------------------------------------------------------------------------
  // API Keys
  // --------------------------------------------------------------------------
  async insertApiKey(
    userId: string,
    name: string,
    keyPrefix: string,
    keyHash: string,
    scopes: string[] = [
      "search",
      "scrape",
      "crawl",
      "extract",
      "interact",
      "parse",
      "monitor",
    ]
  ): Promise<DbApiKey> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `INSERT INTO api_keys (user_id, name, key_prefix, key_hash, scopes)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [userId, name, keyPrefix, keyHash, scopes]
      );
      const r = res.rows[0];
      return {
        id: String(r.id),
        userId: String(r.user_id),
        name: String(r.name),
        keyPrefix: String(r.key_prefix),
        keyHash: String(r.key_hash),
        scopes: Array.isArray(r.scopes) ? r.scopes.map(String) : scopes,
        lastUsedAt: r.last_used_at
          ? new Date(String(r.last_used_at)).toISOString()
          : null,
        revokedAt: r.revoked_at
          ? new Date(String(r.revoked_at)).toISOString()
          : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }
    const apiKey: DbApiKey = {
      id: crypto.randomUUID(),
      userId,
      name,
      keyPrefix,
      keyHash,
      scopes,
      lastUsedAt: null,
      revokedAt: null,
      createdAt: new Date().toISOString(),
    };
    memState.apiKeys[apiKey.id] = apiKey;
    persistFallbackState();
    return apiKey;
  },

  async listApiKeysByUser(userId: string): Promise<DbApiKey[]> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM api_keys WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
      );
      return res.rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        name: String(r.name),
        keyPrefix: String(r.key_prefix),
        keyHash: String(r.key_hash),
        scopes: Array.isArray(r.scopes) ? r.scopes.map(String) : [],
        lastUsedAt: r.last_used_at
          ? new Date(String(r.last_used_at)).toISOString()
          : null,
        revokedAt: r.revoked_at
          ? new Date(String(r.revoked_at)).toISOString()
          : null,
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
    }
    return Object.values(memState.apiKeys)
      .filter((k) => k.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findActiveApiKeyByHash(
    keyHash: string
  ): Promise<{ apiKey: DbApiKey; user: DbUser } | null> {
    const pool = await getPgPool();
    if (pool) {
      const includeBonus = isBonusCreditsColumnReady();
      const res = await pool.query(buildApiKeyAuthSelectSql(includeBonus), [keyHash]);
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
      // Keep the pre-update last_used_at so callers can detect first use
      // (null → used). The DB bump is fire-and-forget telemetry.
      const previousLastUsedAt = r.last_used_at
        ? new Date(String(r.last_used_at)).toISOString()
        : null;
      void pool
        .query(`UPDATE api_keys SET last_used_at = NOW() WHERE id = $1`, [r.id])
        .catch(() => {});
      const apiKey: DbApiKey = {
        id: String(r.id),
        userId: String(r.user_id),
        name: String(r.name),
        keyPrefix: String(r.key_prefix),
        keyHash: String(r.key_hash),
        scopes: Array.isArray(r.scopes) ? r.scopes.map(String) : [],
        lastUsedAt: previousLastUsedAt,
        revokedAt: null,
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
      const rawUser: DbUser = {
        id: String(r.u_id),
        email: String(r.u_email),
        name: r.u_name ? String(r.u_name) : null,
        plan: (r.u_plan as DbUser["plan"]) || "free",
        creditsLimit: Number(r.u_credits_limit ?? DEFAULT_MONTHLY_CREDITS),
        creditsUsed: Number(r.u_credits_used ?? 0),
        bonusCredits: includeBonus ? Number(r.u_bonus_credits ?? 0) : 0,
        billingCycleAnchor: new Date(
          String(r.u_billing_cycle_anchor)
        ).toISOString(),
        webhookUrl: r.u_webhook_url ? String(r.u_webhook_url) : null,
        createdAt: new Date(String(r.u_created_at)).toISOString(),
        lastLoginAt: new Date(String(r.u_last_login_at)).toISOString(),
        ...mapBillingColumns(r, "u_"),
      };
      const user = await this.ensureMonthlyCycleReset(rawUser);
      return { apiKey, user };
    }

    const foundKey = Object.values(memState.apiKeys).find(
      (k) => k.keyHash === keyHash && !k.revokedAt
    );
    if (!foundKey) {
      return null;
    }
    const rawUser = memState.users[foundKey.userId];
    if (!rawUser) {
      return null;
    }
    // Snapshot pre-update lastUsedAt for first-use analytics, then bump.
    const previousLastUsedAt = foundKey.lastUsedAt;
    foundKey.lastUsedAt = new Date().toISOString();
    const user = await this.ensureMonthlyCycleReset(rawUser);
    persistFallbackState();
    return {
      apiKey: { ...foundKey, lastUsedAt: previousLastUsedAt },
      user,
    };
  },

  async revokeApiKey(userId: string, keyId: string): Promise<boolean> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `UPDATE api_keys SET revoked_at = NOW() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
        [keyId, userId]
      );
      return (res.rowCount ?? 0) > 0;
    }
    const k = memState.apiKeys[keyId];
    if (!k || k.userId !== userId || k.revokedAt) {
      return false;
    }
    k.revokedAt = new Date().toISOString();
    persistFallbackState();
    return true;
  },

  // --------------------------------------------------------------------------
  // Credits & Activity Logs
  // --------------------------------------------------------------------------
  async deductUserCredits(params: {
    userId: string;
    apiKeyId?: string | null;
    cost: number;
    reason: string;
    requestId?: string;
    metadata?: Record<string, unknown>;
  }): Promise<DeductResult> {
    const cost = Math.max(0, Math.round(params.cost));
    const pool = await getPgPool();
    if (pool) {
      return deductPg(pool, { ...params, cost });
    }

    if (params.requestId) {
      const prior = memState.creditLedger.find((e) => e.requestId === params.requestId);
      const priorUser = prior ? await this.getUserById(prior.userId) : null;
      if (prior && priorUser) {
        return { ...deductResultFor(priorUser, true), replayed: true };
      }
    }
    const user = await this.getUserById(params.userId);
    if (!user) {
      return { allowed: false, creditsUsed: 0, creditsLimit: 0, creditsRemaining: 0 };
    }
    const bonusReady = isBonusCreditsColumnReady();
    const billed = bonusReady ? user : { ...user, bonusCredits: 0 };
    const split = splitDeduction(billed, cost);
    if (!split.allowed) {
      return deductResultFor(billed, false);
    }
    user.creditsUsed += split.included;
    if (bonusReady) {
      user.bonusCredits = Math.max(0, (user.bonusCredits ?? 0) - split.bonus);
    }
    user.overageUsed = (user.overageUsed ?? 0) + split.overage;
    const result = deductResultFor(
      bonusReady ? user : { ...user, bonusCredits: 0 },
      true,
      split.overage
    );
    const meta: Record<string, unknown> = { ...(params.metadata || {}) };
    if (split.bonus > 0) meta.bonusCredits = split.bonus;
    if (split.overage > 0) meta.overageCredits = split.overage;
    memState.creditLedger.unshift({
      id: crypto.randomUUID(),
      userId: user.id,
      apiKeyId: params.apiKeyId ?? null,
      delta: -cost,
      balanceAfter: result.creditsRemaining,
      reason: params.reason,
      requestId: params.requestId ?? null,
      metadata: meta,
      createdAt: new Date().toISOString(),
    });
    if (memState.creditLedger.length > 2000) {
      memState.creditLedger.length = 2000;
    }
    persistFallbackState();
    return result;
  },

  // --------------------------------------------------------------------------
  // Coupons
  // --------------------------------------------------------------------------
  async createCoupon(input: {
    code: string;
    credits: number;
    maxRedemptions?: number | null;
    expiresAt?: string | null;
    note?: string | null;
  }): Promise<DbCoupon> {
    const code = normalizeCouponCode(input.code);
    if (!code) throw new Error("Coupon code is required");
    const credits = Math.floor(Number(input.credits));
    if (!Number.isFinite(credits) || credits <= 0) {
      throw new Error("credits must be a positive integer");
    }
    const maxRedemptions =
      input.maxRedemptions === null || input.maxRedemptions === undefined
        ? null
        : Math.floor(Number(input.maxRedemptions));
    if (maxRedemptions !== null && (!Number.isFinite(maxRedemptions) || maxRedemptions <= 0)) {
      throw new Error("maxRedemptions must be null or a positive integer");
    }
    const expiresAt = input.expiresAt ? new Date(input.expiresAt).toISOString() : null;
    if (expiresAt && Number.isNaN(Date.parse(expiresAt))) {
      throw new Error("expiresAt must be a valid date");
    }
    const note = input.note?.trim() || null;

    const pool = await getPgPool();
    if (pool) {
      if (!(await ensureCouponSchema(pool))) {
        throw new Error("Coupons are not available yet. Run scripts/migrate.ts as the table owner.");
      }
      const res = await pool.query(
        `INSERT INTO coupons (code, credits, max_redemptions, expires_at, note)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [code, credits, maxRedemptions, expiresAt, note]
      );
      return mapRowToCoupon(res.rows[0]);
    }

    if (!couponsAvailable()) {
      throw new Error("Coupons are not available yet. Run scripts/migrate.ts as the table owner.");
    }

    const existing = Object.values(memState.coupons).find(
      (c) => c.code.toLowerCase() === code.toLowerCase()
    );
    if (existing) throw new Error(`Coupon code already exists: ${code}`);
    const coupon: DbCoupon = {
      id: crypto.randomUUID(),
      code,
      credits,
      maxRedemptions,
      redeemedCount: 0,
      expiresAt,
      active: true,
      createdAt: new Date().toISOString(),
      note,
    };
    memState.coupons[coupon.id] = coupon;
    persistFallbackState();
    return coupon;
  },

  /**
   * Atomically redeem a coupon for a user: check validity, grant bonus credits,
   * write a ledger row, and record the redemption.
   */
  async redeemCoupon(
    userId: string,
    rawCode: string
  ): Promise<
    | {
        ok: true;
        creditsGranted: number;
        bonusCredits: number;
        creditsRemaining: number;
        code: string;
      }
    | { ok: false; error: CouponRedeemError; message: string }
  > {
    const code = normalizeCouponCode(rawCode);
    if (!code) {
      return { ok: false, error: "invalid", message: "Enter a coupon code." };
    }

    const pool = await getPgPool();
    if (pool) {
      if (!(await ensureCouponSchema(pool))) {
        return {
          ok: false,
          error: "unavailable",
          message: "Coupons are not available yet.",
        };
      }
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const couponRes = await client.query(
          `SELECT * FROM coupons WHERE LOWER(code) = LOWER($1) FOR UPDATE`,
          [code]
        );
        if (couponRes.rows.length === 0) {
          await client.query("ROLLBACK");
          return { ok: false, error: "invalid", message: "That code is not valid." };
        }
        const coupon = mapRowToCoupon(couponRes.rows[0]);
        const reject = couponRejectReason(coupon);
        if (reject) {
          await client.query("ROLLBACK");
          return reject;
        }

        const userRes = await client.query(`SELECT * FROM users WHERE id = $1 FOR UPDATE`, [userId]);
        if (userRes.rows.length === 0) {
          await client.query("ROLLBACK");
          return { ok: false, error: "invalid", message: "Account not found." };
        }

        try {
          await client.query(
            `INSERT INTO coupon_redemptions (coupon_id, user_id) VALUES ($1, $2)`,
            [coupon.id, userId]
          );
        } catch (err) {
          await client.query("ROLLBACK");
          if (isUniqueViolation(err)) {
            return {
              ok: false,
              error: "already_used",
              message: "You already redeemed this code.",
            };
          }
          throw err;
        }

        const updated = await client.query(
          `UPDATE coupons SET redeemed_count = redeemed_count + 1 WHERE id = $1
           RETURNING *`,
          [coupon.id]
        );
        const afterCoupon = mapRowToCoupon(updated.rows[0]);
        if (
          afterCoupon.maxRedemptions !== null &&
          afterCoupon.redeemedCount > afterCoupon.maxRedemptions
        ) {
          await client.query("ROLLBACK");
          return {
            ok: false,
            error: "fully_redeemed",
            message: "This code has already been fully redeemed.",
          };
        }

        const userUpdated = await client.query(
          `UPDATE users SET bonus_credits = bonus_credits + $2 WHERE id = $1 RETURNING *`,
          [userId, coupon.credits]
        );
        const user = mapRowToUser(userUpdated.rows[0]);
        const rem = remainingCredits(user);
        await client.query(
          `INSERT INTO credit_ledger (user_id, delta, balance_after, reason, metadata)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            userId,
            coupon.credits,
            rem,
            `coupon:${coupon.code}`,
            JSON.stringify({ couponId: coupon.id }),
          ]
        );
        await client.query("COMMIT");
        return {
          ok: true,
          creditsGranted: coupon.credits,
          bonusCredits: user.bonusCredits,
          creditsRemaining: rem,
          code: coupon.code,
        };
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }

    if (!couponsAvailable()) {
      return {
        ok: false,
        error: "unavailable",
        message: "Coupons are not available yet.",
      };
    }

    return withMemCouponLock(() => redeemCouponMemory(userId, code));
  },

  async insertActivityLog(
    entry: Omit<DbActivityLog, "id" | "createdAt">
  ): Promise<DbActivityLog> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `INSERT INTO activity_logs (
          user_id, api_key_id, endpoint, method, target_url_or_query,
          category, status_code, credits_charged, cache_hit, cache_layer,
          latency_ms, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *`,
        [
          entry.userId,
          entry.apiKeyId,
          entry.endpoint,
          entry.method,
          entry.targetUrlOrQuery,
          entry.category,
          entry.statusCode,
          entry.creditsCharged,
          entry.cacheHit,
          entry.cacheLayer,
          entry.latencyMs,
          JSON.stringify(entry.metadata || {}),
        ]
      );
      const r = res.rows[0];
      return {
        id: String(r.id),
        userId: r.user_id ? String(r.user_id) : null,
        apiKeyId: r.api_key_id ? String(r.api_key_id) : null,
        endpoint: String(r.endpoint),
        method: String(r.method),
        targetUrlOrQuery: String(r.target_url_or_query),
        category: r.category ? String(r.category) : null,
        statusCode: Number(r.status_code),
        creditsCharged: Number(r.credits_charged),
        cacheHit: Boolean(r.cache_hit),
        cacheLayer:
          (r.cache_layer as DbActivityLog["cacheLayer"]) || "miss",
        latencyMs: Number(r.latency_ms),
        metadata:
          typeof r.metadata === "object" && r.metadata
            ? (r.metadata as Record<string, unknown>)
            : {},
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }

    const log: DbActivityLog = {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    memState.activityLogs.unshift(log);
    if (memState.activityLogs.length > 2000) {
      memState.activityLogs.length = 2000;
    }
    persistFallbackState();
    return log;
  },

  async listActivityLogs(
    userId: string,
    limit = 50,
    offset = 0
  ): Promise<DbActivityLog[]> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM activity_logs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );
      return res.rows.map((r) => ({
        id: String(r.id),
        userId: r.user_id ? String(r.user_id) : null,
        apiKeyId: r.api_key_id ? String(r.api_key_id) : null,
        endpoint: String(r.endpoint),
        method: String(r.method),
        targetUrlOrQuery: String(r.target_url_or_query),
        category: r.category ? String(r.category) : null,
        statusCode: Number(r.status_code),
        creditsCharged: Number(r.credits_charged),
        cacheHit: Boolean(r.cache_hit),
        cacheLayer:
          (r.cache_layer as DbActivityLog["cacheLayer"]) || "miss",
        latencyMs: Number(r.latency_ms),
        metadata:
          typeof r.metadata === "object" && r.metadata
            ? (r.metadata as Record<string, unknown>)
            : {},
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
    }
    return memState.activityLogs
      .filter((l) => l.userId === userId)
      .slice(offset, offset + limit);
  },

  async listCreditLedger(
    userId: string,
    limit = 50
  ): Promise<DbCreditLedgerEntry[]> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM credit_ledger
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2`,
        [userId, limit]
      );
      return res.rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        apiKeyId: r.api_key_id ? String(r.api_key_id) : null,
        delta: Number(r.delta),
        balanceAfter: Number(r.balance_after),
        reason: String(r.reason),
        requestId: r.request_id ? String(r.request_id) : null,
        metadata:
          typeof r.metadata === "object" && r.metadata
            ? (r.metadata as Record<string, unknown>)
            : {},
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
    }
    return memState.creditLedger
      .filter((c) => c.userId === userId)
      .slice(0, limit);
  },

  // --------------------------------------------------------------------------
  // L3 Shared Postgres URL & Website Cache Store
  // --------------------------------------------------------------------------
  async getCrawledPage(urlHash: string): Promise<DbCrawledPage | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM crawled_pages
         WHERE url_hash = $1 AND expires_at > NOW()
         LIMIT 1`,
        [urlHash]
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
      void pool
        .query(
          `UPDATE crawled_pages SET fetch_count = fetch_count + 1 WHERE url_hash = $1`,
          [urlHash]
        )
        .catch(() => {});
      return {
        urlHash: String(r.url_hash),
        normalizedUrl: String(r.normalized_url),
        domain: String(r.domain),
        title: String(r.title || ""),
        markdown: String(r.markdown || ""),
        links: Array.isArray(r.links) ? r.links.map(String) : [],
        structuredData:
          typeof r.structured_data === "object" && r.structured_data
            ? (r.structured_data as Record<string, unknown>)
            : null,
        statusCode: Number(r.status_code ?? 200),
        contentHash: String(r.content_hash || ""),
        etag: r.etag ? String(r.etag) : undefined,
        lastModified: r.last_modified ? String(r.last_modified) : undefined,
        retainImages: String(r.retain_images || "false"),
        fetchCount: Number(r.fetch_count ?? 1) + 1,
        crawledAt: new Date(String(r.crawled_at)).toISOString(),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
      };
    }

    const page = memState.crawledPages[urlHash];
    if (!page) {
      return null;
    }
    if (new Date(page.expiresAt).getTime() <= Date.now()) {
      delete memState.crawledPages[urlHash];
      return null;
    }
    page.fetchCount += 1;
    return page;
  },

  async upsertCrawledPage(page: DbCrawledPage): Promise<void> {
    const pool = await getPgPool();
    if (pool) {
      await pool.query(
        `INSERT INTO crawled_pages (
          url_hash, normalized_url, domain, title, markdown, links,
          structured_data, status_code, content_hash, etag, last_modified,
          retain_images, fetch_count, crawled_at, expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 1, $13, $14)
        ON CONFLICT (url_hash) DO UPDATE SET
          title = EXCLUDED.title,
          markdown = EXCLUDED.markdown,
          links = EXCLUDED.links,
          structured_data = COALESCE(EXCLUDED.structured_data, crawled_pages.structured_data),
          status_code = EXCLUDED.status_code,
          content_hash = EXCLUDED.content_hash,
          etag = EXCLUDED.etag,
          last_modified = EXCLUDED.last_modified,
          fetch_count = crawled_pages.fetch_count + 1,
          crawled_at = EXCLUDED.crawled_at,
          expires_at = EXCLUDED.expires_at`,
        [
          page.urlHash,
          page.normalizedUrl,
          page.domain,
          page.title,
          page.markdown,
          JSON.stringify(page.links || []),
          page.structuredData ? JSON.stringify(page.structuredData) : null,
          page.statusCode,
          page.contentHash,
          page.etag ?? null,
          page.lastModified ?? null,
          page.retainImages,
          page.crawledAt,
          page.expiresAt,
        ]
      );
      return;
    }
    const existing = memState.crawledPages[page.urlHash];
    memState.crawledPages[page.urlHash] = {
      ...page,
      structuredData: page.structuredData ?? existing?.structuredData ?? null,
      fetchCount: (existing?.fetchCount ?? 0) + 1,
    };
    persistFallbackState();
  },

  async listCrawledPagesByDomain(
    domain: string,
    limit = 50
  ): Promise<DbCrawledPage[]> {
    const cleanDomain = domain.trim().toLowerCase().replace(/^www\./, "");
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM crawled_pages
         WHERE (domain = $1 OR domain LIKE $2) AND expires_at > NOW()
         ORDER BY crawled_at DESC
         LIMIT $3`,
        [cleanDomain, `%.${cleanDomain}`, limit]
      );
      return res.rows.map((r) => ({
        urlHash: String(r.url_hash),
        normalizedUrl: String(r.normalized_url),
        domain: String(r.domain),
        title: String(r.title || ""),
        markdown: String(r.markdown || ""),
        links: Array.isArray(r.links) ? r.links.map(String) : [],
        structuredData:
          typeof r.structured_data === "object" && r.structured_data
            ? (r.structured_data as Record<string, unknown>)
            : null,
        statusCode: Number(r.status_code ?? 200),
        contentHash: String(r.content_hash || ""),
        etag: r.etag ? String(r.etag) : undefined,
        lastModified: r.last_modified ? String(r.last_modified) : undefined,
        retainImages: String(r.retain_images || "false"),
        fetchCount: Number(r.fetch_count ?? 1),
        crawledAt: new Date(String(r.crawled_at)).toISOString(),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
      }));
    }
    const now = Date.now();
    return Object.values(memState.crawledPages)
      .filter(
        (p) =>
          (p.domain === cleanDomain || p.domain.endsWith(`.${cleanDomain}`)) &&
          new Date(p.expiresAt).getTime() > now
      )
      .slice(0, limit);
  },

  async getCrawledSite(cacheKeyHash: string): Promise<DbCrawledSite | null> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `SELECT * FROM crawled_sites
         WHERE cache_key_hash = $1 AND expires_at > NOW()
         LIMIT 1`,
        [cacheKeyHash]
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
      return {
        cacheKeyHash: String(r.cache_key_hash),
        rootUrl: String(r.root_url),
        domain: String(r.domain),
        links: Array.isArray(r.links) ? r.links.map(String) : [],
        source: String(r.source || "sitemap"),
        pagesCrawled: Number(r.pages_crawled ?? 0),
        crawledAt: new Date(String(r.crawled_at)).toISOString(),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
      };
    }
    const site = memState.crawledSites[cacheKeyHash];
    if (!site) {
      return null;
    }
    if (new Date(site.expiresAt).getTime() <= Date.now()) {
      delete memState.crawledSites[cacheKeyHash];
      return null;
    }
    return site;
  },

  async upsertCrawledSite(site: DbCrawledSite): Promise<void> {
    const pool = await getPgPool();
    if (pool) {
      await pool.query(
        `INSERT INTO crawled_sites (
          cache_key_hash, root_url, domain, links, source, pages_crawled, crawled_at, expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (cache_key_hash) DO UPDATE SET
          links = EXCLUDED.links,
          source = EXCLUDED.source,
          pages_crawled = EXCLUDED.pages_crawled,
          crawled_at = EXCLUDED.crawled_at,
          expires_at = EXCLUDED.expires_at`,
        [
          site.cacheKeyHash,
          site.rootUrl,
          site.domain,
          JSON.stringify(site.links || []),
          site.source,
          site.pagesCrawled,
          site.crawledAt,
          site.expiresAt,
        ]
      );
      return;
    }
    memState.crawledSites[site.cacheKeyHash] = site;
    persistFallbackState();
  },

  // --------------------------------------------------------------------------
  // Web Monitors ("Monitor the web" Playground feature)
  // --------------------------------------------------------------------------
  async createWebMonitor(params: {
    userId: string;
    name?: string | null;
    mode?: "page" | "urls" | "site";
    url: string;
    urls?: string[];
    maxPages?: number;
    watchFor?: string | null;
    condition?: Record<string, unknown> | null;
    notifyEmail?: string | null;
    intervalMinutes?: number;
    webhookUrl?: string | null;
    initialContentHash?: string | null;
    lastTitle?: string | null;
    lastSnapshot?: string | null;
    lastDiffSummary?: string | null;
    lastConditionMet?: boolean | null;
    lastNotificationStatus?: string | null;
    targetSnapshots?: DbMonitorTargetSnapshot[];
    changeCount?: number;
    lastChangeDetectedAt?: string | null;
  }): Promise<DbWebMonitor> {
    const pool = await getPgPool();
    const interval = Math.max(5, params.intervalMinutes ?? 60);
    const mode = params.mode || "page";
    const urls =
      params.urls && params.urls.length > 0 ? params.urls : [params.url];
    const maxPages = Math.min(25, Math.max(1, params.maxPages ?? 5));
    const targetSnapshots = params.targetSnapshots ?? [];
    const changeCount = params.changeCount ?? 0;

    if (pool) {
      const hasCols = await ensureMonitorColumns(pool);
      const packedHash = encodeMonitorHashState(params.initialContentHash, {
        name: params.name ?? null,
        mode,
        urls,
        maxPages,
        watchFor: params.watchFor ?? null,
        condition: params.condition ?? null,
        notifyEmail: params.notifyEmail ?? null,
        lastTitle: params.lastTitle ?? null,
        lastSnapshot: params.lastSnapshot ?? null,
        lastDiffSummary: params.lastDiffSummary ?? null,
        lastConditionMet: params.lastConditionMet ?? null,
        lastNotificationStatus: params.lastNotificationStatus ?? null,
        targetSnapshots,
        changeCount,
      });

      if (hasCols) {
        const res = await pool.query(
          `INSERT INTO web_monitors (
             user_id, name, mode, url, urls, max_pages, watch_for, condition,
             notify_email, interval_minutes, last_content_hash, last_title,
             last_snapshot, last_diff_summary, last_condition_met,
             last_notification_status, target_snapshots, change_count,
             last_checked_at, last_change_detected_at, webhook_url, status
           )
           VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8,
             $9, $10, $11, $12,
             $13, $14, $15,
             $16, $17::jsonb, $18,
             NOW(), $19, $20, 'active'
           )
           RETURNING *`,
          [
            params.userId,
            params.name ?? null,
            mode,
            params.url,
            urls,
            maxPages,
            params.watchFor ?? null,
            params.condition ? JSON.stringify(params.condition) : null,
            params.notifyEmail ?? null,
            interval,
            params.initialContentHash ?? null,
            params.lastTitle ?? null,
            params.lastSnapshot ?? null,
            params.lastDiffSummary ?? null,
            params.lastConditionMet ?? null,
            params.lastNotificationStatus ?? null,
            JSON.stringify(targetSnapshots),
            changeCount,
            params.lastChangeDetectedAt ?? null,
            params.webhookUrl ?? null,
          ]
        );
        return mapRowToWebMonitor(res.rows[0]);
      }

      const res = await pool.query(
        `INSERT INTO web_monitors (
           user_id, url, interval_minutes, last_content_hash,
           last_checked_at, last_change_detected_at, webhook_url, status
         )
         VALUES ($1, $2, $3, $4, NOW(), $5, $6, 'active')
         RETURNING *`,
        [
          params.userId,
          params.url,
          interval,
          packedHash,
          params.lastChangeDetectedAt ?? null,
          params.webhookUrl ?? null,
        ]
      );
      return mapRowToWebMonitor(res.rows[0]);
    }
    const nowIso = new Date().toISOString();
    const monitor: DbWebMonitor = {
      id: crypto.randomUUID(),
      userId: params.userId,
      name: params.name ?? null,
      mode,
      url: params.url,
      urls,
      maxPages,
      watchFor: params.watchFor ?? null,
      condition: params.condition ?? null,
      notifyEmail: params.notifyEmail ?? null,
      intervalMinutes: interval,
      lastContentHash: params.initialContentHash ?? null,
      lastTitle: params.lastTitle ?? null,
      lastSnapshot: params.lastSnapshot ?? null,
      lastDiffSummary: params.lastDiffSummary ?? null,
      lastConditionMet: params.lastConditionMet ?? null,
      lastNotificationStatus: params.lastNotificationStatus ?? null,
      targetSnapshots,
      changeCount,
      lastCheckedAt: nowIso,
      lastChangeDetectedAt: params.lastChangeDetectedAt ?? null,
      webhookUrl: params.webhookUrl ?? null,
      status: "active",
      createdAt: nowIso,
    };
    memState.webMonitors[monitor.id] = monitor;
    persistFallbackState();
    return monitor;
  },

  async listWebMonitors(userId: string): Promise<DbWebMonitor[]> {
    const pool = await getPgPool();
    if (pool) {
      await ensureMonitorColumns(pool);
      const res = await pool.query(
        `SELECT * FROM web_monitors WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
      );
      return res.rows.map(mapRowToWebMonitor);
    }
    return Object.values(memState.webMonitors)
      .filter((m) => m.userId === userId)
      .map(normalizeMemMonitor)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getWebMonitor(userId: string, monitorId: string): Promise<DbWebMonitor | null> {
    const pool = await getPgPool();
    if (pool) {
      await ensureMonitorColumns(pool);
      const res = await pool.query(
        `SELECT * FROM web_monitors WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [monitorId, userId]
      );
      return res.rows[0] ? mapRowToWebMonitor(res.rows[0]) : null;
    }
    const m = memState.webMonitors[monitorId];
    if (!m || m.userId !== userId) return null;
    return normalizeMemMonitor(m);
  },

  async updateWebMonitor(
    userId: string,
    monitorId: string,
    patch: {
      name?: string | null;
      status?: "active" | "paused";
      watchFor?: string | null;
      condition?: Record<string, unknown> | null;
      notifyEmail?: string | null;
      webhookUrl?: string | null;
      intervalMinutes?: number;
      urls?: string[];
      maxPages?: number;
    }
  ): Promise<DbWebMonitor | null> {
    const existing = await this.getWebMonitor(userId, monitorId);
    if (!existing) return null;

    const nextName = patch.name !== undefined ? patch.name : existing.name;
    const nextStatus = patch.status !== undefined ? patch.status : existing.status;
    const nextWatchFor = patch.watchFor !== undefined ? patch.watchFor : existing.watchFor;
    const nextCondition = patch.condition !== undefined ? patch.condition : existing.condition;
    const nextNotifyEmail = patch.notifyEmail !== undefined ? patch.notifyEmail : existing.notifyEmail;
    const nextWebhookUrl = patch.webhookUrl !== undefined ? patch.webhookUrl : existing.webhookUrl;
    const nextInterval =
      patch.intervalMinutes !== undefined
        ? Math.max(5, patch.intervalMinutes)
        : existing.intervalMinutes;
    const nextUrls = patch.urls !== undefined ? patch.urls : existing.urls;
    const nextMaxPages =
      patch.maxPages !== undefined
        ? Math.min(25, Math.max(1, patch.maxPages))
        : existing.maxPages;

    const pool = await getPgPool();
    if (pool) {
      const hasCols = await ensureMonitorColumns(pool);
      if (hasCols) {
        const res = await pool.query(
          `UPDATE web_monitors
           SET name = $3,
               status = $4,
               watch_for = $5,
               condition = $6,
               notify_email = $7,
               webhook_url = $8,
               interval_minutes = $9,
               urls = $10,
               max_pages = $11
           WHERE id = $1 AND user_id = $2
           RETURNING *`,
          [
            monitorId,
            userId,
            nextName,
            nextStatus,
            nextWatchFor,
            nextCondition ? JSON.stringify(nextCondition) : null,
            nextNotifyEmail,
            nextWebhookUrl,
            nextInterval,
            nextUrls,
            nextMaxPages,
          ]
        );
        return res.rows[0] ? mapRowToWebMonitor(res.rows[0]) : null;
      }

      const packedHash = encodeMonitorHashState(existing.lastContentHash, {
        name: nextName,
        mode: existing.mode,
        urls: nextUrls,
        maxPages: nextMaxPages,
        watchFor: nextWatchFor,
        condition: nextCondition,
        notifyEmail: nextNotifyEmail,
        lastTitle: existing.lastTitle,
        lastSnapshot: existing.lastSnapshot,
        lastDiffSummary: existing.lastDiffSummary,
        lastConditionMet: existing.lastConditionMet,
        lastNotificationStatus: existing.lastNotificationStatus,
        targetSnapshots: existing.targetSnapshots,
        changeCount: existing.changeCount,
      });
      const res = await pool.query(
        `UPDATE web_monitors
         SET status = $3,
             webhook_url = $4,
             interval_minutes = $5,
             last_content_hash = $6
         WHERE id = $1 AND user_id = $2
         RETURNING *`,
        [monitorId, userId, nextStatus, nextWebhookUrl, nextInterval, packedHash]
      );
      return res.rows[0] ? mapRowToWebMonitor(res.rows[0]) : null;
    }

    const updated: DbWebMonitor = {
      ...existing,
      name: nextName,
      status: nextStatus,
      watchFor: nextWatchFor,
      condition: nextCondition,
      notifyEmail: nextNotifyEmail,
      webhookUrl: nextWebhookUrl,
      intervalMinutes: nextInterval,
      urls: nextUrls,
      maxPages: nextMaxPages,
    };
    memState.webMonitors[monitorId] = updated;
    persistFallbackState();
    return updated;
  },

  async recordWebMonitorCheck(
    monitorId: string,
    update: {
      urls?: string[];
      contentHash: string;
      title: string;
      snapshot: string;
      diffSummary: string;
      conditionMet: boolean | null;
      triggered: boolean;
      notificationStatus?: string | null;
      targetSnapshots: DbMonitorTargetSnapshot[];
      checkedAt?: string;
    }
  ): Promise<DbWebMonitor | null> {
    const checkedAt = update.checkedAt || new Date().toISOString();
    const pool = await getPgPool();
    if (pool) {
      const hasCols = await ensureMonitorColumns(pool);
      if (hasCols) {
        const res = await pool.query(
          `UPDATE web_monitors
           SET urls = COALESCE($2, urls),
               last_content_hash = $3,
               last_title = $4,
               last_snapshot = $5,
               last_diff_summary = $6,
               last_condition_met = $7,
               last_notification_status = COALESCE($8, last_notification_status),
               target_snapshots = $9::jsonb,
               change_count = CASE WHEN $10 THEN COALESCE(change_count, 0) + 1 ELSE COALESCE(change_count, 0) END,
               last_checked_at = $11,
               last_change_detected_at = CASE WHEN $10 THEN $11 ELSE last_change_detected_at END
           WHERE id = $1
           RETURNING *`,
          [
            monitorId,
            update.urls ?? null,
            update.contentHash,
            update.title,
            update.snapshot,
            update.diffSummary,
            update.conditionMet,
            update.notificationStatus ?? null,
            JSON.stringify(update.targetSnapshots),
            update.triggered,
            checkedAt,
          ]
        );
        return res.rows[0] ? mapRowToWebMonitor(res.rows[0]) : null;
      }

      const curRes = await pool.query(`SELECT * FROM web_monitors WHERE id = $1 LIMIT 1`, [monitorId]);
      if (!curRes.rows[0]) return null;
      const cur = mapRowToWebMonitor(curRes.rows[0]);
      const packedHash = encodeMonitorHashState(update.contentHash, {
        name: cur.name,
        mode: cur.mode,
        urls: update.urls ?? cur.urls,
        maxPages: cur.maxPages,
        watchFor: cur.watchFor,
        condition: cur.condition,
        notifyEmail: cur.notifyEmail,
        lastTitle: update.title,
        lastSnapshot: update.snapshot,
        lastDiffSummary: update.diffSummary,
        lastConditionMet: update.conditionMet,
        lastNotificationStatus:
          update.notificationStatus !== undefined && update.notificationStatus !== null
            ? update.notificationStatus
            : cur.lastNotificationStatus,
        targetSnapshots: update.targetSnapshots,
        changeCount: cur.changeCount + (update.triggered ? 1 : 0),
      });
      const res = await pool.query(
        `UPDATE web_monitors
         SET last_content_hash = $2,
             last_checked_at = $3,
             last_change_detected_at = CASE WHEN $4 THEN $3 ELSE last_change_detected_at END
         WHERE id = $1
         RETURNING *`,
        [monitorId, packedHash, checkedAt, update.triggered]
      );
      return res.rows[0] ? mapRowToWebMonitor(res.rows[0]) : null;
    }

    const raw = memState.webMonitors[monitorId];
    if (!raw) return null;
    const existing = normalizeMemMonitor(raw);
    const updated: DbWebMonitor = {
      ...existing,
      urls: update.urls ?? existing.urls,
      lastContentHash: update.contentHash,
      lastTitle: update.title,
      lastSnapshot: update.snapshot,
      lastDiffSummary: update.diffSummary,
      lastConditionMet: update.conditionMet,
      lastNotificationStatus:
        update.notificationStatus !== undefined && update.notificationStatus !== null
          ? update.notificationStatus
          : existing.lastNotificationStatus,
      targetSnapshots: update.targetSnapshots,
      changeCount: existing.changeCount + (update.triggered ? 1 : 0),
      lastCheckedAt: checkedAt,
      lastChangeDetectedAt: update.triggered ? checkedAt : existing.lastChangeDetectedAt,
    };
    memState.webMonitors[monitorId] = updated;
    persistFallbackState();
    return updated;
  },

  async listDueWebMonitors(limit = 20): Promise<DbWebMonitor[]> {
    const pool = await getPgPool();
    if (pool) {
      await ensureMonitorColumns(pool);
      const res = await pool.query(
        `SELECT * FROM web_monitors
         WHERE status = 'active'
           AND (
             last_checked_at IS NULL
             OR last_checked_at + (interval_minutes * INTERVAL '1 minute') <= NOW()
           )
         ORDER BY last_checked_at ASC NULLS FIRST
         LIMIT $1`,
        [limit]
      );
      return res.rows.map(mapRowToWebMonitor);
    }

    const nowMs = Date.now();
    return Object.values(memState.webMonitors)
      .map(normalizeMemMonitor)
      .filter((m) => {
        if (m.status !== "active") return false;
        if (!m.lastCheckedAt) return true;
        const nextDueMs = Date.parse(m.lastCheckedAt) + m.intervalMinutes * 60_000;
        return nextDueMs <= nowMs;
      })
      .sort((a, b) => (a.lastCheckedAt || "").localeCompare(b.lastCheckedAt || ""))
      .slice(0, limit);
  },

  async deleteWebMonitor(userId: string, monitorId: string): Promise<boolean> {
    const pool = await getPgPool();
    if (pool) {
      const res = await pool.query(
        `DELETE FROM web_monitors WHERE id = $1 AND user_id = $2`,
        [monitorId, userId]
      );
      return (res.rowCount ?? 0) > 0;
    }
    const m = memState.webMonitors[monitorId];
    if (!m || m.userId !== userId) {
      return false;
    }
    delete memState.webMonitors[monitorId];
    persistFallbackState();
    return true;
  },
};

// Register the cloud Postgres L3 cache & CVE store into the `webcrawl` npm engine package
import { registerExternalCacheDb } from "webcrawl/engine/cache.js";
import { registerExternalCveDb } from "webcrawl/extract/cve-cache.js";
import { CVE_SCHEMA_SQL } from "./schema.js";

registerExternalCacheDb(db as unknown as Parameters<typeof registerExternalCacheDb>[0]);
registerExternalCveDb({ getPgPool, CVE_SCHEMA_SQL });
