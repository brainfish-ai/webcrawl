import type { Metadata } from "next";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { UseCaseFigure } from "../_landing/UseCaseFigures";
import { USE_CASES, useCaseHref } from "../_landing/useCases";
import { getSsrUser } from "../session";
import UseCaseRunner from "./UseCaseRunner";
import "../landing.css";


const HERO_CASES = ["price-comparison", "flight-search", "site-map"] as const;

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Use cases — webcrawl",
  description: "Run real webcrawl searches, scrapes and site maps for the jobs agents do every day.",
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
          <div className="frame uc-hero-grid">
            <div>
              <p className="eyebrow">Use cases</p>
              <h1>See what your agent gets back.</h1>
              <p className="muted-p">
                Pick a job, change the query, and run it. Every result here comes from the live webcrawl API.
              </p>
            </div>
            <div className="uc-hero-art">
              {HERO_CASES.map((id) => (
                <a key={id} href={useCaseHref(id)} className={`uc-hero-fig uc-hero-${id}`} aria-label={USE_CASES.find((u) => u.id === id)?.title}>
                  <UseCaseFigure id={id} />
                </a>
              ))}
            </div>
          </div>
        </section>
        <section className="uc-body">
          <div className="frame">
            <UseCaseRunner initialId={initial} />
          </div>
        </section>
        <section className="section final grid-bg">
          <div className="frame center">
            <h2>Give your agent the web.</h2>
            <a href={user ? "/app" : "/signup"} className="btn btn-violet">
              {user ? "Dashboard" : "Start for free"}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
