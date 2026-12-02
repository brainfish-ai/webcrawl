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
import { AgentReadinessCheckerWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("agent-readiness-checker")!;
const toolPrompt = getToolPrompt("agent-readiness-checker")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function AgentReadinessCheckerPage() {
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
        <h1>Agent Readiness Checker</h1>
        <p>{tool.blurb}</p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <AgentReadinessCheckerWidget />

      <section className="seo-section">
        <h2>How agent readiness is measured</h2>
        <p>
          Modern AI agents look beyond HTML: they check <code>robots.txt</code>, <code>Content-Signal</code> directives,
          <code>/.well-known/api-catalog</code>, <code>/auth.md</code>, MCP Server Cards, A2A Agent Cards, WebMCP, and
          DNS-AID records. Use this free scanner to benchmark any domain, then pair it with{" "}
          <a href="/tools/llms-txt-generator">llms.txt generator</a> or{" "}
          <a href="/tools/website-to-markdown">website to Markdown</a> to make your content agent-ready.
        </p>
        <CodeSnippetEditor
          code={`# Requires a free Webcrawl API key: https://webcrawl.app/signup
curl -s -X POST https://webcrawl.app/api/tools/agent-readiness \\
  -H "Authorization: Bearer $WEBCRAWL_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://webcrawl.app"}'`}
          language="shell"
          label="Shell"
        />
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
