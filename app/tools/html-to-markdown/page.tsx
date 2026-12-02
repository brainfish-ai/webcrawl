import type { Metadata } from "next";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { getTool } from "../../../src/content/tools";
import { getToolPrompt } from "../../../src/content/agent-prompts";
import PromptBlock from "../../_landing/PromptBlock";
import { WEBCRAWL_SWITCH_CURL } from "../../../src/content/webcrawl-facts";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  webApplicationJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import { CodeSnippetEditor } from "../_components/CodeSnippetEditor";
import { HtmlToMarkdownWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("html-to-markdown")!;
const toolPrompt = getToolPrompt("html-to-markdown")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function HtmlToMarkdownPage() {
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
        <h1>HTML to Markdown converter</h1>
        <p>
          Convert HTML to clean Markdown in your browser. Runs Turndown with GFM, keeps headings, lists, links, tables
          and code blocks. No server upload, instant conversion as you type.
        </p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <HtmlToMarkdownWidget />

      <section className="seo-section">
        <h2>How it works</h2>
        <p>
          Paste your HTML into the text area above and click Convert. We run Turndown with GFM plugins in your browser,
          converting headings, paragraphs, lists, links, images, code blocks, tables, strikethrough, and task lists to
          Markdown. Nothing leaves your machine.
        </p>
        <h3>curl (for URLs)</h3>
        <p>
          For live URLs instead of raw HTML, call <code>POST /v1/scrape</code> with your Webcrawl API key:
        </p>
        <CodeSnippetEditor code={WEBCRAWL_SWITCH_CURL} language="shell" label="Shell" />
        <h3>MCP (for agents)</h3>
        <CodeSnippetEditor
          code={`npx @webcrawl/mcp
# or point your MCP client at https://webcrawl.app/mcp`}
          language="shell"
          label="Shell"
        />
        <p>
          Related: <a href="/tools/website-to-markdown">Website to Markdown</a>,{" "}
          <a href="/url-to-markdown">URL to Markdown API</a>,{" "}
          <a href="/glossary/html-to-markdown">HTML to Markdown glossary</a>.
        </p>
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
