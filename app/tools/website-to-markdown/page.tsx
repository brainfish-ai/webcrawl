import type { Metadata } from "next";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { getTool } from "../../../src/content/tools";
import { getToolPrompt } from "../../../src/content/agent-prompts";
import PromptBlock from "../../_landing/PromptBlock";
import {
  WEBCRAWL_MCP_HOSTED,
  WEBCRAWL_SWITCH_CURL,
} from "../../../src/content/webcrawl-facts";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  webApplicationJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import { CodeSnippetEditor } from "../_components/CodeSnippetEditor";
import { MarkdownToolWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("website-to-markdown")!;
const toolPrompt = getToolPrompt("website-to-markdown")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function WebsiteToMarkdownPage() {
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
        <h1>Website to Markdown converter</h1>
        <p>{tool.blurb} Free preview below; explanation and FAQ after the widget.</p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <MarkdownToolWidget />

      <section className="seo-section">
        <h2>How it works</h2>
        <p>
          We accept a public URL, call <code>POST /v1/scrape</code> on the server with a capped house key, and show the
          Markdown preview. Copy or download the result, compare Markdown size to HTML size when the upstream response
          includes HTML, then reuse the same call from curl or MCP with your own key.
        </p>
        <h3>curl</h3>
        <CodeSnippetEditor code={WEBCRAWL_SWITCH_CURL} language="shell" label="Shell" />
        <h3>Hosted MCP</h3>
        <CodeSnippetEditor code={WEBCRAWL_MCP_HOSTED} language="json" label="JSON" />
        <p>
          Related: <a href="/tools/llms-txt-generator">llms.txt generator</a>,{" "}
          <a href="/glossary/llm-ready-markdown">LLM-ready Markdown</a>, <a href="/docs">docs</a>.
        </p>
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
