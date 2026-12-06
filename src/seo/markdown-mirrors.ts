/**
 * Clean markdown mirrors for public content pages, served at the same path with a .md suffix.
 */

import { getAllPosts, getPost, stripShortcodes } from "../blog/posts";
import {
  ALTERNATIVES_HUB_DESCRIPTION,
  ALTERNATIVES_HUB_FAQS,
  ALTERNATIVES_HUB_H1,
  ALTERNATIVES_HUB_INTRO,
  ALTERNATIVES_HUB_TITLE,
  alternativesHubCompetitors,
} from "../content/alternatives-hub";
import {
  COMPETITORS,
  EXA_ALTERNATIVES_TITLE,
  EXA_COMPARE_TITLE,
  EXA_FIRECRAWL_THREE_WAY,
  FIRECRAWL_ALTERNATIVES_TITLE,
  FIRECRAWL_COMPARE_TITLE,
  JINA_ALTERNATIVES_TITLE,
  JINA_COMPARE_TITLE,
  TAVILY_ALTERNATIVES_TITLE,
  TAVILY_COMPARE_TITLE,
  getCompetitor,
  SCRAPERAPI_ALTERNATIVES_TITLE,
  SCRAPERAPI_COMPARE_TITLE,
  SCRAPLING_ALTERNATIVES_TITLE,
  SCRAPLING_COMPARE_TITLE,
  SERPAPI_ALTERNATIVES_TITLE,
  SERPAPI_COMPARE_TITLE,
} from "../content/competitors";
import {
  FIRECRAWL_ALTERNATIVES_INTRO,
  FIRECRAWL_ALTERNATIVES_OPEN_SOURCE,
  FIRECRAWL_ALTERNATIVES_PRICING,
  FIRECRAWL_ALTERNATIVES_RANKED,
  FIRECRAWL_ALTERNATIVES_CHECKED,
} from "../content/firecrawl-alternatives";
import { DOCS_NAV, DOCS_PAGES, getDocsPageByHref } from "../content/docs-pages";
import { GLOSSARY, GLOSSARY_HUB, getGlossaryTerm } from "../content/glossary";
import { INTEGRATIONS, getIntegration } from "../content/integrations";
import { PRODUCT_LANDERS, getProductLander } from "../content/product-landers";
import { KEYWORD_LANDERS, getKeywordLanderByHref } from "../content/keyword-landers";
import {
  HOME_PROMPT,
  getToolPrompt,
  getUseCasePrompt,
  promptToMarkdown,
} from "../content/agent-prompts";
import { getTool } from "../content/tools";
import { USE_CASE_PAGES, getUseCasePage } from "../content/use-case-pages";
import { WEBCRAWL, WEBCRAWL_MCP_HOSTED } from "../content/webcrawl-facts";
import {
  absoluteUrl,
  GITHUB_ENGINE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  NPM_MCP,
  NPM_WEBCRAWL,
  SITE_NAME,
  SITE_URL,
} from "./site";

function stripTrailingSlash(path: string): string {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

function homeMarkdown(): string {
  return [
    `# ${HOME_TITLE}`,
    "",
    HOME_DESCRIPTION,
    "",
    "Webcrawl is Brainfish's open-source, MIT-licensed Firecrawl alternative. Agents get live web access through scrape, crawl, map, search and extract on one API or MCP server. Hosted at webcrawl.app, or self-host the engine.",
    "",
    "Paste a short prompt into your coding agent to connect Webcrawl MCP or the API and run a real crawl.",
    "",
    promptToMarkdown(HOME_PROMPT).trim(),
    "",
    "## Product",
    "",
    `- ${mdLink("Scrape", "/scrape")}`,
    `- ${mdLink("Crawl", "/crawl")}`,
    `- ${mdLink("Search", "/search")}`,
    `- ${mdLink("Map", "/map")}`,
    `- ${mdLink("URL to Markdown", "/url-to-markdown")}`,
    `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
    `- ${mdLink("Web search MCP", "/mcp/web-search")}`,
    `- ${mdLink("Docs", "/docs")}`,
    `- ${mdLink("Pricing", "/pricing")}`,
    `- ${mdLink("Agents / MCP", "/agents")}`,
    "",
    "## Open source",
    "",
    `- Engine: ${GITHUB_ENGINE}`,
    `- npm: ${NPM_WEBCRAWL}`,
    `- MCP package: ${NPM_MCP}`,
    "",
    `HTML: ${SITE_URL}/`,
    "",
  ].join("\n");
}

function mdLink(label: string, path: string): string {
  return `[${label}](${absoluteUrl(path)})`;
}

function faqBlock(faqs: { question: string; answer: string }[]): string {
  if (!faqs.length) return "";
  return [
    "## FAQ",
    "",
    ...faqs.flatMap((f) => [`### ${f.question}`, "", f.answer, ""]),
  ].join("\n");
}

function docsMarkdown(href: string): string | null {
  const page = getDocsPageByHref(href);
  if (!page) return null;
  const nav = DOCS_NAV.map((item) => `- ${mdLink(item.nav, item.href)}`).join("\n");
  return `${page.markdown.trim()}\n\n## Docs index\n\n${nav}\n\nHTML: ${absoluteUrl(page.href)}\n`;
}

function landerMarkdown(slug: string): string | null {
  const page = getProductLander(slug);
  if (!page) return null;
  return [
    `# ${page.headline}`,
    "",
    page.lead,
    "",
    "## Why agents use it",
    "",
    ...page.valueProps.map((v) => `- ${v}`),
    "",
    `## ${page.exampleTitle}`,
    "",
    "```bash",
    page.example,
    "```",
    "",
    `Endpoint: \`${page.endpoint}\`. Credits: ${page.credits}.`,
    "",
    `Docs: ${mdLink(page.docsHref, page.docsHref)}.`,
    `GitHub: ${WEBCRAWL.github}.`,
    `Sign up: ${mdLink("/signup", "/signup")}.`,
    "",
    ...(page.related?.length
      ? [`Related: ${page.related.map((r) => mdLink(r.label, r.href)).join(", ")}.`, ""]
      : []),
    faqBlock(page.faqs),
    `HTML: ${absoluteUrl(page.href)}`,
    "",
  ].join("\n");
}

function keywordLanderMarkdown(href: string): string | null {
  const page = getKeywordLanderByHref(href);
  if (!page) return null;
  return [
    `# ${page.name}`,
    "",
    page.lead,
    "",
    "## How to call it",
    "",
    ...page.examples.flatMap((ex) => [`### ${ex.title}`, "", "```", ex.code, "```", ""]),
    page.endpointNote,
    "",
    `Docs: ${mdLink(page.docsHref, page.docsHref)}.`,
    `GitHub: ${WEBCRAWL.github}.`,
    `Sign up: ${mdLink("/signup", "/signup")}.`,
    "",
    `## ${page.whyHeading}`,
    "",
    ...page.valueProps.map((v) => `- ${v}`),
    "",
    ...page.sections.flatMap((s) => [`## ${s.title}`, "", s.body, ""]),
    page.related.length
      ? `Related: ${page.related.map((r) => mdLink(r.label, r.href)).join(", ")}.`
      : "",
    "",
    faqBlock(page.faqs),
    `HTML: ${absoluteUrl(page.href)}`,
    "",
  ].join("\n");
}

function websiteUrlExtractorMarkdown(): string {
  const tool = getTool("website-url-extractor")!;
  const prompt = getToolPrompt("website-url-extractor");
  return [
    `# ${tool.title}`,
    "",
    tool.description,
    "",
    "To find all URLs on a website, start with the site's public sitemap and robots.txt hints, then use a map call when you want a fast URL list without reading every page body. This free tool runs `POST /v1/map` for you, shows public URLs in a table, and lets you download CSV. The same map path is available over the API and MCP `web_map` for agents.",
    "",
    ...(prompt ? [promptToMarkdown(prompt).trim(), ""] : []),
    `Endpoint: \`${tool.endpoint}\`.`,
    "",
    "## How to find all URLs on a website",
    "",
    "1. Open `/sitemap.xml` (and any sitemap index files it points to).",
    "2. Read `robots.txt` for `Sitemap:` lines that advertise additional sitemap URLs.",
    "3. Use Webcrawl map (this tool, `POST /v1/map`, or MCP `web_map`) for a fast public URL list.",
    "4. Run a full crawl when you need page content for many URLs, not only the list.",
    "",
    "### Method comparison",
    "",
    "| Method | What you get | When to use it |",
    "| --- | --- | --- |",
    "| `/sitemap.xml` and sitemap indexes | Publisher listed URLs | You want the site's own inventory first |",
    "| `robots.txt` `Sitemap:` lines | Pointers to sitemap files | The default sitemap path is empty or incomplete |",
    "| Webcrawl map (`POST /v1/map` / this tool) | Public URL list from sitemaps, robots hints, and links | You need a fast table or CSV of pages to scrape next |",
    "| Full crawl (`POST /v1/crawl`) | Page bodies for many URLs | You need content, not only discovery |",
    "",
    "### curl (POST /v1/map)",
    "",
    "```bash",
    `curl -s -X POST https://webcrawl.app/v1/map \\`,
    `  -H "Authorization: Bearer YOUR_API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"url":"https://example.com","limit":100}'`,
    "```",
    "",
    "### Hosted MCP (web_map)",
    "",
    "Connect an MCP client, then call `web_map` with a public `url` (optional `limit` and `search`).",
    "",
    "```json",
    WEBCRAWL_MCP_HOSTED,
    "```",
    "",
    "## Map vs crawl",
    "",
    "Map discovers public URLs without reading every page body. Crawl reads pages when you need Markdown or other content for many URLs.",
    "",
    `Related: ${mdLink("XML sitemap generator", "/tools/sitemap-generator")}, ${mdLink("broken link checker", "/tools/broken-link-checker")}, ${mdLink("website to Markdown", "/tools/website-to-markdown")}, ${mdLink("map docs", "/docs/map")}, ${mdLink("crawl docs", "/docs/crawl")}.`,
    "",
    faqBlock(tool.faqs),
    `HTML: ${absoluteUrl(tool.href)}`,
    "",
  ].join("\n");
}

function brokenLinkCheckerMarkdown(): string {
  const tool = getTool("broken-link-checker")!;
  const prompt = getToolPrompt("broken-link-checker");
  return [
    `# ${tool.title}`,
    "",
    tool.description,
    "",
    tool.blurb,
    "",
    ...(prompt ? [promptToMarkdown(prompt).trim(), ""] : []),
    `Endpoint: \`${tool.endpoint}\`.`,
    "",
    "## Check broken links from Node.js or any API client",
    "",
    "Use `POST /v1/map` to find all URLs on a website, then `POST /v1/status-batch` to read each HTTP status. From Node, `@webcrawl/client` wraps map; status-batch is a plain authenticated fetch.",
    "",
    "### Node.js (@webcrawl/client + status-batch)",
    "",
    "```ts",
    `import { createClient } from "@webcrawl/client";`,
    "",
    `const client = createClient({ apiKey: process.env.WEBCRAWL_API_KEY });`,
    "",
    `const mapped = await client.map({ url: "https://example.com", limit: 100 });`,
    `const urls = (mapped.links as string[]) ?? [];`,
    "",
    `const res = await fetch("https://webcrawl.app/v1/status-batch", {`,
    `  method: "POST",`,
    `  headers: {`,
    "    Authorization: `Bearer ${process.env.WEBCRAWL_API_KEY}`,",
    `    "Content-Type": "application/json",`,
    `  },`,
    `  body: JSON.stringify({ urls }),`,
    `});`,
    `const { results } = await res.json();`,
    `const broken = results.filter((r) => !r.ok);`,
    "```",
    "",
    "### curl map",
    "",
    "```bash",
    `curl -s -X POST https://webcrawl.app/v1/map \\`,
    `  -H "Authorization: Bearer YOUR_API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"url":"https://example.com","limit":100}'`,
    "```",
    "",
    "### curl status-batch",
    "",
    "```bash",
    `curl -s -X POST https://webcrawl.app/v1/status-batch \\`,
    `  -H "Authorization: Bearer YOUR_API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"urls":["https://example.com","https://example.com/missing"]}'`,
    "```",
    "",
    `Related: ${mdLink("find all URLs on a website", "/tools/website-url-extractor")}, ${mdLink("XML sitemap generator", "/tools/sitemap-generator")}, ${mdLink("crawl", "/crawl")}, ${mdLink("map docs", "/docs/map")}, ${mdLink("API docs", "/docs")}.`,
    "",
    "## Looking for broken-link-checker on npm?",
    "",
    "[broken-link-checker](https://www.npmjs.com/package/broken-link-checker) on npm is a popular open source Node library and CLI for finding broken links and missing images in HTML. It ships as a programmatic API plus a `blc` command (for example site-wide checks with `blc http://yoursite.com -ro`). Source and docs live on [GitHub](https://github.com/stevenvachon/broken-link-checker).",
    "",
    "Choose that package when you want to run a local Node crawler yourself. Prefer a hosted API when you do not want to operate a crawler, need the same check from any language, or want a quick CSV export from this online tool after mapping the site.",
    "",
    "## How link checking works",
    "",
    "Webcrawl discovers public URLs with `POST /v1/map` and checks each target with an SSRF-safe HTTP request (`HEAD` with automatic `GET` fallback on the free tool). For API runs, `POST /v1/status-batch` returns status codes for a URL list.",
    "",
    faqBlock(tool.faqs),
    `HTML: ${absoluteUrl(tool.href)}`,
    "",
  ].join("\n");
}

function blogMarkdown(slug: string): string | null {
  const post = getPost(slug);
  if (!post) return null;
  return [
    `# ${post.title}`,
    "",
    post.description,
    "",
    `Published: ${post.date}`,
    ...(post.dateModified !== post.date ? [`Updated: ${post.dateModified}`] : []),
    `Author: ${post.author}`,
    "",
    ...(post.tldr ? [`**TL;DR:** ${post.tldr}`, ""] : []),
    stripShortcodes(post.body).trim(),
    "",
    `HTML: ${absoluteUrl(`/blog/${post.slug}`)}`,
    "",
  ].join("\n");
}

function blogIndexMarkdown(): string {
  const posts = getAllPosts();
  return [
    `# ${SITE_NAME} blog`,
    "",
    "Posts about open-source web access for AI agents.",
    "",
    ...posts.map((p) => `- ${mdLink(p.title, `/blog/${p.slug}`)} (${p.date})`),
    "",
    `HTML: ${absoluteUrl("/blog")}`,
    "",
  ].join("\n");
}

function integrationMarkdown(slug: string): string | null {
  const item = getIntegration(slug);
  if (!item) return null;
  return [
    `# ${item.title}`,
    "",
    item.blurb,
    "",
    item.description,
    "",
    `Packages: ${item.packages.map((p) => `\`${p}\``).join(", ")}.`,
    "",
    faqBlock(item.faqs),
    `HTML: ${absoluteUrl(item.href)}`,
    "",
  ].join("\n");
}

function integrationsIndexMarkdown(): string {
  return [
    `# Integrations`,
    "",
    "Connect Webcrawl to agents, frameworks and automation tools.",
    "",
    ...INTEGRATIONS.map((i) => `- ${mdLink(i.name, i.href)}: ${i.blurb}`),
    "",
    `HTML: ${absoluteUrl("/integrations")}`,
    "",
  ].join("\n");
}

function useCaseMarkdown(slug: string): string | null {
  const page = getUseCasePage(slug);
  if (!page) return null;
  const prompt = getUseCasePrompt(slug);
  return [
    `# ${page.title}`,
    "",
    page.intro,
    "",
    ...(prompt ? [promptToMarkdown(prompt).trim(), ""] : []),
    "## Workflow",
    "",
    ...page.steps.map((s, i) => `${i + 1}. **${s.title}.** ${s.body}`),
    "",
    `## ${page.exampleTitle}`,
    "",
    "```bash",
    page.example,
    "```",
    "",
    faqBlock(page.faqs),
    `HTML: ${absoluteUrl(page.href)}`,
    "",
  ].join("\n");
}

function useCasesIndexMarkdown(): string {
  return [
    `# Use cases`,
    "",
    "Practical ways to give agents live web access with Webcrawl.",
    "",
    ...USE_CASE_PAGES.map((u) => `- ${mdLink(u.title, u.href)}`),
    "",
    `HTML: ${absoluteUrl("/use-cases")}`,
    "",
  ].join("\n");
}

function glossaryMarkdown(slug: string): string | null {
  const term = getGlossaryTerm(slug);
  if (!term) return null;
  const sections = (term.sections ?? []).flatMap((section) => {
    const block = [`## ${section.title}`, "", section.body, ""];
    if (section.exampleTitle && section.example) {
      block.push(`### ${section.exampleTitle}`, "", "```", section.example, "```", "");
    }
    return block;
  });
  return [
    `# ${term.title}`,
    "",
    term.description,
    "",
    term.body.trim(),
    "",
    ...sections,
    `## ${term.exampleTitle}`,
    "",
    "```",
    term.example,
    "```",
    "",
    faqBlock(term.faqs ?? []),
    term.related.length
      ? `Related: ${term.related.map((r) => mdLink(r.term, r.href)).join(", ")}.`
      : "",
    "",
    `HTML: ${absoluteUrl(term.href)}`,
    "",
  ].join("\n");
}

function glossaryIndexMarkdown(): string {
  return [
    `# Glossary`,
    "",
    GLOSSARY_HUB.intro,
    "",
    ...GLOSSARY.map((g) => `- ${mdLink(g.term, g.href)}`),
    "",
    `HTML: ${absoluteUrl("/glossary")}`,
    "",
  ].join("\n");
}

function alternativesHubMarkdown(): string {
  const competitors = alternativesHubCompetitors();
  const faqMd = ALTERNATIVES_HUB_FAQS.flatMap((f) => {
    const links = f.links.map((l) => mdLink(l.label, l.href)).join("; ");
    return [`### ${f.question}`, "", `${f.answer} See ${links}.`, ""];
  });
  return [
    `# ${ALTERNATIVES_HUB_H1}`,
    "",
    ALTERNATIVES_HUB_TITLE,
    "",
    ALTERNATIVES_HUB_DESCRIPTION,
    "",
    ALTERNATIVES_HUB_INTRO,
    "",
    "## Alternatives and comparisons",
    "",
    ...competitors.flatMap((c) => [
      `- ${mdLink(
        c.slug === "firecrawl" ? "Firecrawl alternatives" : `${c.name} alternative`,
        `/alternatives/${c.slug}`
      )} · ${mdLink(`Webcrawl vs ${c.name}`, `/compare/${c.slug}`)}`,
    ]),
    "",
    "## FAQ",
    "",
    ...faqMd,
    `HTML: ${absoluteUrl("/alternatives")}`,
    "",
  ].join("\n");
}

function alternativesMarkdown(slug: string): string | null {
  const competitor = getCompetitor(slug);
  if (!competitor) return null;
  const isFirecrawl = competitor.slug === "firecrawl";
  const isTavily = competitor.slug === "tavily";
  const isSerpapi = competitor.slug === "serpapi";
  const isScrapling = competitor.slug === "scrapling";
  const isScraperapi = competitor.slug === "scraperapi";
  const isExa = competitor.slug === "exa";
  const isJina = competitor.slug === "jina-reader";
  const heading = isFirecrawl
    ? FIRECRAWL_ALTERNATIVES_TITLE
    : isTavily
      ? TAVILY_ALTERNATIVES_TITLE
      : isSerpapi
        ? SERPAPI_ALTERNATIVES_TITLE
        : isScrapling
          ? SCRAPLING_ALTERNATIVES_TITLE
          : isScraperapi
            ? SCRAPERAPI_ALTERNATIVES_TITLE
            : isExa
              ? EXA_ALTERNATIVES_TITLE
              : isJina
                ? JINA_ALTERNATIVES_TITLE
                : `Best open-source ${competitor.altNoun} alternative for AI agents`;

  const ranked = isFirecrawl
    ? [
        "## Firecrawl alternatives compared",
        "",
        FIRECRAWL_ALTERNATIVES_INTRO,
        "",
        `Facts checked ${FIRECRAWL_ALTERNATIVES_CHECKED}.`,
        "",
        "| # | Product | License | MCP | Self-host | Free tier | Best for |",
        "| --- | --- | --- | --- | --- | --- | --- |",
        ...FIRECRAWL_ALTERNATIVES_RANKED.map(
          (row) =>
            `| ${row.rank} | ${mdLink(row.name, row.href)} | ${row.license} | ${row.mcp} | ${row.selfHost} | ${row.freeTier} | ${row.bestFor} |`
        ),
        "",
        ...FIRECRAWL_ALTERNATIVES_RANKED.map((row) => `${row.rank}. **${row.name}.** ${row.note}`),
        "",
        "## Open source and self-hosted Firecrawl alternatives",
        "",
        FIRECRAWL_ALTERNATIVES_OPEN_SOURCE,
        "",
        "## Pricing and credits",
        "",
        FIRECRAWL_ALTERNATIVES_PRICING,
        "",
      ]
    : [];

  return [
    `# ${heading}`,
    "",
    competitor.alternativesIntro,
    "",
    ...ranked,
    `## What ${competitor.name} is`,
    "",
    competitor.whatItIs,
    "",
    faqBlock(competitor.faqs),
    ...(isFirecrawl
      ? [
          "## Related pages",
          "",
          `- ${mdLink("Webcrawl vs Firecrawl", "/compare/firecrawl")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Open-source Firecrawl alternative blog", "/blog/open-source-firecrawl-alternative")}`,
          `- ${mdLink("Open source web scraping tools", "/blog/best-open-source-web-scraping-tools")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("Docs", "/docs")}`,
          "",
        ]
      : []),
    `Sources checked ${competitor.pricingChecked}.`,
    "",
    `HTML: ${absoluteUrl(`/alternatives/${competitor.slug}`)}`,
    "",
  ].join("\n");
}

function compareMarkdown(slug: string): string | null {
  const competitor = getCompetitor(slug);
  if (!competitor) return null;
  const isFirecrawl = competitor.slug === "firecrawl";
  const isTavily = competitor.slug === "tavily";
  const isSerpapi = competitor.slug === "serpapi";
  const isScrapling = competitor.slug === "scrapling";
  const isScraperapi = competitor.slug === "scraperapi";
  const isExa = competitor.slug === "exa";
  const isJina = competitor.slug === "jina-reader";
  const heading = isFirecrawl
    ? FIRECRAWL_COMPARE_TITLE
    : isTavily
      ? TAVILY_COMPARE_TITLE
      : isSerpapi
        ? SERPAPI_COMPARE_TITLE
        : isScrapling
          ? SCRAPLING_COMPARE_TITLE
          : isScraperapi
            ? SCRAPERAPI_COMPARE_TITLE
            : isExa
              ? EXA_COMPARE_TITLE
              : isJina
                ? JINA_COMPARE_TITLE
        : `Webcrawl vs ${competitor.name}`;
  const comparisonSnapshot = isExa
    ? [
        "## Comparison snapshot",
        "",
        "| Topic | Exa | Firecrawl | Webcrawl |",
        "| --- | --- | --- | --- |",
        ...EXA_FIRECRAWL_THREE_WAY.map(
          (row) => `| ${row.topic} | ${row.exa} | ${row.firecrawl} | ${row.webcrawl} |`
        ),
        "",
      ]
    : [
        "## Comparison snapshot",
        "",
        `| Topic | Webcrawl | ${competitor.name} |`,
        `| --- | --- | --- |`,
        `| Open source | ${WEBCRAWL.openSource} | ${competitor.table.openSource} |`,
        `| Self-hostable | ${WEBCRAWL.selfHostable} | ${competitor.table.selfHostable} |`,
        `| MCP | ${WEBCRAWL.mcp} | ${competitor.table.mcp} |`,
        `| Free tier | ${WEBCRAWL.freeCredits} | ${competitor.table.freeTier} |`,
        `| Paid plans | ${WEBCRAWL.paidPlans} | ${competitor.table.paidPlans} |`,
        `| Capabilities | ${WEBCRAWL.endpoints} | ${competitor.table.coreCapabilities} |`,
        "",
      ];

  return [
    `# ${heading}`,
    "",
    ...(isExa
      ? ["Exa vs Firecrawl compared.", ""]
      : isFirecrawl || isTavily || isSerpapi || isScrapling || isScraperapi || isJina
        ? [`Webcrawl vs ${competitor.name}.`, ""]
        : []),
    competitor.compareIntro,
    "",
    `## What ${competitor.name} is`,
    "",
    competitor.whatItIs,
    "",
    ...comparisonSnapshot,
    faqBlock(competitor.faqs),
    ...(isFirecrawl
      ? [
          "## Related pages",
          "",
          `- ${mdLink("Firecrawl alternatives", "/alternatives/firecrawl")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Open-source Firecrawl alternative blog", "/blog/open-source-firecrawl-alternative")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("Scrape", "/scrape")}`,
          `- ${mdLink("Docs", "/docs")}`,
          "",
        ]
      : []),
    ...(isTavily
      ? [
          "## Related pages",
          "",
          `- ${mdLink("Tavily alternatives", "/alternatives/tavily")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Search", "/search")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("URL to Markdown", "/url-to-markdown")}`,
          `- ${mdLink("How to give an AI agent web access", "/blog/how-to-give-ai-agent-web-access")}`,
          `- ${mdLink("Docs", "/docs")}`,
          "",
        ]
      : []),
    ...(isSerpapi
      ? [
          "## Related pages",
          "",
          `- ${mdLink("SerpAPI alternatives", "/alternatives/serpapi")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Tavily alternatives", "/alternatives/tavily")}`,
          `- ${mdLink("Search", "/search")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("URL to Markdown", "/url-to-markdown")}`,
          `- ${mdLink("How to give an AI agent web access", "/blog/how-to-give-ai-agent-web-access")}`,
          `- ${mdLink("Docs", "/docs")}`,
          "",
        ]
      : []),
    ...(isScrapling
      ? [
          "## Related pages",
          "",
          `- ${mdLink("Scrapling alternatives", "/alternatives/scrapling")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("URL to Markdown", "/url-to-markdown")}`,
          `- ${mdLink("Docs", "/docs")}`,
          "",
        ]
      : []),
    ...(isScraperapi
      ? [
          "## Related pages",
          "",
          `- ${mdLink("ScraperAPI alternatives", "/alternatives/scraperapi")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("URL to Markdown", "/url-to-markdown")}`,
          `- ${mdLink("Best web scraping APIs for LLMs", "/blog/best-web-scraping-apis-for-llms")}`,
          `- ${mdLink("Docs", "/docs")}`,
          "",
        ]
      : []),
    ...(isExa
      ? [
          "## Related pages",
          "",
          `- ${mdLink("Exa alternatives", "/alternatives/exa")}`,
          `- ${mdLink("Firecrawl alternatives", "/alternatives/firecrawl")}`,
          `- ${mdLink("Webcrawl vs Firecrawl", "/compare/firecrawl")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Tavily alternatives", "/alternatives/tavily")}`,
          `- ${mdLink("Search", "/search")}`,
          `- ${mdLink("Web search MCP", "/mcp/web-search")}`,
          `- ${mdLink("MCP docs", "/docs/mcp")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("URL to Markdown", "/url-to-markdown")}`,
          `- ${mdLink("HTML to Markdown", "/glossary/html-to-markdown")}`,
          `- ${mdLink("HTML to Markdown tool", "/tools/html-to-markdown")}`,
          `- ${mdLink("How to give an AI agent web access", "/blog/how-to-give-ai-agent-web-access")}`,
          `- ${mdLink("Docs", "/docs")}`,
          `- [GitHub](${GITHUB_ENGINE})`,
          "",
        ]
      : []),
    ...(isJina
      ? [
          "## Related pages",
          "",
          `- ${mdLink("Jina Reader alternative", "/alternatives/jina-reader")}`,
          `- ${mdLink("Alternatives hub", "/alternatives")}`,
          `- ${mdLink("Tavily alternatives", "/alternatives/tavily")}`,
          `- ${mdLink("Web search MCP", "/mcp/web-search")}`,
          `- ${mdLink("Web scraping API", "/web-scraping-api")}`,
          `- ${mdLink("URL to Markdown", "/url-to-markdown")}`,
          `- ${mdLink("HTML to Markdown", "/glossary/html-to-markdown")}`,
          `- ${mdLink("HTML to Markdown tool", "/tools/html-to-markdown")}`,
          `- ${mdLink("Docs", "/docs")}`,
          "",
        ]
      : []),
    `Sources checked ${competitor.pricingChecked}.`,
    "",
    `HTML: ${absoluteUrl(`/compare/${competitor.slug}`)}`,
    "",
  ].join("\n");
}

/** Normalize a request path that may include a trailing .md */
export function htmlPathFromMarkdownRequest(pathname: string): string {
  let path = stripTrailingSlash(pathname);
  if (path.endsWith(".md")) path = path.slice(0, -3);
  if (!path.startsWith("/")) path = `/${path}`;
  if (path === "") path = "/";
  return path;
}

export function getMarkdownMirror(pathname: string): string | null {
  const path = htmlPathFromMarkdownRequest(pathname);

  if (path === "/" || path === "/index") return homeMarkdown();

  if (path === "/docs" || path.startsWith("/docs/")) return docsMarkdown(path);

  const lander = PRODUCT_LANDERS.find((p) => p.href === path);
  if (lander) return landerMarkdown(lander.slug);

  const keyword = KEYWORD_LANDERS.find((p) => p.href === path);
  if (keyword) return keywordLanderMarkdown(keyword.href);

  if (path === "/blog") return blogIndexMarkdown();
  if (path.startsWith("/blog/")) return blogMarkdown(path.slice("/blog/".length));

  if (path === "/integrations") return integrationsIndexMarkdown();
  if (path.startsWith("/integrations/")) return integrationMarkdown(path.slice("/integrations/".length));

  if (path === "/use-cases") return useCasesIndexMarkdown();
  if (path.startsWith("/use-cases/")) return useCaseMarkdown(path.slice("/use-cases/".length));

  if (path === "/glossary") return glossaryIndexMarkdown();
  if (path.startsWith("/glossary/")) return glossaryMarkdown(path.slice("/glossary/".length));

  if (path === "/alternatives") return alternativesHubMarkdown();
  if (path.startsWith("/alternatives/")) return alternativesMarkdown(path.slice("/alternatives/".length));

  if (path.startsWith("/compare/")) return compareMarkdown(path.slice("/compare/".length));

  if (path === "/tools/website-url-extractor") return websiteUrlExtractorMarkdown();
  if (path === "/tools/broken-link-checker") return brokenLinkCheckerMarkdown();

  return null;
}

/** HTML paths that have a .md mirror (for llms.txt). Does not include sitemap. */
export function listMarkdownMirrorPaths(): string[] {
  const paths = new Set<string>();
  paths.add("/");
  for (const page of DOCS_PAGES) paths.add(page.href);
  for (const page of PRODUCT_LANDERS) paths.add(page.href);
  for (const page of KEYWORD_LANDERS) paths.add(page.href);
  paths.add("/blog");
  for (const post of getAllPosts()) paths.add(`/blog/${post.slug}`);
  paths.add("/integrations");
  for (const item of INTEGRATIONS) paths.add(item.href);
  paths.add("/use-cases");
  for (const page of USE_CASE_PAGES) paths.add(page.href);
  paths.add("/glossary");
  for (const term of GLOSSARY) paths.add(term.href);
  paths.add("/alternatives");
  for (const c of COMPETITORS) {
    paths.add(`/alternatives/${c.slug}`);
    paths.add(`/compare/${c.slug}`);
  }
  paths.add("/tools/website-url-extractor");
  paths.add("/tools/broken-link-checker");
  return [...paths].sort();
}

export function markdownUrlForPath(path: string): string {
  const clean = stripTrailingSlash(path === "/" ? "/" : path);
  if (clean === "/") return `${SITE_URL}/index.md`;
  return `${SITE_URL}${clean}.md`;
}

export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";
