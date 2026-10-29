// Apply idempotent schema migrations (billing columns, Stripe event log, billing emails, CVE cache).
// Usage: DATABASE_URL=... npx tsx scripts/migrate.ts
// Runs each statement on its own so a pooler that rejects multi-statement queries
// still works, and reports the real error instead of swallowing it like the lazy path.
import pg from "pg";
import { BILLING_SCHEMA_SQL, CVE_SCHEMA_SQL } from "../src/db/schema";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_POSTGRES_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const statements = `${BILLING_SCHEMA_SQL}\n${CVE_SCHEMA_SQL}`.split(/;\s*(?:\n|$)/)
  .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
  .filter(Boolean);

const client = new pg.Client({
  connectionString: url,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
});

await client.connect();
try {
  const who = await client.query("SELECT current_user, current_database()");
  console.log("connected as", who.rows[0]);
  await client.query("BEGIN");
  for (const sql of statements) {
    console.log("->", sql.split("\n")[0]);
    await client.query(sql);
  }
  await client.query("COMMIT");
  const cols = await client.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'users' AND column_name IN ('stripe_customer_id','stripe_subscription_id','subscription_status','pro_tier','current_period_end','overage_used','overage_cap') ORDER BY 1",
  );
  console.log("billing columns:", cols.rows.map((r) => r.column_name).join(", "));
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("migration failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await client.end();
}
