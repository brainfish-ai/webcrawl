import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { GLOSSARY, getGlossaryTerm } from "../../../src/content/glossary";
import {
  breadcrumbJsonLd,
  definedTermJsonLd,
  faqPageJsonLd,
  webPageJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../../tools/tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export function generateStaticParams() {
  return GLOSSARY.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const term = getGlossaryTerm(slug);
  if (!term) return {};
  return pageMetadata({
    title: `${term.title} | Webcrawl`,
    description: term.description,
    path: term.href,
    markdownAlternate: true,
  });
}

export default async function GlossaryTermPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const term = getGlossaryTerm(slug);
  if (!term) notFound();

  const paragraphs = term.body.trim().split(/\n\n+/);
  const faqs = term.faqs ?? [];

  return (
    <SeoShell
      jsonLd={[
        definedTermJsonLd({
          term: term.term,
          description: term.description,
          path: term.href,
        }),
        webPageJsonLd({
          title: term.title,
          description: term.description,
          path: term.href,
        }),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Glossary", path: "/glossary" },
          { name: term.term, path: term.href },
        ]),
        ...(faqs.length
          ? [faqPageJsonLd(faqs.map((f) => [f.question, f.answer] as const))]
          : []),
      ]}
    >
      <header className="seo-head">
        <SeoCrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Glossary", href: "/glossary" },
            { name: term.term, href: term.href },
          ]}
        />
        <h1>{term.title}</h1>
        <p>{term.description}</p>
      </header>

      <section className="seo-section" style={{ borderTop: 0, paddingTop: 0 }}>
        {paragraphs.map((p) => (
          <p key={p.slice(0, 24)}>{p}</p>
        ))}
      </section>

      {(term.sections ?? []).map((section) => (
        <section className="seo-section" key={section.title}>
          <h2>{section.title}</h2>
          <p>{section.body}</p>
          {section.exampleTitle && section.example ? (
            <>
              <h3>{section.exampleTitle}</h3>
              <pre>
                <code>{section.example}</code>
              </pre>
            </>
          ) : null}
        </section>
      ))}

      <section className="seo-section">
        <h2>{term.exampleTitle}</h2>
        <pre>
          <code>{term.example}</code>
        </pre>
      </section>

      {faqs.length ? <SeoFaq faqs={faqs} /> : null}

      <section className="seo-section">
        <h2>Related terms</h2>
        <ul>
          {term.related.map((r) => (
            <li key={r.href}>
              <a href={r.href}>{r.term}</a>
            </li>
          ))}
        </ul>
      </section>
    </SeoShell>
  );
}
