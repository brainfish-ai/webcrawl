import type { Metadata } from "next";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { getTool } from "../../../src/content/tools";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  webApplicationJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import { CodeSnippetEditor } from "../_components/CodeSnippetEditor";
import { UrlExtractorWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("website-url-extractor")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function WebsiteUrlExtractorPage() {
  return (
    <SeoShell
      jsonLd={[
        webApplicationJsonLd({
          name: tool.title,
          description: tool.description,
          path: tool.href,
        }),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Tools", path: "/tools" },
          { name: tool.shortTitle, path: tool.href },
        ]),
        faqPageJsonLd(tool.faqs.map((f) => [f.question, f.answer] as const)),
      ]}
    >
      <header className="seo-head">
        <SeoCrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Tools", href: "/tools" },
            { name: tool.shortTitle, href: tool.href },
          ]}
        />
        <h1>Extract all URLs from a website</h1>
        <p>{tool.blurb}</p>
      </header>

      <UrlExtractorWidget />

      <section className="seo-section">
        <h2>Map vs crawl</h2>
        <p>
          URL extraction here uses <code>POST /v1/map</code> for discovery. It does not read every page body. When you
          need Markdown for many URLs, switch to <code>/v1/crawl</code> or scrape selected links after signup. See{" "}
          <a href="/glossary/web-crawling-vs-web-scraping">crawling vs scraping</a>.
        </p>
        <CodeSnippetEditor
          code={`curl -s -X POST https://webcrawl.app/v1/map \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com","limit":100}'`}
          language="shell"
          label="Shell"
        />
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
