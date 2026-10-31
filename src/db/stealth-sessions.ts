import { getPgPool } from "./index.js";
import { STEALTH_SESSION_SCHEMA_SQL } from "./schema.js";

/**
 * Postgres persistence for the engine's stealth-session state
 * (see webcrawl engine `src/engine/session.ts`):
 *   - warm sandbox handles (domain -> sandboxId + UA + solved cookies) so a
 *     follow-up query reconnects to the still-running sandbox instead of
 *     cold-booting and re-solving the bot check;
 *   - the JS-challenge memo (skip the useless curl tier for known domains).
 *
 * Registered into the engine via `registerExternalSessionStore` at API entry
 * (see src/api-bridge.ts). The engine keeps an in-memory layer in front, so
 * every method here may fail freely — the engine degrades gracefully.
 *
 * Table created lazily on first use; if the app role cannot DDL, run
 * `scripts/migrate.ts` as the table owner (it includes the same SQL).
 */

export interface StealthSessionRow {
  domain: string;
  sandboxId: string;
  userAgent: string;
  cookieHeader: string;
  /** Epoch ms. */
  expiresAt: number;
}

export interface StealthChallengeMemoRow {
  domain: string;
  /** Epoch ms until which the domain is considered challenged. */
  challengedUntil: number;
}

let tableReady: Promise<boolean> | null = null;

async function ensureTable(): Promise<boolean> {
  if (!tableReady) {
    tableReady = (async () => {
      const pool = await getPgPool();
      if (!pool) return false;
      try {
        const probe = await pool.query(
          `SELECT to_regclass('public.stealth_sessions') IS NOT NULL AS present`
        );
        if (!probe.rows[0]?.present) {
          await pool.query(STEALTH_SESSION_SCHEMA_SQL);
        }
        return true;
      } catch (err) {
        console.error("[stealth-sessions] table init failed; run scripts/migrate.ts", {
          error: (err as Error).message,
        });
        return false;
      }
    })();
  }
  return tableReady;
}

async function query(sql: string, params: unknown[]) {
  if (!(await ensureTable())) return null;
  const pool = await getPgPool();
  if (!pool) return null;
  try {
    return await pool.query(sql, params);
  } catch (err) {
    console.error("[stealth-sessions] query failed", { error: (err as Error).message, sql: sql.slice(0, 60) });
    return null;
  }
}

/** Store matching the engine's `ExternalSessionStore` (structural — no engine import needed). */
export const pgStealthSessionStore = {
  async getWarmSession(domain: string) {
    const res = await query(
      `SELECT domain, sandbox_id, user_agent, cookie_header,
              EXTRACT(EPOCH FROM expires_at) * 1000 AS expires_ms
         FROM stealth_sessions
        WHERE domain = $1 AND expires_at > NOW()`,
      [domain]
    );
    const row = res?.rows[0];
    if (!row) return null;
    return {
      domain: row.domain,
      sandboxId: row.sandbox_id ?? "",
      userAgent: row.user_agent ?? "",
      cookieHeader: row.cookie_header ?? "",
      expiresAt: Number(row.expires_ms) || 0,
    };
  },

  async saveWarmSession(session: StealthSessionRow) {
    await query(
      `INSERT INTO stealth_sessions (domain, sandbox_id, user_agent, cookie_header, expires_at)
       VALUES ($1, $2, $3, $4, TO_TIMESTAMP($5 / 1000.0))
       ON CONFLICT (domain) DO UPDATE SET
         sandbox_id = EXCLUDED.sandbox_id,
         user_agent = EXCLUDED.user_agent,
         cookie_header = EXCLUDED.cookie_header,
         expires_at = EXCLUDED.expires_at,
         challenged_until = NULL
       WHERE stealth_sessions.expires_at < EXCLUDED.expires_at OR stealth_sessions.sandbox_id = ''`,
      [session.domain, session.sandboxId, session.userAgent, session.cookieHeader, session.expiresAt]
    );
    // The ON CONFLICT WHERE above can skip the row when an unexpired warmer
    // entry exists; that is the desired LRU-ish behaviour, so a plain no-op
    // fallback insert keeps older rows from being clobbered.
  },

  async deleteWarmSession(domain: string) {
    await query(`DELETE FROM stealth_sessions WHERE domain = $1`, [domain]);
  },

  async markDomainChallenged(domain: string) {
    const until = new Date(Date.now() + 30 * 60_000);
    await query(
      `INSERT INTO stealth_sessions (domain, sandbox_id, user_agent, cookie_header, expires_at, challenged_until)
       VALUES ($1, '', '', '', NOW(), $2)
       ON CONFLICT (domain) DO UPDATE SET challenged_until = $2`,
      [domain, until]
    );
  },

  async isDomainChallenged(domain: string) {
    const res = await query(
      `SELECT challenged_until IS NOT NULL AND challenged_until > NOW() AS challenged
         FROM stealth_sessions WHERE domain = $1`,
      [domain]
    );
    return Boolean(res?.rows[0]?.challenged);
  },
};

/**
 * Wires the Postgres store into the engine. Safe on any engine version: when
 * `registerExternalSessionStore` is absent (webcrawl < 1.2.9) this is a no-op,
 * and once the 1.2.9 bump lands it activates without further changes.
 */
export async function registerStealthSessionStore(): Promise<boolean> {
  try {
    const engine = (await import("webcrawl/engine.js")) as {
      registerExternalSessionStore?: (store: unknown) => void;
    };
    if (typeof engine.registerExternalSessionStore !== "function") return false;
    engine.registerExternalSessionStore(pgStealthSessionStore);
    console.info("[stealth-sessions] postgres store registered");
    return true;
  } catch (err) {
    console.warn("[stealth-sessions] engine registration skipped", {
      error: (err as Error).message,
    });
    return false;
  }
}
