import type { Metadata } from "next";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { getTool } from "../../../src/content/tools";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  webApplicationJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import { MarkdownToolWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("pdf-to-markdown")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function PdfToMarkdownPage() {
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
        <h1>PDF to Markdown converter</h1>
        <p>{tool.blurb}</p>
      </header>

      <MarkdownToolWidget
        endpoint="/api/tools/parse"
        buttonLabel="Convert PDF"
        placeholder="https://arxiv.org/pdf/1706.03762"
      />

      <section className="seo-section">
        <h2>PDF parsing in Webcrawl</h2>
        <p>
          Hosted Webcrawl parses PDFs through <code>POST /v1/parse</code>, and scrape auto-routes PDF URLs through the
          same path. Native text is cheaper than OCR for scanned pages. File uploads over multipart are available on the
          API after signup; this free page accepts public PDF URLs only.
        </p>
        <pre>
          <code>{`curl -s -X POST https://webcrawl.app/v1/parse \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://arxiv.org/pdf/1706.03762"}'`}</code>
        </pre>
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
