// Create a coupon that grants bonus credits on redeem.
// Usage:
//   DATABASE_URL=... npx tsx scripts/create-coupon.ts WELCOME50 50
//   DATABASE_URL=... npx tsx scripts/create-coupon.ts LAUNCH100 100 --max 200 --expires 2027-01-01 --note "Launch promo"
import { db } from "../src/db/index.js";

function usage(): never {
  console.error(
    "Usage: npx tsx scripts/create-coupon.ts <CODE> <credits> [--max N] [--expires YYYY-MM-DD] [--note text]"
  );
  process.exit(1);
}

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  let max: number | null = null;
  let expires: string | null = null;
  let note: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--max") {
      const n = Number(argv[++i]);
      if (!Number.isFinite(n) || n <= 0) throw new Error("--max must be a positive integer");
      max = Math.floor(n);
    } else if (a === "--expires") {
      expires = argv[++i];
      if (!expires) throw new Error("--expires requires YYYY-MM-DD");
    } else if (a === "--note") {
      note = argv[++i];
      if (note === undefined) throw new Error("--note requires text");
    } else if (a.startsWith("-")) {
      throw new Error(`Unknown flag: ${a}`);
    } else {
      positional.push(a);
    }
  }

  if (positional.length < 2) usage();
  const [code, creditsRaw] = positional;
  const credits = Number(creditsRaw);
  if (!Number.isFinite(credits) || credits <= 0) {
    throw new Error("credits must be a positive integer");
  }
  return { code, credits: Math.floor(credits), max, expires, note };
}

export async function createCouponFromCli(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  let expiresAt: string | null = null;
  if (opts.expires) {
    // End of the given UTC day so YYYY-MM-DD means "valid through that date".
    const d = new Date(`${opts.expires}T23:59:59.999Z`);
    if (Number.isNaN(d.getTime())) throw new Error(`Invalid --expires date: ${opts.expires}`);
    expiresAt = d.toISOString();
  }
  return db.createCoupon({
    code: opts.code,
    credits: opts.credits,
    maxRedemptions: opts.max,
    expiresAt,
    note: opts.note,
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const coupon = await createCouponFromCli();
    console.log(
      [
        `created ${coupon.code}`,
        `credits=${coupon.credits}`,
        `max=${coupon.maxRedemptions ?? "unlimited"}`,
        `expires=${coupon.expiresAt ?? "never"}`,
        coupon.note ? `note=${JSON.stringify(coupon.note)}` : null,
        `id=${coupon.id}`,
      ]
        .filter(Boolean)
        .join(" ")
    );
    process.exit(0);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
