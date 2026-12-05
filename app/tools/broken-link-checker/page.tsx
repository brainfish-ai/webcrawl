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

const NODE_CHECK_SNIPPET = `import { createClient } from "@webcrawl/client";

const client = createClient({ apiKey: process.env.WEBCRAWL_API_KEY });

// 1. Discover public URLs on the site (POST /v1/map)
const mapped = await client.map({ url: "https://example.com", limit: 100 });
const urls = (mapped.links as string[]) ?? [];

// 2. Check HTTP statuses in one request (POST /v1/status-batch)
const res = await fetch("https://webcrawl.app/v1/status-batch", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.WEBCRAWL_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ urls }),
});
const { results } = (await res.json()) as {
  results: { url: string; statusCode: number; ok: boolean }[];
};

const broken = results.filter((r) => !r.ok);
console.log(broken);`;

const CURL_MAP = `curl -s -X POST https://webcrawl.app/v1/map \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com","limit":100}'`;

const CURL_STATUS = `curl -s -X POST https://webcrawl.app/v1/status-batch \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"urls":["https://example.com","https://example.com/missing"]}'`;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
  markdownAlternate: true,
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
        <h1>Broken Link Checker API and Online Tool</h1>
        <p>{tool.blurb}</p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />

      <BrokenLinkCheckerWidget />

      <section className="seo-section">
        <h2>Check broken links from Node.js or any API client</h2>
        <p>
          Use <code>POST /v1/map</code> to{" "}
          <a href="/tools/website-url-extractor">find all URLs on a website</a>, then{" "}
          <code>POST /v1/status-batch</code> to read each HTTP status in one credit-priced request.
          From Node, <code>@webcrawl/client</code> wraps map; status-batch is a plain authenticated
          fetch (same pattern works from Python, Go, or curl).
        </p>
        <h3>Node.js (@webcrawl/client + status-batch)</h3>
        <CodeSnippetEditor code={NODE_CHECK_SNIPPET} language="typescript" label="TypeScript" />
        <h3>curl map</h3>
        <CodeSnippetEditor code={CURL_MAP} language="shell" label="Shell" />
        <h3>curl status-batch</h3>
        <CodeSnippetEditor code={CURL_STATUS} language="shell" label="Shell" />
        <p>
          See <a href="/docs/map">map docs</a>, <a href="/crawl">Webcrawl crawl</a>, and the{" "}
          <a href="/docs">API docs</a> for limits and authentication.
        </p>
      </section>

      <section className="seo-section">
        <h2>Looking for broken-link-checker on npm?</h2>
        <p>
          <a href="https://www.npmjs.com/package/broken-link-checker" rel="noopener noreferrer">
            broken-link-checker
          </a>{" "}
          on npm is a popular open source Node library and CLI for finding broken links and missing
          images in HTML. It ships as a programmatic API plus a{" "}
          <code>blc</code> command (for example site-wide checks with{" "}
          <code>blc http://yoursite.com -ro</code>). Source and docs live on{" "}
          <a href="https://github.com/stevenvachon/broken-link-checker" rel="noopener noreferrer">
            GitHub
          </a>
          .
        </p>
        <p>
          Choose that package when you want to run a local Node crawler yourself. Prefer a hosted
          API when you do not want to operate a crawler, need the same check from any language, or
          want a quick CSV export from this online tool after mapping the site.
        </p>
      </section>

      <section className="seo-section">
        <h2>How link checking works</h2>
        <p>
          Webcrawl discovers public URLs with <code>POST /v1/map</code> and checks each target with
          an SSRF-safe HTTP request (<code>HEAD</code> with automatic <code>GET</code> fallback on
          the free tool). For API runs, <code>POST /v1/status-batch</code> returns status codes for
          a URL list. Related:{" "}
          <a href="/tools/website-url-extractor">find all URLs on a website</a>,{" "}
          <a href="/tools/sitemap-generator">XML sitemap generator</a>,{" "}
          <a href="/crawl">crawl</a>, <a href="/docs/map">map docs</a>.
        </p>
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
