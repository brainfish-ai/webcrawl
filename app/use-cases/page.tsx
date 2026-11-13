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
  markdownAlternate: true,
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
            <p className="muted-p" style={{ marginTop: 12 }}>
              Guides: <a href="/use-cases/rag-knowledge-base">RAG knowledge base</a>
              {" · "}
              <a href="/use-cases/price-monitoring">Price monitoring</a>
              {" · "}
              <a href="/use-cases/lead-enrichment">Lead enrichment</a>
              {" · "}
              <a href="/use-cases/competitor-monitoring">Competitor monitoring</a>
              {" · "}
              <a href="/use-cases/ai-agent-web-access">AI agent web access</a>
              {" · "}
              <a href="/use-cases/documentation-ingestion">Documentation ingestion</a>
              {" · "}
              <a href="/tools">Free tools</a>
            </p>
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
