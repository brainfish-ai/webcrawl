import type { Metadata } from "next";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { getTool } from "../../../src/content/tools";
import { getToolPrompt } from "../../../src/content/agent-prompts";
import PromptBlock from "../../_landing/PromptBlock";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  webApplicationJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import { CodeSnippetEditor } from "../_components/CodeSnippetEditor";
import { MarkdownToolWidget, PdfUploadWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("pdf-to-markdown")!;
const toolPrompt = getToolPrompt("pdf-to-markdown")!;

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
        <p>
          Convert PDFs to Markdown two ways: upload a file for instant browser conversion with PDF.js, or parse a public
          URL through our API with OCR support for scanned pages.
        </p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <section className="seo-section" style={{ paddingTop: "16px" }}>
        <h2>Browser upload</h2>
        <p>Upload a PDF file for instant local conversion. No server upload, unlimited, works offline.</p>
      </section>

      <PdfUploadWidget />

      <section className="seo-section">
        <h2>API path</h2>
        <p>Parse a public PDF URL through our API. Supports OCR for scanned pages, table extraction, and larger files.</p>
      </section>

      <MarkdownToolWidget
        endpoint="/api/tools/parse"
        buttonLabel="Convert PDF URL"
        placeholder="https://arxiv.org/pdf/1706.03762"
      />

      <section className="seo-section">
        <h2>PDF parsing with Webcrawl</h2>
        <p>
          Browser conversion uses PDF.js for instant local extraction. The API path (<code>POST /v1/parse</code>)
          supports scanned PDFs with OCR, extracts tables, and handles larger files. Scrape auto-routes PDF URLs through
          the same parser. File uploads over multipart are available after signup.
        </p>
        <CodeSnippetEditor
          code={`curl -s -X POST https://webcrawl.app/v1/parse \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://arxiv.org/pdf/1706.03762"}'`}
          language="shell"
          label="Shell"
        />
        <h3>MCP (for agents)</h3>
        <CodeSnippetEditor
          code={`npx @webcrawl/mcp
# or point your MCP client at https://webcrawl.app/mcp`}
          language="shell"
          label="Shell"
        />
        <p>
          Related: <a href="/url-to-markdown">URL to Markdown API</a>,{" "}
          <a href="/glossary/html-to-markdown">HTML to Markdown glossary</a>.
        </p>
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
