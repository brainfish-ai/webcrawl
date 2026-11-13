import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import AppShell from "../_app/AppShell";
import { getSsrUser } from "../session.js";
import "../app.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard | Webcrawl",
  robots: { index: false, follow: false },
};

/** Members-only shell: resolved once per hard load, kept across client navigations. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const initialUser = await getSsrUser();
  if (!initialUser) redirect("/login");
  return <AppShell initialUser={initialUser}>{children}</AppShell>;
}
