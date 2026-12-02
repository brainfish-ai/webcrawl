import type { Metadata } from "next";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import { getTool } from "../../../src/content/tools";
import { getToolPrompt } from "../../../src/content/agent-prompts";
import PromptBlock from "../../_landing/PromptBlock";
import { WEBCRAWL_MCP_HOSTED } from "../../../src/content/webcrawl-facts";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  webApplicationJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import { CodeSnippetEditor } from "../_components/CodeSnippetEditor";
import { UrlExtractorWidget } from "../_components/ToolWidgets";
import "../../landing.css";
import "../tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const tool = getTool("website-url-extractor")!;
const toolPrompt = getToolPrompt("website-url-extractor")!;

const MAP_CURL = `curl -s -X POST https://webcrawl.app/v1/map \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com","limit":100}'`;

export const metadata: Metadata = pageMetadata({
  title: `${tool.title} | Webcrawl`,
  description: tool.description,
  path: tool.href,
  markdownAlternate: true,
});

export default function WebsiteUrlExtractorPage() {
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
        <h1>Find all URLs on a website</h1>
        <p>
          To find all URLs on a website, start with the site&apos;s public sitemap and robots.txt hints, then use a map
          call when you want a fast URL list without reading every page body. This free tool runs{" "}
          <code>POST /v1/map</code> for you, shows public URLs in a table, and lets you download CSV. The same map path is
          available over the API and MCP <code>web_map</code> for agents.
        </p>
      </header>

      <PromptBlock def={toolPrompt} size="compact" />


      <UrlExtractorWidget />

      <section className="seo-section">
        <h2>How to find all URLs on a website</h2>
        <p>
          Developers usually combine a few discovery methods. Use the ones that match whether you need a quick inventory,
          a sitemap file, or full page content.
        </p>
        <ol>
          <li>
            Open <code>/sitemap.xml</code> (and any sitemap index files it points to) for the publisher&apos;s URL list.
          </li>
          <li>
            Read <code>robots.txt</code> for <code>Sitemap:</code> lines that advertise additional sitemap URLs.
          </li>
          <li>
            Use Webcrawl map (this tool, <code>POST /v1/map</code>, or MCP <code>web_map</code>) for a fast public URL
            list without fetching every page body.
          </li>
          <li>
            Run a full <a href="/docs/crawl">crawl</a> when you need Markdown or other page content for many URLs, not
            only the list.
          </li>
        </ol>

        <h3>Method comparison</h3>
        <div className="tool-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Method</th>
                <th>What you get</th>
                <th>When to use it</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>/sitemap.xml</code> and sitemap indexes
                </td>
                <td>Publisher listed URLs (often with lastmod hints)</td>
                <td>You want the site&apos;s own inventory first</td>
              </tr>
              <tr>
                <td>
                  <code>robots.txt</code> <code>Sitemap:</code> lines
                </td>
                <td>Pointers to sitemap files</td>
                <td>The default sitemap path is empty or incomplete</td>
              </tr>
              <tr>
                <td>
                  Webcrawl map (<code>POST /v1/map</code> / this tool)
                </td>
                <td>Public URL list from sitemaps, robots hints, and links</td>
                <td>You need a fast table or CSV of pages to scrape next</td>
              </tr>
              <tr>
                <td>
                  Full <a href="/docs/crawl">crawl</a> (<code>POST /v1/crawl</code>)
                </td>
                <td>Page bodies (for example Markdown) for many URLs</td>
                <td>You already know you need content, not only discovery</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>curl (POST /v1/map)</h3>
        <CodeSnippetEditor code={MAP_CURL} language="shell" label="Shell" />

        <h3>Hosted MCP (web_map)</h3>
        <p>
          Connect an MCP client to the hosted server, then call <code>web_map</code> with a public <code>url</code>{" "}
          (optional <code>limit</code> and <code>search</code>). Same discovery path as <code>POST /v1/map</code>.
        </p>
        <CodeSnippetEditor code={WEBCRAWL_MCP_HOSTED} language="json" label="JSON" />

        <p>
          Related: <a href="/tools/sitemap-generator">XML sitemap generator</a>,{" "}
          <a href="/tools/broken-link-checker">broken link checker</a>,{" "}
          <a href="/tools/website-to-markdown">website to Markdown</a>, <a href="/docs/map">map docs</a>,{" "}
          <a href="/docs/crawl">crawl docs</a>.
        </p>
      </section>

      <section className="seo-section">
        <h2>Map vs crawl</h2>
        <p>
          URL extraction here uses <code>POST /v1/map</code> for discovery. It does not read every page body. When you
          need Markdown for many URLs, switch to <code>POST /v1/crawl</code> or scrape selected links after signup. See{" "}
          <a href="/glossary/web-crawling-vs-web-scraping">crawling vs scraping</a> and the{" "}
          <a href="/glossary/web-crawling">web crawling</a> glossary.
        </p>
      </section>

      <SeoFaq faqs={tool.faqs} />
    </SeoShell>
  );
}
