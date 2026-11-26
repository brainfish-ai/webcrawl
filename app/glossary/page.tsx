import type { Metadata } from "next";
import { SeoCrumbs, SeoShell } from "../_seo/SeoChrome";
import { GLOSSARY, GLOSSARY_HUB } from "../../src/content/glossary";
import { breadcrumbJsonLd, webPageJsonLd } from "../../src/seo/jsonld";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "../tools/tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: `${GLOSSARY_HUB.title} | Webcrawl`,
  description: GLOSSARY_HUB.description,
  path: "/glossary",
  markdownAlternate: true,
});

export default function GlossaryHubPage() {
  return (
    <SeoShell
      wide
      jsonLd={[
        webPageJsonLd({
          title: GLOSSARY_HUB.title,
          description: GLOSSARY_HUB.description,
          path: "/glossary",
        }),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Glossary", path: "/glossary" },
        ]),
      ]}
    >
      <header className="seo-head">
        <SeoCrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Glossary", href: "/glossary" },
          ]}
        />
        <h1>{GLOSSARY_HUB.title}</h1>
        <p>
          Straight definitions for the words agents and developers keep mixing up, plus a copy-paste
          example for each term. Start with{" "}
          <a href="/glossary/html-to-markdown">HTML to Markdown</a> if you need clean LLM context from
          pages.
        </p>
      </header>

      <div className="seo-grid">
        {GLOSSARY.map((term) => (
          <a key={term.slug} className="seo-card" href={term.href}>
            <h2>{term.term}</h2>
            <p>{term.description}</p>
          </a>
        ))}
      </div>
    </SeoShell>
  );
}
