import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import {
  INIT_SCHEMA_SQL,
  LEDGER_IDEMPOTENCY_SQL,
  OAUTH_SCHEMA_SQL,
  type DbActivityLog,
  type DbApiKey,
  type DbCrawledPage,
  type DbCrawledSite,
  type DbCreditLedgerEntry,
  type DbOauthClient,
  type DbOauthCode,
  type DbOauthGrant,
  type DbOtpCode,
  type DbUser,
  type DbUserSession,
  type DbWebMonitor,
} from "./schema.js";

const { Pool } = pg;

export * from "./schema.js";

export const DEFAULT_MONTHLY_CREDITS = 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const FALLBACK_STORE_PATH = "/tmp/webcrawl-db-fallback-v1.json";

let pgPool: pg.Pool | null = null;
let schemaInitialized = false;
let pgHealthy: boolean | null = null;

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
  if (!schemaInitialized) {
    try {
      await pgPool.query("SELECT 1 FROM users LIMIT 1");
      schemaInitialized = true;
      pgHealthy = true;
    } catch {
      try {
        await pgPool.query(INIT_SCHEMA_SQL);
        schemaInitialized = true;
        pgHealthy = true;
      } catch {
        pgHealthy = false;
        return null;
      }
    }
  }
  return pgPool;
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
}

const memState: FallbackState = loadFallbackState();

function loadFallbackState(): FallbackState {
  try {
    if (fs.existsSync(FALLBACK_STORE_PATH)) {
      const raw = fs.readFileSync(FALLBACK_STORE_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<FallbackState>;
      return {
        users: parsed.users || {},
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
    billingCycleAnchor: new Date(
      String(row.billing_cycle_anchor || Date.now())
    ).toISOString(),
    webhookUrl: row.webhook_url ? String(row.webhook_url) : null,
    createdAt: new Date(String(row.created_at || Date.now())).toISOString(),
    lastLoginAt: new Date(
      String(row.last_login_at || Date.now())
    ).toISOString(),
  };
}

let oauthTablesReady = false;
let ledgerIdempotencyReady = false;

async function ensureLedgerIdempotency(pool: pg.Pool): Promise<void> {
  if (ledgerIdempotencyReady) return;
  // Best effort: if the index can't be built (e.g. legacy duplicate ids), the
  // advisory lock + lookup in deductOncePg still prevents double charges.
  await pool.query(LEDGER_IDEMPOTENCY_SQL).catch(() => {});
  ledgerIdempotencyReady = true;
}

type DeductResult = {
  allowed: boolean;
  creditsUsed: number;
  creditsLimit: number;
  creditsRemaining: number;
  /** True when this requestId was already charged; nothing was deducted this time. */
  replayed?: boolean;
};

/**
 * Charge-once path for a caller-supplied requestId. Lock, look up, deduct and
 * write the ledger row in one transaction; the unique index is the backstop.
 */
async function deductOncePg(
  pool: pg.Pool,
  params: { userId: string; apiKeyId?: string | null; cost: number; reason: string; requestId: string; metadata?: Record<string, unknown> }
): Promise<DeductResult> {
  await ensureLedgerIdempotency(pool);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`ledger:${params.requestId}`]);
    const existing = await client.query(
      `SELECT u.credits_used, u.credits_limit
         FROM credit_ledger l JOIN users u ON u.id = l.user_id
        WHERE l.request_id = $1 LIMIT 1`,
      [params.requestId]
    );
    if (existing.rows.length > 0) {
      await client.query("COMMIT");
      const used = Number(existing.rows[0].credits_used);
      const limit = Number(existing.rows[0].credits_limit);
      return { allowed: true, replayed: true, creditsUsed: used, creditsLimit: limit, creditsRemaining: Math.max(0, limit - used) };
    }
    const updated = await client.query(
      `UPDATE users SET credits_used = credits_used + $2
        WHERE id = $1 AND credits_used + $2 <= credits_limit
        RETURNING credits_used, credits_limit`,
      [params.userId, params.cost]
    );
    if (updated.rows.length === 0) {
      await client.query("ROLLBACK");
      const current = await db.getUserById(params.userId);
      return {
        allowed: false,
        creditsUsed: current?.creditsUsed ?? 0,
        creditsLimit: current?.creditsLimit ?? 0,
        creditsRemaining: current ? Math.max(0, current.creditsLimit - current.creditsUsed) : 0,
      };
    }
    const creditsUsed = Number(updated.rows[0].credits_used);
    const creditsLimit = Number(updated.rows[0].credits_limit);
    const creditsRemaining = Math.max(0, creditsLimit - creditsUsed);
    await client.query(
      `INSERT INTO credit_ledger (user_id, api_key_id, delta, balance_after, reason, request_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [params.userId, params.apiKeyId ?? null, -params.cost, creditsRemaining, params.reason, params.requestId, JSON.stringify(params.metadata || {})]
    );
    await client.query("COMMIT");
    return { allowed: true, creditsUsed, creditsLimit, creditsRemaining };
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
    const connStr = getDatabaseUrl();
    const pool = await getPgPool();
    if (pool && connStr) {
      return isSupabaseConnectionString(connStr) ? "supabase" : "postgres";
    }
    return "memory-store";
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
    patch: { name?: string; webhookUrl?: string | null; plan?: DbUser["plan"] }
  ): Promise<DbUser | null> {
    const pool = await getPgPool();
    const newCreditsLimit =
      patch.plan === "pro"
        ? 50_000
        : patch.plan === "enterprise"
          ? 500_000
          : undefined;
    if (pool) {
      const res = await pool.query(
        `UPDATE users
         SET name = COALESCE($2, name),
             webhook_url = CASE WHEN $3::boolean THEN $4 ELSE webhook_url END,
             plan = COALESCE($5, plan),
             credits_limit = COALESCE($6, credits_limit)
         WHERE id = $1
         RETURNING *`,
        [
          userId,
          patch.name ?? null,
          patch.webhookUrl !== undefined,
          patch.webhookUrl ?? null,
          patch.plan ?? null,
          newCreditsLimit ?? null,
        ]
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
    if (patch.plan !== undefined) {
      u.plan = patch.plan;
      if (newCreditsLimit) {
        u.creditsLimit = newCreditsLimit;
      }
    }
    persistFallbackState();
    return u;
  },

  async ensureMonthlyCycleReset(user: DbUser): Promise<DbUser> {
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
         VALUES ($1, $2, $2, 'monthly_grant', $3)`,
        [
          user.id,
          updated.creditsLimit,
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
      balanceAfter: user.creditsLimit,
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
      const res = await pool.query(
        `SELECT k.*,
                u.id AS u_id, u.email AS u_email, u.name AS u_name, u.plan AS u_plan,
                u.credits_limit AS u_credits_limit, u.credits_used AS u_credits_used,
                u.billing_cycle_anchor AS u_billing_cycle_anchor, u.webhook_url AS u_webhook_url,
                u.created_at AS u_created_at, u.last_login_at AS u_last_login_at
         FROM api_keys k
         JOIN users u ON u.id = k.user_id
         WHERE k.key_hash = $1 AND k.revoked_at IS NULL
         LIMIT 1`,
        [keyHash]
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0];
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
        lastUsedAt: new Date().toISOString(),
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
        billingCycleAnchor: new Date(
          String(r.u_billing_cycle_anchor)
        ).toISOString(),
        webhookUrl: r.u_webhook_url ? String(r.u_webhook_url) : null,
        createdAt: new Date(String(r.u_created_at)).toISOString(),
        lastLoginAt: new Date(String(r.u_last_login_at)).toISOString(),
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
    foundKey.lastUsedAt = new Date().toISOString();
    const user = await this.ensureMonthlyCycleReset(rawUser);
    persistFallbackState();
    return { apiKey: foundKey, user };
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
    if (pool && params.requestId) {
      return deductOncePg(pool, { ...params, cost, requestId: params.requestId });
    }
    if (!pool && params.requestId) {
      const prior = memState.creditLedger.find((e) => e.requestId === params.requestId);
      const user = prior ? await this.getUserById(prior.userId) : null;
      if (prior && user) {
        return {
          allowed: true,
          replayed: true,
          creditsUsed: user.creditsUsed,
          creditsLimit: user.creditsLimit,
          creditsRemaining: Math.max(0, user.creditsLimit - user.creditsUsed),
        };
      }
    }
    if (pool) {
      const current = await this.getUserById(params.userId);
      if (!current) {
        return {
          allowed: false,
          creditsUsed: 0,
          creditsLimit: 0,
          creditsRemaining: 0,
        };
      }
      if (current.creditsUsed + cost > current.creditsLimit) {
        return {
          allowed: false,
          creditsUsed: current.creditsUsed,
          creditsLimit: current.creditsLimit,
          creditsRemaining: Math.max(
            0,
            current.creditsLimit - current.creditsUsed
          ),
        };
      }
      const updated = await pool.query(
        `UPDATE users
         SET credits_used = credits_used + $2
         WHERE id = $1 AND credits_used + $2 <= credits_limit
         RETURNING credits_used, credits_limit`,
        [params.userId, cost]
      );
      if (updated.rows.length === 0) {
        return {
          allowed: false,
          creditsUsed: current.creditsUsed,
          creditsLimit: current.creditsLimit,
          creditsRemaining: Math.max(
            0,
            current.creditsLimit - current.creditsUsed
          ),
        };
      }
      const creditsUsed = Number(updated.rows[0].credits_used);
      const creditsLimit = Number(updated.rows[0].credits_limit);
      const creditsRemaining = Math.max(0, creditsLimit - creditsUsed);
      void pool
        .query(
          `INSERT INTO credit_ledger (user_id, api_key_id, delta, balance_after, reason, request_id, metadata)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            params.userId,
            params.apiKeyId ?? null,
            -cost,
            creditsRemaining,
            params.reason,
            params.requestId ?? null,
            JSON.stringify(params.metadata || {}),
          ]
        )
        .catch(() => {});
      return {
        allowed: true,
        creditsUsed,
        creditsLimit,
        creditsRemaining,
      };
    }

    const user = await this.getUserById(params.userId);
    if (!user) {
      return {
        allowed: false,
        creditsUsed: 0,
        creditsLimit: 0,
        creditsRemaining: 0,
      };
    }
    if (user.creditsUsed + cost > user.creditsLimit) {
      return {
        allowed: false,
        creditsUsed: user.creditsUsed,
        creditsLimit: user.creditsLimit,
        creditsRemaining: Math.max(0, user.creditsLimit - user.creditsUsed),
      };
    }
    user.creditsUsed += cost;
    const creditsRemaining = Math.max(0, user.creditsLimit - user.creditsUsed);
    memState.creditLedger.unshift({
      id: crypto.randomUUID(),
      userId: user.id,
      apiKeyId: params.apiKeyId ?? null,
      delta: -cost,
      balanceAfter: creditsRemaining,
      reason: params.reason,
      requestId: params.requestId ?? null,
      metadata: params.metadata || {},
      createdAt: new Date().toISOString(),
    });
    if (memState.creditLedger.length > 2000) {
      memState.creditLedger.length = 2000;
    }
    persistFallbackState();
    return {
      allowed: true,
      creditsUsed: user.creditsUsed,
      creditsLimit: user.creditsLimit,
      creditsRemaining,
    };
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
    url: string;
    intervalMinutes?: number;
    webhookUrl?: string | null;
    initialContentHash?: string | null;
  }): Promise<DbWebMonitor> {
    const pool = await getPgPool();
    const interval = Math.max(5, params.intervalMinutes ?? 60);
    if (pool) {
      const res = await pool.query(
        `INSERT INTO web_monitors (user_id, url, interval_minutes, last_content_hash, last_checked_at, webhook_url, status)
         VALUES ($1, $2, $3, $4, NOW(), $5, 'active')
         RETURNING *`,
        [
          params.userId,
          params.url,
          interval,
          params.initialContentHash ?? null,
          params.webhookUrl ?? null,
        ]
      );
      const r = res.rows[0];
      return {
        id: String(r.id),
        userId: String(r.user_id),
        url: String(r.url),
        intervalMinutes: Number(r.interval_minutes),
        lastContentHash: r.last_content_hash
          ? String(r.last_content_hash)
          : null,
        lastCheckedAt: r.last_checked_at
          ? new Date(String(r.last_checked_at)).toISOString()
          : null,
        lastChangeDetectedAt: r.last_change_detected_at
          ? new Date(String(r.last_change_detected_at)).toISOString()
          : null,
        webhookUrl: r.webhook_url ? String(r.webhook_url) : null,
        status: (r.status as "active" | "paused") || "active",
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }
    const nowIso = new Date().toISOString();
    const monitor: DbWebMonitor = {
      id: crypto.randomUUID(),
      userId: params.userId,
      url: params.url,
      intervalMinutes: interval,
      lastContentHash: params.initialContentHash ?? null,
      lastCheckedAt: nowIso,
      lastChangeDetectedAt: null,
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
      const res = await pool.query(
        `SELECT * FROM web_monitors WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
      );
      return res.rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        url: String(r.url),
        intervalMinutes: Number(r.interval_minutes),
        lastContentHash: r.last_content_hash
          ? String(r.last_content_hash)
          : null,
        lastCheckedAt: r.last_checked_at
          ? new Date(String(r.last_checked_at)).toISOString()
          : null,
        lastChangeDetectedAt: r.last_change_detected_at
          ? new Date(String(r.last_change_detected_at)).toISOString()
          : null,
        webhookUrl: r.webhook_url ? String(r.webhook_url) : null,
        status: (r.status as "active" | "paused") || "active",
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
    }
    return Object.values(memState.webMonitors)
      .filter((m) => m.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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
