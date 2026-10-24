import type { Metadata } from "next";
import { redirect } from "next/navigation";
import WebCrawlDashboard from "../WebCrawlDashboard.js";
import { getSsrUser } from "../session.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Dashboard — webcrawl" };

export default async function DashboardPage() {
  // The app is members-only: signed-out visitors never get the dashboard markup.
  const initialUser = await getSsrUser();
  if (!initialUser) redirect("/login");
  return <WebCrawlDashboard initialUser={initialUser} />;
}
