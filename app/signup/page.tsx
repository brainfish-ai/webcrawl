import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthPage from "../_auth/AuthPage";
import { safeNextPath } from "../../src/mcp-oauth/next-path.js";
import { getSsrUser } from "../session.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign up | Webcrawl",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://webcrawl.app/signup" },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const { next, error } = await searchParams;
  const nextPath = safeNextPath(Array.isArray(next) ? next[0] : next);
  const authError = Array.isArray(error) ? error[0] : error;
  if (await getSsrUser()) redirect(nextPath ?? "/app");
  return (
    <AuthPage
      mode="signup"
      nextPath={nextPath ?? undefined}
      authError={authError ?? null}
    />
  );
}
