import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { KEYWORD_LANDERS } from "../content/keyword-landers";
import { COMPETITORS, getCompetitor } from "../content/competitors";
import { breadcrumbJsonLd, faqPageJsonLd } from "../seo/jsonld";
import { SEO_STATIC_ROUTES } from "../seo/marketing-routes";
import { getMarkdownMirror, listMarkdownMirrorPaths } from "../seo/markdown-mirrors";
import { brandedPageTitle, pageMetadata, TITLE_BRAND_SUFFIX } from "../seo/site";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BAD_DASH = /—|--/;

function stripCodeFences(md: string): string {
  return md.replace(/```[\s\S]*?```/g, "\n");
}

function assertCleanProse(label: string, text: string) {
  const cleaned = stripCodeFences(text).replace(/`[^`]+`/g, "");
  assert.equal(BAD_DASH.test(cleaned), false, `${label}: ${cleaned.match(BAD_DASH)?.[0]}`);
}

describe("keyword landers", () => {
  it("registers the three keyword routes with | Webcrawl titles", () => {
    assert.equal(KEYWORD_LANDERS.length, 3);
    const hrefs = KEYWORD_LANDERS.map((p) => p.href);
    assert.deepEqual(hrefs.sort(), ["/mcp/web-search", "/url-to-markdown", "/web-scraping-api"].sort());
    for (const page of KEYWORD_LANDERS) {
      assert.ok((SEO_STATIC_ROUTES as readonly string[]).includes(page.href), page.href);
      const meta = pageMetadata({
        title: page.title,
        description: page.description,
        path: page.href,
        markdownAlternate: true,
      });
      assert.equal(meta.title, page.title);
      assert.equal(meta.openGraph.title, brandedPageTitle(page.title));
      assert.match(meta.openGraph.title as string, new RegExp(`${TITLE_BRAND_SUFFIX}$`));
      assert.equal(meta.alternates.types?.["text/markdown"], `https://webcrawl.app${page.href}.md`);
      assert.ok(page.faqs.length >= 3);
      assert.ok(page.examples.length >= 1);
    }
  });

  it("emits valid FAQPage and BreadcrumbList JSON-LD", () => {
    for (const page of KEYWORD_LANDERS) {
      const crumbs = breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: page.name, path: page.href },
      ]);
      const faq = faqPageJsonLd(page.faqs.map((f) => [f.question, f.answer] as const));
      for (const block of [crumbs, faq]) {
        assert.doesNotThrow(() => JSON.parse(JSON.stringify(block)));
        assert.equal(BAD_DASH.test(JSON.stringify(block)), false);
      }
      assert.equal(crumbs["@type"], "BreadcrumbList");
      assert.equal(faq["@type"], "FAQPage");
      assert.ok(Array.isArray(faq.mainEntity) && faq.mainEntity.length === page.faqs.length);
    }
  });

  it("serves markdown mirrors and lists them", () => {
    for (const page of KEYWORD_LANDERS) {
      assert.ok(listMarkdownMirrorPaths().includes(page.href), page.href);
      const mirror = getMarkdownMirror(page.href);
      assert.ok(mirror, page.href);
      assert.match(mirror!, new RegExp(`^# ${page.name}`));
      assert.match(mirror!, /Agents do better|Agents perform better|open source|MIT/i);
      assertCleanProse(`${page.slug}.md`, mirror!);
    }
  });

  it("keeps url-to-markdown title and description CTR-sized with developer value", () => {
    const urlMd = KEYWORD_LANDERS.find((p) => p.slug === "url-to-markdown")!;
    const fullTitle = brandedPageTitle(urlMd.title);
    assert.equal(fullTitle, "URL to Markdown API for LLMs and RAG | Webcrawl");
    assert.ok(fullTitle.length >= 45 && fullTitle.length <= 60, `title length ${fullTitle.length}`);
    assert.match(fullTitle, /URL to Markdown API/i);
    assert.match(fullTitle, /LLM/i);
    assert.match(fullTitle, /RAG/i);
    assert.match(fullTitle, new RegExp(`${TITLE_BRAND_SUFFIX}$`));
    assert.ok(
      urlMd.description.length >= 140 && urlMd.description.length <= 160,
      `description length ${urlMd.description.length}`
    );
    assert.match(urlMd.description, /LLM-ready Markdown|website URL/i);
    assert.match(urlMd.description, /MCP/i);
    assert.match(urlMd.description, /POST \/v1\/scrape/);
    assert.match(urlMd.lead, /convert a website or URL to Markdown for an LLM/i);
    assert.match(urlMd.lead, /POST \/v1\/scrape/);
    assert.match(urlMd.lead, /web_read|MCP/i);
    assert.match(urlMd.headline, /Convert any website to Markdown for LLMs/i);

    const sectionBlob = urlMd.sections.map((s) => `${s.title}\n${s.body}`).join("\n");
    assert.match(sectionBlob, /How to convert a URL to Markdown/i);
    assert.match(sectionBlob, /Convert a whole site with map and crawl/i);
    assert.match(sectionBlob, /POST \/v1\/map/);
    assert.match(sectionBlob, /POST \/v1\/crawl/);
    assert.match(sectionBlob, /\/glossary\/html-to-markdown/);

    const exampleBlob = urlMd.examples.map((e) => `${e.title}\n${e.code}`).join("\n");
    assert.match(exampleBlob, /POST https:\/\/webcrawl\.app\/v1\/scrape/);
    assert.match(exampleBlob, /@webcrawl\/client/);
    assert.match(exampleBlob, /https:\/\/webcrawl\.app\/mcp/);

    assert.ok(urlMd.faqs.length >= 4 && urlMd.faqs.length <= 6);
    const faqBlob = urlMd.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [
      /what is a URL to Markdown API/i,
      /HTML to Markdown/i,
      /LLM|RAG/i,
      /MCP|agent/i,
      /pric|free/i,
    ]) {
      assert.match(faqBlob, topic);
    }

    const relatedHrefs = urlMd.related.map((r) => r.href);
    for (const href of ["/glossary/html-to-markdown", "/scrape", "/docs/scrape", "/docs/mcp"]) {
      assert.ok(relatedHrefs.includes(href), href);
    }

    const mirror = getMarkdownMirror("/url-to-markdown")!;
    assert.match(mirror, /How to call it/);
    assert.match(mirror, /What is a URL to Markdown API/);
    assert.match(mirror, /\/glossary\/html-to-markdown/);
    assert.match(mirror, /\/docs\/mcp/);
    assert.match(mirror, /POST \/v1\/map/);
  });

  it("keeps web-scraping-api title and description CTR-sized with developer value", () => {
    const scrapeApi = KEYWORD_LANDERS.find((p) => p.slug === "web-scraping-api")!;
    const fullTitle = brandedPageTitle(scrapeApi.title);
    assert.ok(fullTitle.length <= 60, `title length ${fullTitle.length}`);
    assert.match(fullTitle, /Web Scraping API/i);
    assert.match(fullTitle, new RegExp(`${TITLE_BRAND_SUFFIX}$`));
    assert.ok(
      scrapeApi.description.length >= 140 && scrapeApi.description.length <= 160,
      `description length ${scrapeApi.description.length}`
    );
    assert.match(scrapeApi.description, /markdown/i);
    assert.match(scrapeApi.description, /JSON/i);
    assert.match(scrapeApi.description, /MCP/i);
    assert.match(scrapeApi.description, /self-host/i);
    assert.match(scrapeApi.lead, /POST \/v1\/scrape/);
    assert.match(scrapeApi.lead, /free/i);

    const faqBlob = scrapeApi.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [/what is a web scraping API/i, /pric|free/i, /markdown|JSON|format/i, /MCP|agent/i, /self-host/i]) {
      assert.match(faqBlob, topic);
    }
    assert.equal(scrapeApi.faqs.length, 5);

    const relatedHrefs = scrapeApi.related.map((r) => r.href);
    for (const href of [
      "/url-to-markdown",
      "/scrape",
      "/crawl",
      "/search",
      "/docs",
      "/compare/firecrawl",
      "/alternatives/scraperapi",
      "/alternatives",
      "/blog/best-web-scraping-apis-for-llms",
      "/blog/best-open-source-web-scraping-tools",
    ]) {
      assert.ok(relatedHrefs.includes(href), href);
    }

    const mirror = getMarkdownMirror("/web-scraping-api")!;
    assert.match(mirror, /Web Scraping API/);
    assert.match(mirror, /\/blog\/best-web-scraping-apis-for-llms/);
    assert.match(mirror, /\/blog\/best-open-source-web-scraping-tools/);
    assert.match(mirror, /What is a web scraping API/);
  });

  it("documents real scrape and MCP facts", () => {
    const urlMd = KEYWORD_LANDERS.find((p) => p.slug === "url-to-markdown")!;
    assert.match(urlMd.examples.map((e) => e.code).join("\n"), /POST https:\/\/webcrawl\.app\/v1\/scrape/);
    assert.match(urlMd.examples.map((e) => e.code).join("\n"), /"markdown"/);
    assert.match(urlMd.examples.map((e) => e.code).join("\n"), /@webcrawl\/client/);
    assert.match(urlMd.sections.map((s) => s.title + " " + s.body).join(" "), /RAG/i);

    const scrapeApi = KEYWORD_LANDERS.find((p) => p.slug === "web-scraping-api")!;
    for (const verb of ["scrape", "crawl", "map", "search", "extract"]) {
      assert.match(scrapeApi.sections.map((s) => s.title + s.body).join(" ").toLowerCase(), new RegExp(verb));
    }

    const mcp = KEYWORD_LANDERS.find((p) => p.slug === "mcp-web-search")!;
    for (const tool of [
      "web_search",
      "web_read",
      "web_parse",
      "web_parse_status",
      "web_map",
      "web_crawl",
      "web_extract",
      "web_rerank",
      "web_monitor",
      "search_categories",
    ]) {
      assert.match(mcp.sections.map((s) => s.body).join(" ") + mcp.faqs.map((f) => f.answer).join(" "), new RegExp(tool));
    }
    assert.match(mcp.examples.map((e) => e.code).join("\n"), /@webcrawl\/mcp/);
    assert.match(mcp.examples.map((e) => e.code).join("\n"), /https:\/\/webcrawl\.app\/mcp/);
  });

  it("keeps prose free of em dashes and double hyphens outside code", () => {
    for (const page of KEYWORD_LANDERS) {
      assertCleanProse(
        page.slug,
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
          ...page.related.map((r) => r.label),
        ].join("\n")
      );
    }
  });

  it("includes new pages in llms.txt and llms-full.txt", () => {
    const llms = readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    const full = readFileSync(path.join(ROOT, "public/llms-full.txt"), "utf8");
    for (const href of ["/url-to-markdown", "/web-scraping-api", "/mcp/web-search"]) {
      assert.match(llms, new RegExp(`https://webcrawl\\.app${href}`));
      assert.match(full, new RegExp(`https://webcrawl\\.app${href}`));
      assert.match(llms, new RegExp(`https://webcrawl\\.app${href}\\.md`));
    }
    assert.match(
      llms,
      /URL to Markdown API: clean, LLM-ready Markdown from any website URL in one API call, plus MCP for agents: https:\/\/webcrawl\.app\/url-to-markdown/
    );
    assert.match(
      full,
      /URL to Markdown API: clean, LLM-ready Markdown from any website URL in one API call, plus MCP for agents: https:\/\/webcrawl\.app\/url-to-markdown/
    );
    assert.match(llms, /compare\/firecrawl/);
    assert.match(llms, /alternatives\/firecrawl/);
    assert.match(llms, /Firecrawl alternatives: MIT scrape API/);
    assert.match(llms, /Webcrawl vs Firecrawl/);
    assert.match(full, /Firecrawl alternatives: MIT scrape API/);
    assert.match(full, /Webcrawl vs Firecrawl/);
    assert.match(full, /Firecrawl alternatives \(summary\)/);
    assert.match(llms, /compare\/crawl4ai/);
    assert.match(llms, /compare\/scrapling/);
    assert.match(llms, /compare\/tavily/);
    assert.match(llms, /alternatives\/tavily/);
    assert.match(llms, /Tavily alternatives: search API/);
    assert.match(llms, /MIT search API vs Tavily/);
    assert.match(full, /Tavily alternatives: search API/);
    assert.match(full, /MIT search API vs Tavily/);
    assert.match(llms, /compare\/serpapi/);
    assert.match(llms, /alternatives\/serpapi/);
    assert.match(llms, /SerpAPI alternatives: search \+ markdown/);
    assert.match(llms, /MIT search API vs SerpAPI/);
    assert.match(full, /SerpAPI alternatives: search \+ markdown/);
    assert.match(full, /MIT search API vs SerpAPI/);
    assert.match(llms, /Exa alternatives: search \+ scrape/);
    assert.match(llms, /Exa vs Firecrawl vs Webcrawl/);
    assert.match(llms, /Jina Reader alternative: markdown API/);
    assert.match(llms, /MIT scrape API vs Jina Reader/);
    assert.match(full, /Exa alternatives: search \+ scrape/);
    assert.match(full, /Exa vs Firecrawl vs Webcrawl/);
    assert.match(full, /How Exa vs Firecrawl vs Webcrawl compares/);
    assert.match(full, /\| Topic \| Exa \| Firecrawl \| Webcrawl \|/);
    assert.match(full, /Jina Reader alternative: markdown API/);
    assert.match(full, /MIT scrape API vs Jina Reader/);
    assert.match(llms, /alternatives\/exa/);
    assert.match(llms, /alternatives\/jina-reader/);
    assert.match(full, /alternatives\/exa/);
    assert.match(full, /alternatives\/jina-reader/);
    assert.match(llms, /alternatives\/scrapling/);
    assert.match(full, /alternatives\/scrapling/);
    assert.match(full, /compare\/scrapling/);
    assert.match(llms, /Hosted scrape API vs Scrapling/);
    assert.match(full, /Hosted scrape API vs Scrapling/);
    assert.match(llms, /Scrapling alternatives: hosted API/);
    assert.match(full, /Scrapling alternatives: hosted API/);
    assert.match(llms, /ScraperAPI alternatives: MIT scrape API/);
    assert.match(full, /ScraperAPI alternatives: MIT scrape API/);
    assert.match(llms, /MIT scrape API vs ScraperAPI/);
    assert.match(full, /MIT scrape API vs ScraperAPI/);
    assert.match(llms, /Free open-source alternative to paid scrapers/);
    assert.match(llms, /alternatives\.md/);
    assert.match(full, /Free open-source alternative to paid scrapers/);
    assert.match(full, /alternatives\.md/);
    assert.match(llms, /Web Scraping API: URL to markdown/);
    assert.match(full, /Web Scraping API: URL to markdown/);
  });

  it("keeps compare pages for firecrawl, tavily, serpapi, crawl4ai, scrapling, scraperapi, exa and jina-reader", () => {
    for (const slug of ["firecrawl", "tavily", "serpapi", "crawl4ai", "scrapling", "scraperapi", "exa", "jina-reader"]) {
      assert.ok(getCompetitor(slug), slug);
      assert.ok(COMPETITORS.some((c) => c.slug === slug));
      const mirror = getMarkdownMirror(`/compare/${slug}`);
      assert.ok(mirror, slug);
    }
    const firecrawlMd = getMarkdownMirror("/compare/firecrawl")!;
    assert.match(firecrawlMd, /Webcrawl vs Firecrawl/);
    assert.match(firecrawlMd, /migrate from the Firecrawl API/i);
    assert.match(firecrawlMd, /\/alternatives\/firecrawl/);
    assert.match(firecrawlMd, /Firecrawl alternatives/);
    assert.match(firecrawlMd, /\/web-scraping-api/);
    const firecrawlAltMd = getMarkdownMirror("/alternatives/firecrawl")!;
    assert.ok(firecrawlAltMd);
    assert.match(firecrawlAltMd, /Firecrawl alternatives: MIT scrape API/);
    assert.match(firecrawlAltMd, /good Firecrawl alternative/i);
    assert.match(firecrawlAltMd, /Open source and self-hosted Firecrawl alternatives/);
    assert.match(firecrawlAltMd, /Pricing and credits/);
    assert.match(firecrawlAltMd, /\/compare\/firecrawl/);
    assert.match(firecrawlAltMd, /Scrapling/);
    assert.ok(listMarkdownMirrorPaths().includes("/alternatives/firecrawl"));
    const scraplingMd = getMarkdownMirror("/compare/scrapling")!;
    assert.match(scraplingMd, /Hosted scrape API vs Scrapling/);
    assert.match(scraplingMd, /Webcrawl vs Scrapling/);
    assert.match(scraplingMd, /BSD-3/);
    const tavilyMd = getMarkdownMirror("/compare/tavily")!;
    assert.match(tavilyMd, /MIT search API vs Tavily/);
    assert.match(tavilyMd, /Webcrawl vs Tavily/);
    assert.match(tavilyMd, /Tavily alternative/);
    assert.match(tavilyMd, /\/alternatives\/tavily/);
    assert.match(tavilyMd, /\/search/);
    assert.match(tavilyMd, /\/web-scraping-api/);
    assert.match(tavilyMd, /\/url-to-markdown/);
    assert.match(tavilyMd, /\/blog\/how-to-give-ai-agent-web-access/);
    const serpapiMd = getMarkdownMirror("/compare/serpapi")!;
    assert.match(serpapiMd, /MIT search API vs SerpAPI/);
    assert.match(serpapiMd, /Webcrawl vs SerpAPI/);
    assert.match(serpapiMd, /SerpAPI alternative/);
    assert.match(serpapiMd, /\/alternatives\/serpapi/);
    assert.match(serpapiMd, /\/search/);
    assert.match(serpapiMd, /\/web-scraping-api/);
    assert.match(serpapiMd, /\/url-to-markdown/);
    assert.match(serpapiMd, /\/blog\/how-to-give-ai-agent-web-access/);
    assert.match(scraplingMd, /What is Scrapling/);
    assert.match(scraplingMd, /\/alternatives\/scrapling/);
    assert.match(scraplingMd, /\/web-scraping-api/);
    assert.match(scraplingMd, /\/url-to-markdown/);
    const scraperapiMd = getMarkdownMirror("/compare/scraperapi")!;
    assert.match(scraperapiMd, /MIT scrape API vs ScraperAPI/);
    assert.match(scraperapiMd, /Webcrawl vs ScraperAPI/);
    assert.match(scraperapiMd, /What is a good ScraperAPI alternative/);
    assert.match(scraperapiMd, /\/alternatives\/scraperapi/);
    assert.match(scraperapiMd, /\/web-scraping-api/);
    assert.match(scraperapiMd, /\/url-to-markdown/);
    assert.match(scraperapiMd, /\/blog\/best-web-scraping-apis-for-llms/);
    const exaMd = getMarkdownMirror("/compare/exa")!;
    assert.match(exaMd, /Exa vs Firecrawl vs Webcrawl/);
    assert.match(exaMd, /Exa vs Firecrawl compared/);
    assert.match(exaMd, /Is Exa or Firecrawl better/);
    assert.match(exaMd, /\| Topic \| Exa \| Firecrawl \| Webcrawl \|/);
    assert.match(exaMd, /\/alternatives\/exa/);
    assert.match(exaMd, /\/alternatives\/firecrawl/);
    assert.match(exaMd, /\/compare\/firecrawl/);
    assert.match(exaMd, /\/search/);
    assert.match(exaMd, /\/mcp\/web-search/);
    assert.match(exaMd, /\/docs\/mcp/);
    assert.match(exaMd, /\/url-to-markdown/);
    assert.match(exaMd, /\/glossary\/html-to-markdown/);
    assert.match(exaMd, /\/tools\/html-to-markdown/);
    assert.match(exaMd, /\/alternatives\/tavily/);
    assert.match(exaMd, /github\.com\/brainfish-ai\/webcrawl/);
    const jinaMd = getMarkdownMirror("/compare/jina-reader")!;
    assert.match(jinaMd, /MIT scrape API vs Jina Reader/);
    assert.match(jinaMd, /Webcrawl vs Jina Reader/);
    assert.match(jinaMd, /instead of Jina Reader|URLs into markdown/i);
    assert.match(jinaMd, /\/alternatives\/jina-reader/);
    assert.match(jinaMd, /\/mcp\/web-search/);
    assert.match(jinaMd, /\/url-to-markdown/);
    assert.match(jinaMd, /\/glossary\/html-to-markdown/);
    assert.match(jinaMd, /\/tools\/html-to-markdown/);
    assert.match(jinaMd, /\/alternatives\/tavily/);
  });
});
