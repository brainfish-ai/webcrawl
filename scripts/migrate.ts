// Apply idempotent schema migrations (billing columns, Stripe event log, billing emails, CVE cache, coupons).
// Usage: DATABASE_URL=... npx tsx scripts/migrate.ts
// Runs each statement on its own so a pooler that rejects multi-statement queries
// still works, and reports the real error instead of swallowing it like the lazy path.
// Each schema gets its own transaction: the app role can create the CVE tables but
// can't ALTER `users` (owner only), so a billing failure must not roll back the rest.
import pg from "pg";
import {
  BILLING_SCHEMA_SQL,
  COUPON_SCHEMA_SQL,
  CVE_SCHEMA_SQL,
  MONITOR_SCHEMA_SQL,
  STEALTH_SESSION_SCHEMA_SQL,
} from "../src/db/schema";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_POSTGRES_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

interface SchemaStep {
  name: string;
  sql: string;
  /** Read-only check printed after the transaction commits. */
  verify: (client: pg.Client) => Promise<string>;
}

const STEPS: SchemaStep[] = [
  {
    name: "billing",
    sql: BILLING_SCHEMA_SQL,
    verify: async (c) => {
      const cols = await c.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'users' AND column_name IN ('stripe_customer_id','stripe_subscription_id','subscription_status','pro_tier','current_period_end','overage_used','overage_cap','bonus_credits') ORDER BY 1",
      );
      return `billing columns: ${cols.rows.map((r) => r.column_name).join(", ")}`;
    },
  },
  {
    name: "coupons",
    sql: COUPON_SCHEMA_SQL,
    verify: async (c) => {
      const r = await c.query(
        "SELECT to_regclass('public.coupons') IS NOT NULL AS coupons, to_regclass('public.coupon_redemptions') IS NOT NULL AS redemptions",
      );
      return `coupons: ${r.rows[0].coupons}, coupon_redemptions: ${r.rows[0].redemptions}`;
    },
  },
  {
    name: "cve-cache",
    sql: CVE_SCHEMA_SQL,
    verify: async (c) => {
      const r = await c.query(
        "SELECT to_regclass('public.cves') IS NOT NULL AS cves, to_regclass('public.cve_queries') IS NOT NULL AS cve_queries, (SELECT count(*) FROM cves)::int AS rows",
      );
      const { cves, cve_queries, rows } = r.rows[0];
      return `cves: ${cves}, cve_queries: ${cve_queries}, rows: ${rows}`;
    },
  },
  {
    name: "stealth-sessions",
    sql: STEALTH_SESSION_SCHEMA_SQL,
    verify: async (c) => {
      const r = await c.query(
        "SELECT to_regclass('public.stealth_sessions') IS NOT NULL AS present",
      );
      return `stealth_sessions table: ${r.rows[0].present}`;
    },
  },
  {
    name: "web-monitors",
    sql: MONITOR_SCHEMA_SQL,
    verify: async (c) => {
      const cols = await c.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'web_monitors' AND column_name IN ('name','mode','urls','max_pages','watch_for','condition','notify_email','target_snapshots','change_count') ORDER BY 1",
      );
      return `monitor columns: ${cols.rows.map((r) => r.column_name).join(", ")}`;
    },
  },
];

function splitStatements(sql: string): string[] {
  return sql
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
}

const client = new pg.Client({
  connectionString: url,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
});

await client.connect();
const failed: string[] = [];
try {
  const who = await client.query("SELECT current_user, current_database()");
  console.log("connected as", who.rows[0]);
  for (const step of STEPS) {
    console.log(`\n[${step.name}]`);
    try {
      await client.query("BEGIN");
      for (const sql of splitStatements(step.sql)) {
        console.log("->", sql.split("\n")[0]);
        await client.query(sql);
      }
      await client.query("COMMIT");
      console.log(`[${step.name}] ok;`, await step.verify(client));
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      failed.push(step.name);
      console.error(`[${step.name}] failed, rolled back:`, err instanceof Error ? err.message : err);
    }
  }
} finally {
  await client.end();
}

if (failed.length) {
  console.error(`\n${failed.length}/${STEPS.length} schema(s) failed: ${failed.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log(`\nall ${STEPS.length} schemas applied`);
}
