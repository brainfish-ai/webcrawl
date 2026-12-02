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
import { SitemapGeneratorWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("sitemap-generator")!;
const toolPrompt = getToolPrompt("sitemap-generator")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function SitemapGeneratorPage() {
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
        <h1>XML Sitemap Generator</h1>
        <p>{tool.blurb}</p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <SitemapGeneratorWidget />

      <section className="seo-section">
        <h2>Automate sitemap discovery with /v1/map</h2>
        <p>
          This generator calls <code>POST /v1/map</code> to discover reachable pages on your domain without fetching
          every full page body. Pair it with <a href="/tools/llms-txt-generator">llms.txt generator</a> for AI crawler
          indexing, or run <a href="/tools/broken-link-checker">broken link checker</a> to audit status codes across the
          same URLs.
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
