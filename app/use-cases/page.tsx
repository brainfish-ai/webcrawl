import type { Metadata } from "next";
import { Suspense } from "react";
import FinalCta from "../_landing/FinalCta";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { pageMetadata } from "../../src/seo/site";
import UseCaseRunner from "./UseCaseRunner";
import "../landing.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Use cases | Webcrawl",
  description: "Run real Webcrawl searches, scrapes and site maps for the jobs agents do every day.",
  path: "/use-cases",
});

export default function UseCasesPage() {
  return (
    <div className="lp">
      <SiteHeader />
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
            <Suspense fallback={null}>
              <UseCaseRunner />
            </Suspense>
          </div>
        </section>
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
