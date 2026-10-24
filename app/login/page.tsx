import { redirect } from "next/navigation";
import { db } from "../../src/db/index.js";
import WebCrawlDashboard from "../WebCrawlDashboard.js";
import { getSsrUser } from "../session.js";
import { safeNextPath } from "../../src/mcp-oauth/next-path.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(Array.isArray(next) ? next[0] : next);
  const initialUser = await getSsrUser();
  if (initialUser) redirect(nextPath ?? "/app");
  const storageDriver = await db.getStorageDriver();
  return (
    <WebCrawlDashboard
      initialUser={null}
      storageDriver={storageDriver}
      openLoginOnMount
      nextPath={nextPath ?? undefined}
    />
  );
}
