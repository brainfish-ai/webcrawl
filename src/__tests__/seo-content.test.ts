import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { TOOLS } from "../content/tools";
import { INTEGRATIONS } from "../content/integrations";
import { GLOSSARY } from "../content/glossary";
import { USE_CASE_PAGES } from "../content/use-case-pages";
import {
  ALTERNATIVES_HUB_DESCRIPTION,
  ALTERNATIVES_HUB_FAQS,
  ALTERNATIVES_HUB_H1,
  ALTERNATIVES_HUB_INTRO,
  ALTERNATIVES_HUB_TITLE,
} from "../content/alternatives-hub";
import {
  FIRECRAWL_ALTERNATIVES_INTRO,
  FIRECRAWL_ALTERNATIVES_OPEN_SOURCE,
  FIRECRAWL_ALTERNATIVES_PRICING,
  FIRECRAWL_ALTERNATIVES_RANKED,
} from "../content/firecrawl-alternatives";
import {
  FIRECRAWL_ALTERNATIVES_DESCRIPTION,
  FIRECRAWL_ALTERNATIVES_TITLE,
} from "../content/competitors";
import { DOCS_PAGES } from "../content/docs-pages";
import { PRODUCT_LANDERS } from "../content/product-landers";
import { KEYWORD_LANDERS } from "../content/keyword-landers";
import { SEO_STATIC_ROUTES } from "../seo/marketing-routes";
import { getMarkdownMirror, listMarkdownMirrorPaths } from "../seo/markdown-mirrors";
import { extractFaqsFromMarkdown, getPost } from "../blog/posts";
import { faqPageJsonLd } from "../seo/jsonld";
import { brandedPageTitle } from "../seo/site";

const BAD_DASH = /—|--/;
const BAD_SPA = /\bSPA\b/;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Strip fenced code blocks so CLI flags like `--agent` do not fail the dash rule. */
function stripCodeFences(md: string): string {
  return md.replace(/```[\s\S]*?```/g, "\n");
}

/** Drop markdown table separator rows (`| --- | --- |`) from prose checks. */
function stripTableSeparators(md: string): string {
  return md
    .split("\n")
    .filter((line) => !/^\s*\|?\s*:?-{3,}/.test(line))
    .join("\n");
}

function assertCleanProse(label: string, text: string) {
  // Drop YAML frontmatter, fenced code, and inline code so CLI flags stay allowed there.
  const withoutFm = text.replace(/^---[\s\S]*?---\s*/, "");
  const cleaned = stripTableSeparators(stripCodeFences(withoutFm)).replace(/`[^`]+`/g, "");
  assert.equal(BAD_DASH.test(cleaned), false, `${label}: ${cleaned.match(BAD_DASH)?.[0]} in ${cleaned.slice(0, 160)}`);
  assert.equal(BAD_SPA.test(cleaned), false, `${label}: contains SPA`);
}

describe("SEO marketing content rules", () => {
  it("registers the expected tool, integration, glossary and use-case routes", () => {
    assert.ok(TOOLS.length >= 7);
    assert.ok(INTEGRATIONS.some((i) => i.slug === "langchain"));
    assert.ok(GLOSSARY.some((g) => g.slug === "llms-txt"));
    assert.ok(USE_CASE_PAGES.some((u) => u.slug === "price-monitoring"));
    assert.ok(SEO_STATIC_ROUTES.includes("/tools/website-to-markdown"));
    assert.ok(SEO_STATIC_ROUTES.includes("/tools/html-to-markdown"));
    assert.ok(SEO_STATIC_ROUTES.includes("/tools/pdf-to-markdown"));
    assert.ok(SEO_STATIC_ROUTES.includes("/tools/docx-to-markdown"));
    assert.equal(FIRECRAWL_ALTERNATIVES_RANKED[0]?.name, "Webcrawl");
    assert.ok(FIRECRAWL_ALTERNATIVES_RANKED.some((row) => row.name === "Scrapling"));
    assert.match(FIRECRAWL_ALTERNATIVES_TITLE, /Firecrawl alternatives/i);
    assert.match(FIRECRAWL_ALTERNATIVES_DESCRIPTION, /Firecrawl alternatives/i);
  });

  it("keeps glossary definitions in the 150-700 word band", () => {
    for (const term of GLOSSARY) {
      const words = term.body.trim().split(/\s+/).length;
      assert.ok(words >= 150 && words <= 700, `${term.slug}: ${words} words`);
    }
  });

  it("includes docs split pages and product landers in SEO routes", () => {
    for (const href of [
      "/docs/scrape",
      "/docs/crawl",
      "/docs/map",
      "/docs/search",
      "/docs/extract",
      "/docs/mcp",
      "/docs/mcp-setup",
      "/docs/self-hosting",
      "/docs/sdks",
      "/docs/api",
      "/scrape",
      "/crawl",
      "/search",
      "/map",
      "/url-to-markdown",
      "/web-scraping-api",
      "/mcp/web-search",
    ]) {
      assert.ok((SEO_STATIC_ROUTES as readonly string[]).includes(href), `missing route ${href}`);
    }
    assert.equal(DOCS_PAGES.length, 11);
    assert.equal(PRODUCT_LANDERS.length, 4);
    assert.equal(KEYWORD_LANDERS.length, 3);
    assert.ok(listMarkdownMirrorPaths().includes("/"));
    assert.ok(listMarkdownMirrorPaths().includes("/docs/scrape"));
    assert.ok(listMarkdownMirrorPaths().includes("/url-to-markdown"));
    assert.ok(getMarkdownMirror("/")?.includes("Webcrawl"));
    assert.ok(getMarkdownMirror("/docs/scrape")?.includes("POST /v1/scrape"));
    assert.ok(getMarkdownMirror("/scrape")?.includes("Agents perform better"));
    assert.ok(getMarkdownMirror("/scrape")?.includes("crawl API"));
    assert.ok(getMarkdownMirror("/url-to-markdown")?.includes("POST /v1/scrape"));
  });

  it("makes /crawl the primary crawl API lander with FAQ JSON-LD signals", () => {
    const crawl = PRODUCT_LANDERS.find((p) => p.slug === "crawl")!;
    const scrape = PRODUCT_LANDERS.find((p) => p.slug === "scrape")!;
    assert.equal(crawl.title, "Crawl API: crawl a whole website to markdown | Webcrawl");
    assert.ok(brandedPageTitle(crawl.title).length <= 60, `title length ${brandedPageTitle(crawl.title).length}`);
    assert.ok(crawl.description.length >= 140 && crawl.description.length <= 160, `description length ${crawl.description.length}`);
    assert.match(crawl.headline, /crawl API/i);
    assert.match(crawl.headline, /web crawler API/i);
    assert.match(crawl.lead, /POST \/v1\/crawl/);
    assert.match(crawl.lead, /Markdown/);
    assert.match(crawl.example, /excludePaths/);
    assert.match(crawl.example, /maxPages":25/);

    const faqBlob = crawl.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [
      /What is a crawl API/i,
      /Crawl API vs scrape API/i,
      /crawl a site recursively/i,
      /AI agent or MCP/i,
    ]) {
      assert.match(faqBlob, topic);
    }
    assert.match(faqBlob, /web_crawl/);
    const faqLd = faqPageJsonLd(crawl.faqs.map((f) => [f.question, f.answer] as const));
    assert.equal(faqLd["@type"], "FAQPage");
    assert.equal((faqLd.mainEntity as unknown[]).length, crawl.faqs.length);

    assert.match(scrape.headline + "\n" + scrape.lead + "\n" + scrape.description, /single/i);
    assert.ok(scrape.related?.some((r) => r.href === "/crawl" && r.label === "crawl API"));

    const docsCrawl = DOCS_PAGES.find((p) => p.slug === "crawl")!;
    assert.match(docsCrawl.markdown, /\[crawl API\]\(\/crawl\)/);

    const mirror = getMarkdownMirror("/crawl")!;
    assert.match(mirror, /Crawl API: a web crawler API for whole websites/);
    assert.match(mirror, /What is a crawl API/);
    assert.match(mirror, /excludePaths/);

    const llms = readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    const full = readFileSync(path.join(ROOT, "public/llms-full.txt"), "utf8");
    assert.match(llms, /Crawl API: recursive whole-site crawl to Markdown: https:\/\/webcrawl\.app\/crawl/);
    assert.match(full, /Product crawl API: recursive whole-site crawl to Markdown: https:\/\/webcrawl\.app\/crawl/);
  });

  it("includes the second SEO batch routes", () => {
    for (const slug of [
      "openai-agents-sdk",
      "mastra",
      "llamaindex",
      "crewai",
      "make",
      "zapier",
    ]) {
      assert.ok(INTEGRATIONS.some((i) => i.slug === slug), `missing integration ${slug}`);
    }
    for (const slug of [
      "lead-enrichment",
      "competitor-monitoring",
      "ai-agent-web-access",
      "documentation-ingestion",
    ]) {
      assert.ok(USE_CASE_PAGES.some((u) => u.slug === slug), `missing use case ${slug}`);
    }
    for (const slug of [
      "web-crawling",
      "web-scraping",
      "headless-browser",
      "robots-txt",
      "sitemap",
      "html-to-markdown",
      "rate-limiting",
    ]) {
      assert.ok(GLOSSARY.some((g) => g.slug === slug), `missing glossary ${slug}`);
    }
    assert.ok(SEO_STATIC_ROUTES.includes("/integrations/zapier"));
    assert.ok(SEO_STATIC_ROUTES.includes("/use-cases/documentation-ingestion"));
    assert.ok(SEO_STATIC_ROUTES.includes("/glossary/rate-limiting"));
  });

  it("forbids em dashes, double hyphens, and SPA in rendered SEO prose", () => {
    for (const tool of TOOLS) {
      assertCleanProse(tool.slug, [tool.title, tool.intent, tool.description, tool.blurb, ...tool.faqs.flatMap((f) => [f.question, f.answer])].join("\n"));
    }
    for (const item of INTEGRATIONS) {
      assertCleanProse(
        item.slug,
        [item.name, item.title, item.description, item.blurb, ...item.faqs.flatMap((f) => [f.question, f.answer])].join("\n")
      );
    }
    for (const term of GLOSSARY) {
      assertCleanProse(
        term.slug,
        [
          term.term,
          term.title,
          term.description,
          term.body,
          term.exampleTitle,
          ...(term.sections ?? []).flatMap((s) => [s.title, s.body, s.exampleTitle ?? ""]),
          ...(term.faqs ?? []).flatMap((f) => [f.question, f.answer]),
        ].join("\n")
      );
    }
    for (const page of USE_CASE_PAGES) {
      assertCleanProse(
        page.slug,
        [
          page.title,
          page.description,
          page.intro,
          ...page.steps.flatMap((s) => [s.title, s.body]),
          page.exampleTitle,
          ...page.faqs.flatMap((f) => [f.question, f.answer]),
        ].join("\n")
      );
    }
    for (const page of DOCS_PAGES) {
      assertCleanProse(`docs-${page.slug}`, [page.title, page.heading, page.description, page.markdown].join("\n"));
    }
    for (const page of PRODUCT_LANDERS) {
      assertCleanProse(
        `lander-${page.slug}`,
        [
          page.title,
          page.description,
          page.headline,
          page.lead,
          ...page.valueProps,
          page.exampleTitle,
          ...page.faqs.flatMap((f) => [f.question, f.answer]),
          ...(page.related ?? []).map((r) => r.label),
        ].join("\n")
      );
    }
    for (const page of KEYWORD_LANDERS) {
      assertCleanProse(
        `keyword-${page.slug}`,
        [
          page.title,
          page.description,
          page.headline,
          page.lead,
          page.whyHeading,
          ...page.valueProps,
          ...page.sections.flatMap((s) => [s.title, s.body]),
          ...page.examples.map((e) => e.title),
          page.endpointNote,
          ...page.faqs.flatMap((f) => [f.question, f.answer]),
        ].join("\n")
      );
    }
    assertCleanProse("firecrawl-alternatives-intro", FIRECRAWL_ALTERNATIVES_INTRO);
    assertCleanProse("firecrawl-alternatives-open-source", FIRECRAWL_ALTERNATIVES_OPEN_SOURCE);
    assertCleanProse("firecrawl-alternatives-pricing", FIRECRAWL_ALTERNATIVES_PRICING);
    assertCleanProse(
      "firecrawl-alternatives-meta",
      [FIRECRAWL_ALTERNATIVES_TITLE, FIRECRAWL_ALTERNATIVES_DESCRIPTION].join("\n")
    );
    for (const row of FIRECRAWL_ALTERNATIVES_RANKED) {
      assertCleanProse(`firecrawl-alt-${row.rank}`, [row.name, row.license, row.mcp, row.selfHost, row.freeTier, row.bestFor, row.note].join("\n"));
    }
    assertCleanProse(
      "alternatives-hub",
      [
        ALTERNATIVES_HUB_TITLE,
        ALTERNATIVES_HUB_DESCRIPTION,
        ALTERNATIVES_HUB_H1,
        ALTERNATIVES_HUB_INTRO,
        ...ALTERNATIVES_HUB_FAQS.flatMap((f) => [f.question, f.answer, ...f.links.map((l) => l.label)]),
      ].join("\n")
    );
  });

  it("keeps alternatives hub title and description within SEO length bands", () => {
    assert.ok(ALTERNATIVES_HUB_TITLE.endsWith("| Webcrawl"));
    assert.ok(ALTERNATIVES_HUB_TITLE.length <= 60, `title length ${ALTERNATIVES_HUB_TITLE.length}`);
    assert.ok(ALTERNATIVES_HUB_DESCRIPTION.length <= 155, `description length ${ALTERNATIVES_HUB_DESCRIPTION.length}`);
    assert.ok(ALTERNATIVES_HUB_FAQS.length >= 2 && ALTERNATIVES_HUB_FAQS.length <= 5);
    const hubMd = getMarkdownMirror("/alternatives");
    assert.ok(hubMd);
    assert.match(hubMd!, /ScraperAPI alternatives/);
    assert.match(hubMd!, /Firecrawl alternatives/);
    assert.match(hubMd!, /Webcrawl vs Zyte/);
    assert.ok(listMarkdownMirrorPaths().includes("/alternatives"));
    const firecrawlAltMd = getMarkdownMirror("/alternatives/firecrawl");
    assert.ok(firecrawlAltMd);
    assert.match(firecrawlAltMd!, /Firecrawl alternatives: MIT scrape API/);
    assert.match(firecrawlAltMd!, /Pricing and credits/);
  });

  it("forbids em dashes, double hyphens, and SPA in blog posts outside code fences", () => {
    const dir = path.join(ROOT, "content/blog");
    const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
    assert.ok(files.includes("best-open-source-web-scraping-tools.md"));
    assert.ok(files.includes("best-mcp-servers-for-web-scraping.md"));
    assert.ok(files.includes("how-to-give-ai-agent-web-access.md"));
    assert.ok(files.includes("best-web-scraping-apis-for-llms.md"));
    for (const file of files) {
      const raw = readFileSync(path.join(dir, file), "utf8");
      assertCleanProse(file, raw);
    }
  });

  it("improves open source scraping tools CTR title, FAQ JSON-LD, and mirrors", () => {
    const post = getPost("best-open-source-web-scraping-tools");
    assert.ok(post);
    const branded = brandedPageTitle(post!.title);
    assert.equal(branded, "Open source web scraping tools and crawlers | Webcrawl");
    assert.ok(branded.length <= 60, `title length ${branded.length}`);
    assert.ok(post!.description.length <= 155, `description length ${post!.description.length}`);
    assert.match(post!.title + "\n" + post!.body, /open source web scraping tools/i);
    assert.match(post!.title + "\n" + post!.body, /open source web crawler/i);
    assert.match(post!.body, /LLM|AI agent/i);
    assert.match(post!.body, /\/compare\/scrapling/);
    assert.match(post!.body, /\/docs\/self-hosting/);
    assert.equal(post!.dateModified, "2026-11-19");
    assert.ok(post!.faqs.length >= 4);
    const faqLd = faqPageJsonLd(post!.faqs.map((f) => [f.question, f.answer] as const));
    assert.equal(faqLd["@type"], "FAQPage");
    assert.equal((faqLd.mainEntity as unknown[]).length, post!.faqs.length);
    assert.deepEqual(extractFaqsFromMarkdown(post!.body), post!.faqs);

    const mirror = getMarkdownMirror("/blog/best-open-source-web-scraping-tools");
    assert.ok(mirror);
    assert.match(mirror!, /## FAQ/);
    assert.match(mirror!, /Open source web scraping tools and crawlers/);
  });

  it("improves html-to-markdown CTR title, FAQ JSON-LD, and internal links", () => {
    const term = GLOSSARY.find((g) => g.slug === "html-to-markdown")!;
    assert.ok(term);
    const branded = brandedPageTitle(term.title);
    assert.equal(branded, "Convert HTML to Markdown for LLMs and RAG | Webcrawl");
    assert.ok(branded.length >= 50 && branded.length <= 60, `title length ${branded.length}`);
    assert.ok(term.description.length <= 155, `description length ${term.description.length}`);
    assert.match(term.title, /HTML to Markdown/i);
    assert.match(term.description, /LLM|RAG/i);
    assert.match(term.body, /POST \/v1\/scrape/);
    assert.match(term.body, /web_read|@webcrawl\/mcp|webcrawl scrape/);
    assert.ok(term.faqs && term.faqs.length >= 4 && term.faqs.length <= 6);
    const faqLd = faqPageJsonLd(term.faqs!.map((f) => [f.question, f.answer] as const));
    assert.equal(faqLd["@type"], "FAQPage");
    assert.equal((faqLd.mainEntity as unknown[]).length, term.faqs!.length);
    assert.ok(term.sections?.some((s) => /keeps and strips/i.test(s.title)));
    assert.ok(term.sections?.some((s) => s.example && /Getting started/.test(s.example)));
    assert.ok(term.related.some((r) => r.href === "/url-to-markdown"));
    assert.ok(term.related.some((r) => r.href === "/docs/scrape"));

    const mirror = getMarkdownMirror("/glossary/html-to-markdown");
    assert.ok(mirror);
    assert.match(mirror!, /## FAQ/);
    assert.match(mirror!, /Convert HTML to Markdown for LLMs and RAG/);
    assert.match(mirror!, /\/url-to-markdown/);

    const urlMd = KEYWORD_LANDERS.find((p) => p.slug === "url-to-markdown")!;
    assert.ok(urlMd.related.some((r) => r.href === "/glossary/html-to-markdown" && /HTML to Markdown/i.test(r.label)));
    assert.match(urlMd.sections.map((s) => s.body).join("\n"), /\/glossary\/html-to-markdown/);
    assert.ok(urlMd.related.some((r) => r.href === "/docs/mcp"));
    assert.match(getMarkdownMirror("/blog/how-to-give-ai-agent-web-access")!, /\/url-to-markdown/);

    const scrapeDocs = DOCS_PAGES.find((p) => p.slug === "scrape")!;
    assert.match(scrapeDocs.markdown, /\[HTML to Markdown\]\(\/glossary\/html-to-markdown\)/);

    const llms = readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    const full = readFileSync(path.join(ROOT, "public/llms-full.txt"), "utf8");
    assert.match(llms, /HTML to Markdown: https:\/\/webcrawl\.app\/glossary\/html-to-markdown/);
    assert.match(llms, /https:\/\/webcrawl\.app\/glossary\/html-to-markdown\.md/);
    assert.match(full, /HTML to Markdown: https:\/\/webcrawl\.app\/glossary\/html-to-markdown/);
  });

  it("includes browser-based markdown conversion tools in catalog and llms.txt", () => {
    const htmlTool = TOOLS.find((t) => t.slug === "html-to-markdown")!;
    const pdfTool = TOOLS.find((t) => t.slug === "pdf-to-markdown")!;
    const docxTool = TOOLS.find((t) => t.slug === "docx-to-markdown")!;

    assert.ok(htmlTool, "HTML to Markdown tool not found");
    assert.ok(pdfTool, "PDF to Markdown tool not found");
    assert.ok(docxTool, "DOCX to Markdown tool not found");

    assert.match(htmlTool.intent, /html to markdown/i);
    assert.match(pdfTool.intent, /pdf to markdown/i);
    assert.match(docxTool.intent, /word to markdown/i);

    assert.ok(htmlTool.faqs.length >= 4);
    assert.ok(pdfTool.faqs.length >= 4);
    assert.ok(docxTool.faqs.length >= 4);

    const llms = readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    assert.match(llms, /tools\/html-to-markdown/);
    assert.match(llms, /tools\/pdf-to-markdown/);
    assert.match(llms, /tools\/docx-to-markdown/);
  });

  it("improves website-url-extractor for find all URLs queries", () => {
    const tool = TOOLS.find((t) => t.slug === "website-url-extractor")!;
    assert.ok(tool);
    const branded = brandedPageTitle(tool.title);
    assert.equal(branded, "Find All URLs on a Website (Free URL Extractor) | Webcrawl");
    assert.ok(branded.length >= 45 && branded.length <= 60, `title length ${branded.length}`);
    assert.ok(tool.description.length >= 140 && tool.description.length <= 160, `description length ${tool.description.length}`);
    assert.match(tool.intent, /find all urls on a website/i);
    assert.match(tool.description, /table or CSV/i);
    assert.match(tool.description, /web_map|MCP/i);
    assert.ok(tool.faqs.length >= 5 && tool.faqs.length <= 8);
    const faqBlob = tool.faqs.map((f) => f.question).join("\n");
    assert.match(faqBlob, /find all URLs on a website/i);
    assert.match(faqBlob, /get all page URLs/i);
    assert.match(faqBlob, /CSV/i);
    assert.match(faqBlob, /map and crawl/i);
    assert.match(faqBlob, /not in the sitemap/i);
    const faqLd = faqPageJsonLd(tool.faqs.map((f) => [f.question, f.answer] as const));
    assert.equal(faqLd["@type"], "FAQPage");
    assert.equal((faqLd.mainEntity as unknown[]).length, tool.faqs.length);

    assert.ok(listMarkdownMirrorPaths().includes("/tools/website-url-extractor"));
    const mirror = getMarkdownMirror("/tools/website-url-extractor");
    assert.ok(mirror);
    assert.match(mirror!, /How to find all URLs on a website/);
    assert.match(mirror!, /POST \/v1\/map/);
    assert.match(mirror!, /web_map/);
    assert.match(mirror!, /sitemap\.xml/);
    assert.match(mirror!, /## FAQ/);
    assertCleanProse("website-url-extractor-mirror", mirror!);

    const crawling = GLOSSARY.find((g) => g.slug === "web-crawling")!;
    assert.ok(crawling.related.some((r) => r.href === "/tools/website-url-extractor" && /find all URLs/i.test(r.term)));

    const llms = readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    const full = readFileSync(path.join(ROOT, "public/llms-full.txt"), "utf8");
    assert.match(llms, /tools\/website-url-extractor\.md/);
    assert.match(full, /find all URLs on a website/i);
  });

  it("improves broken-link-checker for API and npm queries", () => {
    const tool = TOOLS.find((t) => t.slug === "broken-link-checker")!;
    assert.ok(tool);
    const branded = brandedPageTitle(tool.title);
    assert.equal(branded, "Broken Link Checker API and Online Tool | Webcrawl");
    assert.ok(branded.length >= 45 && branded.length <= 60, `title length ${branded.length}`);
    assert.ok(tool.description.length >= 140 && tool.description.length <= 165, `description length ${tool.description.length}`);
    assert.match(tool.intent, /broken link checker api/i);
    assert.match(tool.description, /\/v1\/map/i);
    assert.match(tool.description, /\/v1\/status-batch/i);
    assert.match(tool.description, /@webcrawl\/client|Node/i);
    assert.match(tool.blurb, /404|5xx/i);
    assert.match(tool.blurb, /online or from your code|from your code/i);
    assert.ok(tool.faqs.length >= 6 && tool.faqs.length <= 8);
    const faqBlob = tool.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    assert.match(faqBlob, /Is there a broken link checker API/i);
    assert.match(faqBlob, /npm\/Node\.js|Node\.js/i);
    assert.match(faqBlob, /whole site/i);
    assert.match(faqBlob, /status-batch/i);
    const faqLd = faqPageJsonLd(tool.faqs.map((f) => [f.question, f.answer] as const));
    assert.equal(faqLd["@type"], "FAQPage");
    assert.equal((faqLd.mainEntity as unknown[]).length, tool.faqs.length);

    assert.ok(listMarkdownMirrorPaths().includes("/tools/broken-link-checker"));
    const mirror = getMarkdownMirror("/tools/broken-link-checker");
    assert.ok(mirror);
    assert.match(mirror!, /Check broken links from Node\.js/);
    assert.match(mirror!, /POST \/v1\/map/);
    assert.match(mirror!, /POST \/v1\/status-batch/);
    assert.match(mirror!, /@webcrawl\/client/);
    assert.match(mirror!, /broken-link-checker/);
    assert.match(mirror!, /npmjs\.com\/package\/broken-link-checker/);
    assert.match(mirror!, /github\.com\/stevenvachon\/broken-link-checker/);
    assert.match(mirror!, /find all URLs on a website/);
    assert.match(mirror!, /sitemap-generator/);
    assert.match(mirror!, /## FAQ/);
    assertCleanProse("broken-link-checker-mirror", mirror!);
    assertCleanProse(
      "broken-link-checker-tool",
      [tool.title, tool.intent, tool.description, tool.blurb, ...tool.faqs.flatMap((f) => [f.question, f.answer])].join("\n")
    );

    const pageSrc = readFileSync(path.join(ROOT, "app/tools/broken-link-checker/page.tsx"), "utf8");
    assert.match(pageSrc, /Check broken links from Node\.js or any API client/);
    assert.match(pageSrc, /Looking for broken-link-checker on npm/);
    assert.match(pageSrc, /website-url-extractor/);
    assert.match(pageSrc, /sitemap-generator/);
    assert.match(pageSrc, /createClient/);
    assert.match(pageSrc, /status-batch/);
    assertCleanProse("broken-link-checker-page", stripCodeFences(pageSrc).replace(/`[^`]+`/g, ""));

    const llms = readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    const full = readFileSync(path.join(ROOT, "public/llms-full.txt"), "utf8");
    assert.match(llms, /tools\/broken-link-checker\.md/);
    assert.match(full, /Broken link checker API and online tool/i);
  });

  it("does not claim an official LangChain or n8n package", () => {
    const langchain = INTEGRATIONS.find((i) => i.slug === "langchain")!;
    const n8n = INTEGRATIONS.find((i) => i.slug === "n8n")!;
    assert.match(langchain.description + langchain.faqs.map((f) => f.answer).join(" "), /no official LangChain/i);
    assert.match(n8n.description + n8n.faqs.map((f) => f.answer).join(" "), /No official n8n/i);
  });

  it("does not claim official packages for new framework and automation integrations", () => {
    for (const slug of ["openai-agents-sdk", "mastra", "llamaindex", "crewai", "make", "zapier"]) {
      const item = INTEGRATIONS.find((i) => i.slug === slug)!;
      const blob = item.description + item.faqs.map((f) => f.answer).join(" ");
      assert.match(blob, /no official/i, slug);
    }
  });
});
