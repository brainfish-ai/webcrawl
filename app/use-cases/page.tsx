import type { Metadata } from "next";
import FinalCta from "../_landing/FinalCta";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { USE_CASES } from "../_landing/useCases";
import { getSsrUser } from "../session";
import UseCaseRunner from "./UseCaseRunner";
import "../landing.css";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Use cases | Webcrawl",
  description: "Run real Webcrawl searches, scrapes and site maps for the jobs agents do every day.",
};

export default async function UseCasesPage({
  searchParams,
}: {
  searchParams: Promise<{ case?: string | string[] }>;
}) {
  const [user, sp] = await Promise.all([getSsrUser(), searchParams]);
  const raw = Array.isArray(sp.case) ? sp.case[0] : sp.case;
  const initial = USE_CASES.find((u) => u.id === raw)?.id ?? USE_CASES[0].id;

  return (
    <div className="lp">
      <SiteHeader signedIn={!!user} />
      <main>
        <section className="uc-hero">
          <div className="frame">
            <p className="eyebrow">Use cases</p>
            <h1>See what your agent gets back.</h1>
            <p className="muted-p">Pick a job, change the query, and run it against the live API.</p>
          </div>
        </section>
        <section className="uc-body">
          <div className="frame">
            <UseCaseRunner initialId={initial} />
          </div>
        </section>
        <FinalCta href={user ? "/app" : "/signup"} label={user ? "Dashboard" : "Start for free"} />
      </main>
      <SiteFooter />
    </div>
  );
}
