-- WebCrawl Postgres & Supabase Schema
-- Compatible with local Docker Postgres 16+ and Supabase Postgres (Supavisor)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users table (1,000 monthly credits default)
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

-- 2. Email OTP verification codes (6-digit code hashed with SHA-256)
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

-- 3. User sessions (HTTP-only cookie / Bearer session token)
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

-- 4. API Keys (wc_live_<random>)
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

-- 5. Credit Ledger (audit trail of 1,000 monthly grants, page crawls, and structured extractions)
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
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_request_id ON credit_ledger (request_id) WHERE request_id IS NOT NULL;

-- 6. Activity Logs (real-time Playground & API usage inspection)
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

-- 7. Shared Crawled Pages Store (L3 Postgres URL cache to avoid re-crawling same URL across users)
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

-- 8. Shared Crawled Sites Store (L3 Postgres website map & multi-page crawl store)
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

-- 9. Web Monitors ("Monitor the web" Playground feature)
CREATE TABLE IF NOT EXISTS web_monitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  interval_minutes INTEGER NOT NULL DEFAULT 60,
  last_content_hash TEXT,
  last_checked_at TIMESTAMPTZ,
  last_change_detected_at TIMESTAMPTZ,
  webhook_url TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_web_monitors_user_id ON web_monitors (user_id, created_at DESC);

-- 10. OAuth 2.1 for the hosted MCP server (/mcp). Opaque tokens, stored as SHA-256 hashes.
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

-- 11. Coupon codes (bonus credits that survive free monthly resets)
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
