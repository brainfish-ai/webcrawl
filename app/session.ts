import { cookies } from "next/headers";
import { hashSecret } from "../src/auth/index.js";
import { remainingCredits } from "../src/billing/plans.js";
import { db } from "../src/db/index.js";
import type { SsrUser } from "./_app/types.js";

/** Resolve the signed-in user from the `wc_session` cookie (SSR only). */
export async function getSsrUser(): Promise<SsrUser | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("wc_session")?.value;
  if (!sessionToken) return null;
  try {
    const user = await db.getSessionUser(hashSecret(sessionToken));
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      plan: user.plan,
      unlimited: user.plan === "enterprise",
      monthlyCreditLimit: user.creditsLimit,
      creditsUsed: user.creditsUsed,
      bonusCredits: user.bonusCredits ?? 0,
      creditsRemaining: remainingCredits(user),
    };
  } catch {
    return null;
  }
}
