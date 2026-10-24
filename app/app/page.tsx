import { db } from "../../src/db/index.js";
import WebCrawlDashboard from "../WebCrawlDashboard.js";
import { getSsrUser } from "../session.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const initialUser = await getSsrUser();
  const storageDriver = await db.getStorageDriver();
  return (
    <WebCrawlDashboard
      initialUser={initialUser}
      storageDriver={storageDriver}
      openLoginOnMount={!initialUser}
    />
  );
}
