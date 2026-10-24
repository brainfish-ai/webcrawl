import { cookies } from "next/headers";
import { hashSecret } from "../src/auth/index.js";
import { db } from "../src/db/index.js";
import type { SsrUser } from "./WebCrawlDashboard.js";

/** Resolve the signed-in user from the `wc_session` cookie (SSR only). */
export async function getSsrUser(): Promise<SsrUser | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("wc_session")?.value;
  if (!sessionToken) return null;
  try {
    const session = await db.getSessionByTokenHash(hashSecret(sessionToken));
    if (!session) return null;
    const user = await db.getUserById(session.userId);
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      monthlyCreditLimit: user.creditsLimit,
      creditsUsed: user.creditsUsed,
      creditsRemaining: Math.max(0, user.creditsLimit - user.creditsUsed),
    };
  } catch {
    return null;
  }
}
