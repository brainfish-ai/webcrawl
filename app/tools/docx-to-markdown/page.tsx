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
import { DocxToMarkdownWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("docx-to-markdown")!;
const toolPrompt = getToolPrompt("docx-to-markdown")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function DocxToMarkdownPage() {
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
        <h1>DOCX to Markdown converter</h1>
        <p>
          Convert Word documents to Markdown in your browser. Upload a .docx file and get instant Markdown with
          Mammoth and Turndown. No server upload, nothing leaves your machine.
        </p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <DocxToMarkdownWidget />

      <section className="seo-section">
        <h2>How it works</h2>
        <p>
          Upload a .docx file (Office 2007 or later) and we convert it to Markdown in your browser with Mammoth and
          Turndown. Headings, paragraphs, lists, tables, bold, italic, links, and images are converted. Complex formatting
          like comments and track changes are skipped. Nothing leaves your machine.
        </p>
        <h3>API (for Office documents)</h3>
        <p>
          For .docx, .pptx, and .xlsx via multipart upload or URL, call <code>POST /v1/parse</code> with your API key:
        </p>
        <CodeSnippetEditor
          code={`curl -s -X POST https://webcrawl.app/v1/parse \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -F "file=@document.docx"`}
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
          Related: <a href="/tools/pdf-to-markdown">PDF to Markdown</a>,{" "}
          <a href="/url-to-markdown">URL to Markdown API</a>,{" "}
          <a href="/glossary/html-to-markdown">HTML to Markdown glossary</a>.
        </p>
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
