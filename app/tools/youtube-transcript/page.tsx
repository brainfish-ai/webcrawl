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
import { MarkdownToolWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("youtube-transcript")!;
const toolPrompt = getToolPrompt("youtube-transcript")!;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
});

export default function YoutubeTranscriptPage() {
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
        <h1>YouTube transcript to Markdown</h1>
        <p>{tool.blurb}</p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <MarkdownToolWidget
        endpoint="/api/tools/parse"
        buttonLabel="Get transcript"
        placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      />

      <section className="seo-section">
        <h2>Caption-based transcripts</h2>
        <p>
          When you scrape or parse a YouTube URL, Webcrawl reads available caption tracks and returns timestamped
          transcript Markdown. Videos without captions cannot produce a transcript in this free tool. Hosted environments
          may use a YouTube relay for reliable caption fetches.
        </p>
        <CodeSnippetEditor
          code={`curl -s -X POST https://webcrawl.app/v1/scrape \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://www.youtube.com/watch?v=VIDEO_ID"}'`}
          language="shell"
          label="Shell"
        />
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
