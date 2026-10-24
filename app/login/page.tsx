import { cookies } from "next/headers";
import { hashSecret } from "../../src/auth/index.js";
import { db } from "../../src/db/index.js";
import WebCrawlDashboard, { type SsrUser } from "../WebCrawlDashboard.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("wc_session")?.value;
  let initialUser: SsrUser | null = null;

  if (sessionToken) {
    const session = await db.getSessionByTokenHash(hashSecret(sessionToken));
    if (session) {
      const user = await db.getUserById(session.userId);
      if (user) {
        initialUser = {
          id: user.id,
          email: user.email,
          name: user.name,
          monthlyCreditLimit: user.creditsLimit,
          creditsUsed: user.creditsUsed,
          creditsRemaining: Math.max(0, user.creditsLimit - user.creditsUsed),
        };
      }
    }
  }

  const storageDriver = await db.getStorageDriver();

  return (
    <WebCrawlDashboard
      initialUser={initialUser}
      storageDriver={storageDriver}
      openLoginOnMount={!initialUser}
    />
  );
}
