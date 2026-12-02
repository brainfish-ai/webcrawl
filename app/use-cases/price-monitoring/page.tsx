import type { Metadata } from "next";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { getUseCasePage } from "../../../src/content/use-case-pages";
import { getUseCasePrompt } from "../../../src/content/agent-prompts";
import PromptBlock from "../../_landing/PromptBlock";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  techArticleJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../../tools/tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const page = getUseCasePage("price-monitoring")!;
const pagePrompt = getUseCasePrompt("price-monitoring")!;

export const metadata: Metadata = pageMetadata({
  title: `${page.title} | Webcrawl`,
  description: page.description,
  path: page.href,
  type: "article",
  markdownAlternate: true,
});

export default function PriceMonitoringPage() {
  return (
    <SeoShell
      jsonLd={[
        techArticleJsonLd({
          title: page.title,
          description: page.description,
          path: page.href,
        }),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Use cases", path: "/use-cases" },
          { name: "Price monitoring", path: page.href },
        ]),
        faqPageJsonLd(page.faqs.map((f) => [f.question, f.answer] as const)),
      ]}
    >
      <header className="seo-head">
        <SeoCrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Use cases", href: "/use-cases" },
            { name: "Price monitoring", href: page.href },
          ]}
        />
        <h1>{page.title}</h1>
        <p>{page.intro}</p>
      </header>

      <PromptBlock def={pagePrompt} size="compact" />


      <section className="seo-section" style={{ borderTop: 0, paddingTop: 0 }}>
        <h2>Workflow</h2>
        <ol>
          {page.steps.map((s) => (
            <li key={s.title}>
              <strong>{s.title}.</strong> {s.body}
            </li>
          ))}
        </ol>
        <h3>{page.exampleTitle}</h3>
        <pre>
          <code>{page.example}</code>
        </pre>
        <p>
          Automate webhook handling in <a href="/integrations/n8n">n8n</a>, <a href="/integrations/make">Make</a>, or{" "}
          <a href="/integrations/zapier">Zapier</a>. Scrape on demand from{" "}
          <a href="/integrations/claude-code">Claude Code</a> / <a href="/integrations/cursor">Cursor</a>. Related:{" "}
          <a href="/use-cases/competitor-monitoring">competitor monitoring</a>.
        </p>
      </section>

      <SeoFaq faqs={page.faqs} />
    </SeoShell>
  );
}
