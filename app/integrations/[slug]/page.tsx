import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeoCrumbs, SeoFaq, SeoShell } from "../../_seo/SeoChrome";
import {
  CLIENT_MAP_TS,
  CLIENT_SCRAPE_TS,
  CLIENT_SEARCH_TS,
  CREWAI_SCRAPE_PY,
  getIntegration,
  INTEGRATIONS,
  MAKE_HTTP_STEPS,
  MCP_HOSTED_JSON,
  MCP_LOCAL_JSON,
  N8N_WORKFLOW_JSON,
  REST_SCRAPE_CURL,
  SETUP_COMMANDS,
  ZAPIER_CODE_JS,
} from "../../../src/content/integrations";
import {
  breadcrumbJsonLd,
  faqPageJsonLd,
  techArticleJsonLd,
} from "../../../src/seo/jsonld";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../../tools/tools.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export function generateStaticParams() {
  return INTEGRATIONS.map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getIntegration(slug);
  if (!item) return {};
  return pageMetadata({
    title: `${item.title} | Webcrawl`,
    description: item.description,
    path: item.href,
    type: "article",
    markdownAlternate: true,
  });
}

function IntegrationBody({ slug }: { slug: string }) {
  switch (slug) {
    case "claude-code":
      return (
        <>
          <h2>Install</h2>
          <pre>
            <code>{SETUP_COMMANDS.claude}</code>
          </pre>
          <p>Or add the hosted MCP server with the Claude CLI:</p>
          <pre>
            <code>{SETUP_COMMANDS.claudeMcpHosted}</code>
          </pre>
          <h2>Hosted MCP config</h2>
          <pre>
            <code>{MCP_HOSTED_JSON}</code>
          </pre>
          <h2>Local MCP with API key</h2>
          <pre>
            <code>{MCP_LOCAL_JSON}</code>
          </pre>
          <h2>Example prompts</h2>
          <ul>
            <li>Scrape https://example.com/docs and summarize install steps in Markdown.</li>
            <li>Map https://example.com and list the top documentation URLs.</li>
            <li>Search for Webcrawl MCP setup and open the official docs.</li>
          </ul>
          <h2>Troubleshooting</h2>
          <ul>
            <li>
              Run <code>{SETUP_COMMANDS.doctor}</code> and <code>{SETUP_COMMANDS.login}</code>.
            </li>
            <li>Confirm the client shows a webcrawl MCP server after restart.</li>
            <li>For local MCP, ensure <code>WEBCRAWL_API_KEY</code> is set in the server env.</li>
          </ul>
        </>
      );
    case "cursor":
      return (
        <>
          <h2>Install</h2>
          <pre>
            <code>{SETUP_COMMANDS.cursor}</code>
          </pre>
          <p>
            Cursor reads MCP servers from <code>~/.cursor/mcp.json</code> (and project-level MCP config when you use
            it).
          </p>
          <h2>mcp.json (hosted)</h2>
          <pre>
            <code>{MCP_HOSTED_JSON}</code>
          </pre>
          <h2>mcp.json (local)</h2>
          <pre>
            <code>{MCP_LOCAL_JSON}</code>
          </pre>
          <h2>REST from a custom tool</h2>
          <pre>
            <code>{REST_SCRAPE_CURL}</code>
          </pre>
          <h2>Example prompts</h2>
          <ul>
            <li>Use Webcrawl to scrape this PR&apos;s linked docs and quote the auth section.</li>
            <li>Map the competitor docs site and return URLs that mention pricing.</li>
          </ul>
          <h2>Troubleshooting</h2>
          <ul>
            <li>Reload MCP servers in Cursor after editing mcp.json.</li>
            <li>
              Prefer hosted MCP for interactive login; use <code>@webcrawl/mcp</code> when you want a key in env.
            </li>
          </ul>
        </>
      );
    case "codex":
      return (
        <>
          <h2>Install</h2>
          <pre>
            <code>{SETUP_COMMANDS.codex}</code>
          </pre>
          <p>
            Setup registers Codex MCP config (typically <code>~/.codex/mcp.json</code>) and skill files.
          </p>
          <h2>Hosted and local MCP</h2>
          <pre>
            <code>{MCP_HOSTED_JSON}</code>
          </pre>
          <pre>
            <code>{MCP_LOCAL_JSON}</code>
          </pre>
          <h2>Verify</h2>
          <pre>
            <code>{`${SETUP_COMMANDS.doctor}
${SETUP_COMMANDS.login}
npx webcrawl whoami`}</code>
          </pre>
          <h2>Example prompts</h2>
          <ul>
            <li>Scrape the OpenAPI reference and draft a TypeScript client method.</li>
            <li>Crawl the changelog section and list breaking changes since last month.</li>
          </ul>
        </>
      );
    case "vercel-ai-sdk":
      return (
        <>
          <h2>What exists</h2>
          <p>
            There is no official <code>@webcrawl/ai-sdk</code> package. In a Next.js or Vercel app using the Vercel AI
            SDK, call <code>@webcrawl/client</code> (or REST) from your own tool or route handler.
          </p>
          <h2>@webcrawl/client tool wrapper</h2>
          <pre>
            <code>{CLIENT_SCRAPE_TS}</code>
          </pre>
          <p>
            Wire that call into an AI SDK <code>tool</code> execute function, keep <code>WEBCRAWL_API_KEY</code> in
            server env, and never expose the key to the browser.
          </p>
          <h2>REST equivalent</h2>
          <pre>
            <code>{REST_SCRAPE_CURL}</code>
          </pre>
          <h2>Troubleshooting</h2>
          <ul>
            <li>Run scrape only on the server (Route Handler, Server Action, or workflow).</li>
            <li>Set <code>baseUrl</code> if you self-host the MIT engine.</li>
          </ul>
        </>
      );
    case "langchain":
      return (
        <>
          <h2>No official LangChain package</h2>
          <p>
            Webcrawl does not publish an official LangChain integration. Use <code>@webcrawl/client</code> or REST
            inside a custom LangChain tool or retriever you maintain.
          </p>
          <h2>Client scrape helper</h2>
          <pre>
            <code>{CLIENT_SCRAPE_TS}</code>
          </pre>
          <h2>Suggested tool surface</h2>
          <ul>
            <li>
              <code>webcrawl_search</code> → <code>POST /v1/search</code>
            </li>
            <li>
              <code>webcrawl_scrape</code> → <code>POST /v1/scrape</code>
            </li>
            <li>
              <code>webcrawl_map</code> → <code>POST /v1/map</code>
            </li>
          </ul>
          <p>
            Prefer MCP when your agent runtime speaks MCP. Prefer LangChain wrappers when your stack already centers on
            LangChain tools. Related frameworks: <a href="/integrations/llamaindex">LlamaIndex</a>,{" "}
            <a href="/integrations/crewai">CrewAI</a>,{" "}
            <a href="/integrations/openai-agents-sdk">OpenAI Agents SDK</a>, <a href="/integrations/mastra">Mastra</a>.
          </p>
        </>
      );
    case "n8n":
      return (
        <>
          <h2>HTTP Request node</h2>
          <p>
            We do not ship an official n8n community node. Use the built-in HTTP Request node against{" "}
            <code>https://webcrawl.app/v1/*</code>.
          </p>
          <h2>Example workflow JSON</h2>
          <pre>
            <code>{N8N_WORKFLOW_JSON}</code>
          </pre>
          <h2>Auth</h2>
          <pre>
            <code>{`Authorization: Bearer YOUR_API_KEY
# or
X-API-Key: YOUR_API_KEY`}</code>
          </pre>
          <h2>Monitors into n8n</h2>
          <p>
            Point a Webcrawl monitor webhook at an n8n webhook trigger to react to price or content changes. See{" "}
            <a href="/use-cases/price-monitoring">price monitoring</a>. Related automation guides:{" "}
            <a href="/integrations/make">Make</a> and <a href="/integrations/zapier">Zapier</a>.
          </p>
        </>
      );
    case "openai-agents-sdk":
      return (
        <>
          <h2>No official Agents SDK package</h2>
          <p>
            Webcrawl does not publish an OpenAI Agents SDK package. Define tool functions that call{" "}
            <code>@webcrawl/client</code> or REST, then register those tools with your agent.
          </p>
          <h2>Scrape helper</h2>
          <pre>
            <code>{CLIENT_SCRAPE_TS}</code>
          </pre>
          <h2>Search helper</h2>
          <pre>
            <code>{CLIENT_SEARCH_TS}</code>
          </pre>
          <h2>Suggested tool surface</h2>
          <ul>
            <li>
              <code>webcrawl_search</code> → <code>POST /v1/search</code>
            </li>
            <li>
              <code>webcrawl_scrape</code> → <code>POST /v1/scrape</code>
            </li>
            <li>
              <code>webcrawl_map</code> → <code>POST /v1/map</code>
            </li>
          </ul>
          <p>
            Prefer MCP when the client already speaks MCP. See{" "}
            <a href="/use-cases/ai-agent-web-access">AI agent web access</a> and{" "}
            <a href="/integrations/langchain">LangChain</a> for related patterns.
          </p>
        </>
      );
    case "mastra":
      return (
        <>
          <h2>No official Mastra package</h2>
          <p>
            There is no <code>@webcrawl/mastra</code> package. Inside a Mastra tool execute handler, call{" "}
            <code>@webcrawl/client</code> with a server-side <code>WEBCRAWL_API_KEY</code>.
          </p>
          <h2>Client scrape helper</h2>
          <pre>
            <code>{CLIENT_SCRAPE_TS}</code>
          </pre>
          <h2>Map docs before scraping</h2>
          <pre>
            <code>{CLIENT_MAP_TS}</code>
          </pre>
          <h2>REST equivalent</h2>
          <pre>
            <code>{REST_SCRAPE_CURL}</code>
          </pre>
          <p>
            Related: <a href="/integrations/vercel-ai-sdk">Vercel AI SDK</a>,{" "}
            <a href="/integrations/openai-agents-sdk">OpenAI Agents SDK</a>.
          </p>
        </>
      );
    case "llamaindex":
      return (
        <>
          <h2>No official LlamaIndex package</h2>
          <p>
            Webcrawl does not publish a LlamaIndex reader. Scrape Markdown with <code>@webcrawl/client</code>, then
            construct LlamaIndex documents from the returned text.
          </p>
          <h2>Discover then scrape</h2>
          <pre>
            <code>{CLIENT_MAP_TS}</code>
          </pre>
          <pre>
            <code>{CLIENT_SCRAPE_TS}</code>
          </pre>
          <h2>Ingestion tips</h2>
          <ul>
            <li>
              Prefer <code>POST /v1/map</code> before a wide crawl so you only index the URLs that matter.
            </li>
            <li>
              Use <code>POST /v1/parse</code> for PDFs you want in the same Markdown chunking path.
            </li>
            <li>
              See <a href="/use-cases/rag-knowledge-base">RAG knowledge base</a> and{" "}
              <a href="/use-cases/documentation-ingestion">documentation ingestion</a>.
            </li>
          </ul>
        </>
      );
    case "crewai":
      return (
        <>
          <h2>No official CrewAI package</h2>
          <p>
            Call the hosted REST API from a CrewAI tool you maintain. Python crews typically use{" "}
            <code>requests</code> or <code>httpx</code>.
          </p>
          <h2>Python scrape helper</h2>
          <pre>
            <code>{CREWAI_SCRAPE_PY}</code>
          </pre>
          <h2>Auth</h2>
          <pre>
            <code>{`Authorization: Bearer YOUR_API_KEY
# or
X-API-Key: YOUR_API_KEY`}</code>
          </pre>
          <h2>Suggested crew tools</h2>
          <ul>
            <li>
              Search → <code>POST /v1/search</code>
            </li>
            <li>
              Scrape → <code>POST /v1/scrape</code>
            </li>
            <li>
              Map → <code>POST /v1/map</code>
            </li>
          </ul>
          <p>
            Related agent frameworks: <a href="/integrations/langchain">LangChain</a>,{" "}
            <a href="/integrations/openai-agents-sdk">OpenAI Agents SDK</a>.
          </p>
        </>
      );
    case "make":
      return (
        <>
          <h2>HTTP module</h2>
          <p>
            We do not ship an official Make app. Use Make&apos;s HTTP module against{" "}
            <code>https://webcrawl.app/v1/*</code>.
          </p>
          <h2>Scrape module settings</h2>
          <pre>
            <code>{MAKE_HTTP_STEPS}</code>
          </pre>
          <h2>Auth</h2>
          <pre>
            <code>{`Authorization: Bearer YOUR_API_KEY
# or
X-API-Key: YOUR_API_KEY`}</code>
          </pre>
          <h2>Monitors into Make</h2>
          <p>
            Point a Webcrawl monitor webhook at a Make custom webhook module. See{" "}
            <a href="/use-cases/price-monitoring">price monitoring</a>. Similar HTTP automation:{" "}
            <a href="/integrations/n8n">n8n</a>, <a href="/integrations/zapier">Zapier</a>.
          </p>
        </>
      );
    case "zapier":
      return (
        <>
          <h2>Webhooks or Code by Zapier</h2>
          <p>
            We do not ship an official Zapier app. Use Webhooks by Zapier (Custom Request) or Code by Zapier to call{" "}
            <code>POST /v1/scrape</code>.
          </p>
          <h2>Code by Zapier example</h2>
          <pre>
            <code>{ZAPIER_CODE_JS}</code>
          </pre>
          <h2>Custom Request settings</h2>
          <ul>
            <li>
              URL: <code>https://webcrawl.app/v1/scrape</code>
            </li>
            <li>Method: POST</li>
            <li>
              Header <code>Authorization: Bearer YOUR_API_KEY</code>
            </li>
            <li>
              JSON body: <code>{`{"url":"https://example.com"}`}</code>
            </li>
          </ul>
          <p>
            Related: <a href="/integrations/make">Make</a>, <a href="/integrations/n8n">n8n</a>,{" "}
            <a href="/use-cases/lead-enrichment">lead enrichment</a>.
          </p>
        </>
      );
    default:
      return null;
  }
}

export default async function IntegrationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = getIntegration(slug);
  if (!item) notFound();

  return (
    <SeoShell
      jsonLd={[
        techArticleJsonLd({
          title: item.title,
          description: item.description,
          path: item.href,
        }),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Integrations", path: "/integrations" },
          { name: item.name, path: item.href },
        ]),
        faqPageJsonLd(item.faqs.map((f) => [f.question, f.answer] as const)),
      ]}
    >
      <header className="seo-head">
        <SeoCrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Integrations", href: "/integrations" },
            { name: item.name, href: item.href },
          ]}
        />
        <h1>{item.title}</h1>
        <p>{item.blurb}</p>
      </header>

      <section className="seo-section" style={{ borderTop: 0, paddingTop: 0 }}>
        <IntegrationBody slug={item.slug} />
      </section>

      <SeoFaq faqs={item.faqs} />

      <section className="seo-section">
        <h2>Next</h2>
        <div className="seo-cta">
          <a className="btn btn-violet" href="/signup">
            Get API key
          </a>
          <a className="btn btn-ghost" href="/agents">
            Agents overview
          </a>
          <a className="btn btn-ghost" href="/docs">
            Docs
          </a>
        </div>
      </section>
    </SeoShell>
  );
}
