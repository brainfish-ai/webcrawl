import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthPage from "../_auth/AuthPage";
import { safeNextPath } from "../../src/mcp-oauth/next-path.js";
import { getSsrUser } from "../session.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Log in | Webcrawl",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://webcrawl.app/login" },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(Array.isArray(next) ? next[0] : next);
  if (await getSsrUser()) redirect(nextPath ?? "/app");
  return <AuthPage mode="login" nextPath={nextPath ?? undefined} />;
}
