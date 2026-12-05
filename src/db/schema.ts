export const INIT_SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  credits_limit INTEGER NOT NULL DEFAULT 1000,
  credits_used INTEGER NOT NULL DEFAULT 0,
  bonus_credits INTEGER NOT NULL DEFAULT 0,
  billing_cycle_anchor TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  webhook_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_codes_email_active ON otp_codes (LOWER(email), created_at DESC);

CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  user_agent TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);

CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Default API Key',
  key_prefix TEXT NOT NULL,
  key_hash TEXT UNIQUE NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT ARRAY['search', 'scrape', 'crawl', 'extract', 'interact', 'parse', 'monitor'],
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys (user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key_hash ON api_keys (key_hash);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  request_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_created ON credit_ledger (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
  endpoint TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'POST',
  target_url_or_query TEXT NOT NULL,
  category TEXT,
  status_code INTEGER NOT NULL DEFAULT 200,
  credits_charged INTEGER NOT NULL DEFAULT 1,
  cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
  cache_layer TEXT NOT NULL DEFAULT 'miss',
  latency_ms INTEGER NOT NULL DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user_created ON activity_logs (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS crawled_pages (
  url_hash TEXT PRIMARY KEY,
  normalized_url TEXT NOT NULL,
  domain TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  markdown TEXT NOT NULL DEFAULT '',
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  structured_data JSONB,
  status_code INTEGER NOT NULL DEFAULT 200,
  content_hash TEXT NOT NULL DEFAULT '',
  etag TEXT,
  last_modified TEXT,
  retain_images TEXT NOT NULL DEFAULT 'false',
  fetch_count INTEGER NOT NULL DEFAULT 1,
  crawled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crawled_pages_domain ON crawled_pages (domain, crawled_at DESC);
CREATE INDEX IF NOT EXISTS idx_crawled_pages_expires ON crawled_pages (expires_at);

CREATE TABLE IF NOT EXISTS crawled_sites (
  cache_key_hash TEXT PRIMARY KEY,
  root_url TEXT NOT NULL,
  domain TEXT NOT NULL,
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  source TEXT NOT NULL DEFAULT 'sitemap',
  pages_crawled INTEGER NOT NULL DEFAULT 0,
  crawled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crawled_sites_domain ON crawled_sites (domain, crawled_at DESC);
CREATE INDEX IF NOT EXISTS idx_crawled_sites_expires ON crawled_sites (expires_at);

CREATE TABLE IF NOT EXISTS web_monitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT,
  mode TEXT NOT NULL DEFAULT 'page',
  url TEXT NOT NULL,
  urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  max_pages INTEGER NOT NULL DEFAULT 5,
  watch_for TEXT,
  condition JSONB,
  notify_email TEXT,
  interval_minutes INTEGER NOT NULL DEFAULT 60,
  last_content_hash TEXT,
  last_title TEXT,
  last_snapshot TEXT,
  last_diff_summary TEXT,
  last_condition_met BOOLEAN,
  last_notification_status TEXT,
  target_snapshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  change_count INTEGER NOT NULL DEFAULT 0,
  last_checked_at TIMESTAMPTZ,
  last_change_detected_at TIMESTAMPTZ,
  webhook_url TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Stealth session reuse (webcrawl engine): warm sandbox handles + solved
-- cookie/UA pairs, plus the JS-challenge memo. Rows expire; readers filter.
CREATE TABLE IF NOT EXISTS stealth_sessions (
  domain TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  cookie_header TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  challenged_until TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_stealth_sessions_expires ON stealth_sessions (expires_at);

CREATE TABLE IF NOT EXISTS coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  credits INTEGER NOT NULL CHECK (credits > 0),
  max_redemptions INTEGER CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  redeemed_count INTEGER NOT NULL DEFAULT 0 CHECK (redeemed_count >= 0),
  expires_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_coupons_code_lower ON coupons (LOWER(code));

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coupon_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user ON coupon_redemptions (user_id, redeemed_at DESC);
`;

/**
 * Stealth session reuse (webcrawl engine): warm sandbox handles + solved
 * cookie/UA pairs, plus the JS-challenge memo. Applied lazily because
 * existing databases skip INIT_SCHEMA_SQL; also part of scripts/migrate.ts.
 */
export const STEALTH_SESSION_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS stealth_sessions (
  domain TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  cookie_header TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  challenged_until TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_stealth_sessions_expires ON stealth_sessions (expires_at);
`;

/**
 * One ledger row per caller-supplied request id, so a retried charge
 * (e.g. a workflow step replay) cannot bill twice. Applied lazily because
 * existing databases skip INIT_SCHEMA_SQL.
 */
export const LEDGER_IDEMPOTENCY_SQL = `
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_request_id
  ON credit_ledger (request_id) WHERE request_id IS NOT NULL;
`;

/**
 * Stripe subscription state on users plus a processed-event log so webhook
 * retries are no-ops. Applied lazily (idempotent) because existing databases
 * skip INIT_SCHEMA_SQL.
 */
export const BILLING_SCHEMA_SQL = `
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_status TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pro_tier TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS overage_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS overage_cap INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bonus_credits INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_stripe_customer
  ON users (stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One row per billing email actually sent, so retries and repeat triggers
-- (webhook redelivery, every overage request, daily cron) send it once.
CREATE TABLE IF NOT EXISTS billing_emails (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  dedupe_key TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, kind, dedupe_key)
);
`;

/**
 * Coupon codes that grant bonus credits (survive free monthly resets).
 * Applied lazily / via scripts/migrate.ts because existing databases skip INIT_SCHEMA_SQL.
 */
export const COUPON_SCHEMA_SQL = `
ALTER TABLE users ADD COLUMN IF NOT EXISTS bonus_credits INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  credits INTEGER NOT NULL CHECK (credits > 0),
  max_redemptions INTEGER CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  redeemed_count INTEGER NOT NULL DEFAULT 0 CHECK (redeemed_count >= 0),
  expires_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_coupons_code_lower ON coupons (LOWER(code));

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coupon_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user ON coupon_redemptions (user_id, redeemed_at DESC);
`;

/**
 * Read-through cache of CVE records for the `security` search category. Rows are
 * written as searches resolve CVEs from NVD/OSV (published >= CVE_STORE_SINCE).
 * `record` is the full merged CveRecord; the other columns exist for lookup,
 * ranking and freshness. Applied lazily by `src/db/cves.ts`.
 */
export const CVE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS cves (
  id TEXT PRIMARY KEY,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  title TEXT,
  summary TEXT NOT NULL DEFAULT '',
  severity TEXT,
  cvss_score REAL,
  products TEXT NOT NULL DEFAULT '',
  kev BOOLEAN NOT NULL DEFAULT false,
  published TIMESTAMPTZ,
  modified TIMESTAMPTZ,
  record JSONB NOT NULL,
  search tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', id || ' ' || coalesce(title, '') || ' ' || products || ' ' || summary) ||
    to_tsvector('english', coalesce(title, '') || ' ' || summary)
  ) STORED,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hits INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_cves_search ON cves USING GIN (search);
CREATE INDEX IF NOT EXISTS idx_cves_aliases ON cves USING GIN (aliases);
CREATE INDEX IF NOT EXISTS idx_cves_published ON cves (published DESC);

CREATE TABLE IF NOT EXISTS cve_queries (
  keyword TEXT PRIMARY KEY,
  ids TEXT[] NOT NULL DEFAULT '{}',
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

/**
 * OAuth 2.1 tables for the hosted MCP server. Created lazily (idempotent) by
 * `ensureOauthTables` because existing databases skip INIT_SCHEMA_SQL.
 */
export const OAUTH_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS oauth_clients (
  client_id TEXT PRIMARY KEY,
  client_name TEXT,
  redirect_uris TEXT[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oauth_codes (
  code_hash TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  redirect_uri TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  scopes TEXT[] NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  scopes TEXT[] NOT NULL,
  access_hash TEXT UNIQUE NOT NULL,
  access_expires_at TIMESTAMPTZ NOT NULL,
  refresh_hash TEXT UNIQUE NOT NULL,
  previous_refresh_hash TEXT,
  refresh_expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_oauth_tokens_user ON oauth_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_oauth_tokens_prev_refresh ON oauth_tokens (previous_refresh_hash);
`;

export interface DbOauthClient {
  clientId: string;
  clientName: string | null;
  redirectUris: string[];
  createdAt: string;
}

export interface DbOauthCode {
  codeHash: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  expiresAt: string;
}

/** One authorization grant: the current access + refresh token pair for a user and client. */
export interface DbOauthGrant {
  id: string;
  userId: string;
  clientId: string;
  scopes: string[];
  accessHash: string;
  accessExpiresAt: string;
  refreshHash: string;
  previousRefreshHash: string | null;
  refreshExpiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface DbUser {
  id: string;
  email: string;
  name: string | null;
  plan: "free" | "pro" | "enterprise";
  creditsLimit: number;
  creditsUsed: number;
  /** Promo / coupon balance; not cleared by the free monthly reset. */
  bonusCredits: number;
  billingCycleAnchor: string;
  webhookUrl: string | null;
  createdAt: string;
  lastLoginAt: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string | null;
  /** Pro tier id (pro_20 … pro_500) while on Pro. */
  proTier: string | null;
  currentPeriodEnd: string | null;
  /** Credits used beyond the monthly allowance this period (billed as overage). */
  overageUsed: number;
  /** null = default cap (2x included credits); 0 = overage off. */
  overageCap: number | null;
}

export interface DbCoupon {
  id: string;
  code: string;
  credits: number;
  maxRedemptions: number | null;
  redeemedCount: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
  note: string | null;
}

export interface DbCouponRedemption {
  id: string;
  couponId: string;
  userId: string;
  redeemedAt: string;
}

export interface DbOtpCode {
  id: string;
  email: string;
  codeHash: string;
  attempts: number;
  expiresAt: string;
  consumedAt: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface DbUserSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface DbApiKey {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: string[];
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface DbCreditLedgerEntry {
  id: string;
  userId: string;
  apiKeyId: string | null;
  delta: number;
  balanceAfter: number;
  reason: string;
  requestId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DbActivityLog {
  id: string;
  userId: string | null;
  apiKeyId: string | null;
  endpoint: string;
  method: string;
  targetUrlOrQuery: string;
  category: string | null;
  statusCode: number;
  creditsCharged: number;
  cacheHit: boolean;
  cacheLayer: "memory" | "disk" | "postgres" | "miss";
  latencyMs: number;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DbCrawledPage {
  urlHash: string;
  normalizedUrl: string;
  domain: string;
  title: string;
  markdown: string;
  links: string[];
  structuredData?: Record<string, unknown> | null;
  statusCode: number;
  contentHash: string;
  etag?: string;
  lastModified?: string;
  retainImages: string;
  fetchCount: number;
  crawledAt: string;
  expiresAt: string;
}

export interface DbCrawledSite {
  cacheKeyHash: string;
  rootUrl: string;
  domain: string;
  links: string[];
  source: string;
  pagesCrawled: number;
  crawledAt: string;
  expiresAt: string;
}

export interface DbMonitorTargetSnapshot {
  url: string;
  title: string;
  contentHash: string;
  excerpt: string;
  price?: number | null;
  statusCode?: number;
  changed?: boolean;
  added?: boolean;
  removed?: boolean;
  diffSummary?: string;
  conditionMatched?: boolean;
  conditionSummary?: string;
  checkedAt: string;
}

export interface DbWebMonitor {
  id: string;
  userId: string;
  name: string | null;
  mode: "page" | "urls" | "site";
  url: string;
  urls: string[];
  maxPages: number;
  watchFor: string | null;
  condition: Record<string, unknown> | null;
  notifyEmail: string | null;
  intervalMinutes: number;
  lastContentHash: string | null;
  lastTitle: string | null;
  lastSnapshot: string | null;
  lastDiffSummary: string | null;
  lastConditionMet: boolean | null;
  lastNotificationStatus: string | null;
  targetSnapshots: DbMonitorTargetSnapshot[];
  changeCount: number;
  lastCheckedAt: string | null;
  lastChangeDetectedAt: string | null;
  webhookUrl: string | null;
  status: "active" | "paused";
  createdAt: string;
}

export const MONITOR_SCHEMA_SQL = `
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'page';
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS max_pages INTEGER NOT NULL DEFAULT 5;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS watch_for TEXT;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS condition JSONB;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS notify_email TEXT;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS last_title TEXT;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS last_snapshot TEXT;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS last_diff_summary TEXT;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS last_condition_met BOOLEAN;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS last_notification_status TEXT;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS target_snapshots JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE web_monitors ADD COLUMN IF NOT EXISTS change_count INTEGER NOT NULL DEFAULT 0;
`;
