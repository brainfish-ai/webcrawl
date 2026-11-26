// Grant or revoke the Enterprise plan (billing bypass + unlimited credits) for an email.
// Usage:
//   DATABASE_URL=... npx tsx scripts/set-enterprise.ts user@example.com
//   DATABASE_URL=... npx tsx scripts/set-enterprise.ts --revoke user@example.com
import { db } from "../src/db/index.js";
import { FREE_MONTHLY_CREDITS } from "../src/billing/plans.js";

export async function setEnterprisePlan(
  emailArg: string,
  options: { revoke?: boolean } = {}
): Promise<{ userId: string; email: string; plan: string; created: boolean }> {
  const email = emailArg.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error(`Invalid email address: ${emailArg}`);
  }
  const { user, isNewUser } = await db.findOrCreateUserByEmail(email);
  const updated = options.revoke
    ? await db.applySubscription(user.id, {
        plan: "free",
        creditsLimit: FREE_MONTHLY_CREDITS,
        proTier: null,
        stripeSubscriptionId: null,
        subscriptionStatus: null,
        currentPeriodEnd: null,
      })
    : await db.applySubscription(user.id, {
        plan: "enterprise",
        creditsLimit: Math.max(user.creditsLimit, FREE_MONTHLY_CREDITS),
        proTier: null,
        stripeSubscriptionId: null,
        subscriptionStatus: null,
        currentPeriodEnd: null,
      });

  return {
    userId: user.id,
    email: user.email,
    plan: updated?.plan ?? (options.revoke ? "free" : "enterprise"),
    created: isNewUser,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const revoke = args.includes("--revoke");
  const email = args.find((a) => !a.startsWith("-"));
  if (!email) {
    console.error("Usage: npx tsx scripts/set-enterprise.ts [--revoke] <email>");
    process.exit(1);
  }
  const res = await setEnterprisePlan(email, { revoke });
  console.log(`${res.email} (${res.userId}) -> plan=${res.plan}${res.created ? " [created]" : ""}`);
  process.exit(0);
}
