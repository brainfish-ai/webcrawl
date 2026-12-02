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
import { BrokenLinkCheckerWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("broken-link-checker")!;
const toolPrompt = getToolPrompt("broken-link-checker")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function BrokenLinkCheckerPage() {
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
        <h1>Broken Link Checker</h1>
        <p>{tool.blurb}</p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <BrokenLinkCheckerWidget />

      <section className="seo-section">
        <h2>How link checking works</h2>
        <p>
          Webcrawl discovers public URLs with <code>POST /v1/map</code> and checks each target with an SSRF-safe HTTP
          request (<code>HEAD</code> with automatic <code>GET</code> fallback). For continuous scheduled checks or
          full-site Markdown crawls, see <a href="/crawl">Webcrawl crawl</a> or{" "}
          <a href="/web-scraping-api">Web Scraping API for AI</a>.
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
