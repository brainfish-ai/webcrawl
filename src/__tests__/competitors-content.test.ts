import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPETITORS,
  EXA_ALTERNATIVES_DESCRIPTION,
  EXA_ALTERNATIVES_TITLE,
  EXA_COMPARE_DESCRIPTION,
  EXA_COMPARE_TITLE,
  EXA_FIRECRAWL_THREE_WAY,
  FIRECRAWL_ALTERNATIVES_DESCRIPTION,
  FIRECRAWL_ALTERNATIVES_TITLE,
  FIRECRAWL_COMPARE_DESCRIPTION,
  FIRECRAWL_COMPARE_TITLE,
  JINA_ALTERNATIVES_DESCRIPTION,
  JINA_ALTERNATIVES_TITLE,
  JINA_COMPARE_DESCRIPTION,
  JINA_COMPARE_TITLE,
  TAVILY_ALTERNATIVES_DESCRIPTION,
  TAVILY_ALTERNATIVES_TITLE,
  TAVILY_COMPARE_DESCRIPTION,
  TAVILY_COMPARE_TITLE,
  SCRAPERAPI_ALTERNATIVES_DESCRIPTION,
  SCRAPERAPI_ALTERNATIVES_TITLE,
  SCRAPERAPI_COMPARE_DESCRIPTION,
  SCRAPERAPI_COMPARE_TITLE,
  SCRAPLING_ALTERNATIVES_DESCRIPTION,
  SCRAPLING_ALTERNATIVES_TITLE,
  SCRAPLING_COMPARE_DESCRIPTION,
  SCRAPLING_COMPARE_TITLE,
  SERPAPI_ALTERNATIVES_DESCRIPTION,
  SERPAPI_ALTERNATIVES_TITLE,
  SERPAPI_COMPARE_DESCRIPTION,
  SERPAPI_COMPARE_TITLE,
} from "../content/competitors";
import { TITLE_BRAND_SUFFIX } from "../seo/site";

const BAD_DASH = /—|--/;

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    out.push(value);
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return out;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectStrings(v, out);
  }
  return out;
}

describe("competitors content", () => {
  it("includes firecrawl, scrapling, tavily, serpapi, exa, jina-reader and unique slugs", () => {
    const slugs = COMPETITORS.map((c) => c.slug);
    assert.ok(slugs.includes("firecrawl"));
    assert.ok(slugs.includes("scrapling"));
    assert.ok(slugs.includes("tavily"));
    assert.ok(slugs.includes("serpapi"));
    assert.ok(slugs.includes("exa"));
    assert.ok(slugs.includes("jina-reader"));
    assert.equal(new Set(slugs).size, slugs.length);
    assert.ok(slugs.length >= 10);
  });

  it("keeps scrapling facts sourced and related", () => {
    const scrapling = COMPETITORS.find((c) => c.slug === "scrapling");
    assert.ok(scrapling);
    assert.match(scrapling.openSource, /BSD-3/i);
    assert.match(scrapling.mcpServer, /mcp/i);
    assert.ok(scrapling.sources.some((s) => /github\.com\/D4Vinci\/Scrapling/i.test(s.url)));
    assert.ok(scrapling.sources.some((s) => /scrapling\.readthedocs\.io/i.test(s.url)));
    assert.ok(scrapling.relatedSlugs.includes("crawl4ai"));
    const crawl4ai = COMPETITORS.find((c) => c.slug === "crawl4ai");
    assert.ok(crawl4ai?.relatedSlugs.includes("scrapling"));
  });

  it("keeps tavily facts sourced and related", () => {
    const tavily = COMPETITORS.find((c) => c.slug === "tavily");
    assert.ok(tavily);
    assert.match(tavily.mcpServer, /mcp\.tavily\.com/i);
    assert.ok(tavily.sources.some((s) => /tavily\.com\/pricing/i.test(s.url)));
    assert.ok(tavily.sources.some((s) => /documentation\/api-credits/i.test(s.url)));
    assert.ok(tavily.sources.some((s) => /documentation\/mcp/i.test(s.url)));
    assert.ok(tavily.sources.some((s) => /github\.com\/tavily-ai\/tavily-mcp/i.test(s.url)));
    assert.ok(tavily.relatedSlugs.includes("exa"));
    assert.equal(tavily.faqs.length, 6);
    const faqBlob = tavily.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [/alternatives?/i, /competitor/i, /MCP/i, /open source|self-host/i, /credit/i]) {
      assert.match(faqBlob, topic);
    }
  });

  it("keeps serpapi facts sourced and related", () => {
    const serpapi = COMPETITORS.find((c) => c.slug === "serpapi");
    assert.ok(serpapi);
    assert.match(serpapi.mcpServer, /mcp\.serpapi\.com/i);
    assert.ok(serpapi.sources.some((s) => /serpapi\.com\/pricing/i.test(s.url)));
    assert.ok(serpapi.sources.some((s) => /serpapi\.com\/search-api/i.test(s.url)));
    assert.ok(serpapi.sources.some((s) => /serpapi\.com\/extract-api/i.test(s.url)));
    assert.ok(serpapi.sources.some((s) => /serpapi\.com\/integrations\/mcp/i.test(s.url)));
    assert.ok(serpapi.sources.some((s) => /github\.com\/serpapi\/serpapi-mcp/i.test(s.url)));
    assert.ok(serpapi.relatedSlugs.includes("tavily"));
    assert.equal(serpapi.faqs.length, 6);
    const faqBlob = serpapi.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [
      /alternatives?/i,
      /markdown|page content/i,
      /MCP/i,
      /self-host/i,
      /free|credit|250/i,
    ]) {
      assert.match(faqBlob, topic);
    }
  });

  it("requires sourced pricing and page-specific FAQs", () => {
    for (const c of COMPETITORS) {
      assert.ok(c.pricingSourceUrl.startsWith("http"), c.slug);
      assert.ok(c.pricingChecked);
      assert.ok(c.sources.length >= 1, c.slug);
      assert.ok(c.faqs.length >= 3 && c.faqs.length <= 6, c.slug);
      assert.ok(c.whenToChooseThem.length >= 2, c.slug);
      assert.ok(c.alternativesIntro.length > 80, c.slug);
      assert.ok(c.compareIntro.length > 60, c.slug);
    }
  });

  it("forbids em dashes and double hyphens in competitor copy", () => {
    for (const c of COMPETITORS) {
      for (const s of collectStrings(c)) {
        assert.equal(BAD_DASH.test(s), false, `${c.slug}: ${s.slice(0, 120)}`);
      }
    }
    for (const s of [
      FIRECRAWL_ALTERNATIVES_TITLE,
      FIRECRAWL_ALTERNATIVES_DESCRIPTION,
      FIRECRAWL_COMPARE_TITLE,
      FIRECRAWL_COMPARE_DESCRIPTION,
      TAVILY_ALTERNATIVES_TITLE,
      TAVILY_ALTERNATIVES_DESCRIPTION,
      TAVILY_COMPARE_TITLE,
      TAVILY_COMPARE_DESCRIPTION,
      SCRAPLING_ALTERNATIVES_TITLE,
      SCRAPLING_ALTERNATIVES_DESCRIPTION,
      SCRAPLING_COMPARE_TITLE,
  SCRAPLING_COMPARE_DESCRIPTION,
      SCRAPERAPI_ALTERNATIVES_TITLE,
      SCRAPERAPI_ALTERNATIVES_DESCRIPTION,
      SCRAPERAPI_COMPARE_TITLE,
      SCRAPERAPI_COMPARE_DESCRIPTION,
      SERPAPI_ALTERNATIVES_TITLE,
      SERPAPI_ALTERNATIVES_DESCRIPTION,
      SERPAPI_COMPARE_TITLE,
      SERPAPI_COMPARE_DESCRIPTION,
      EXA_ALTERNATIVES_TITLE,
      EXA_ALTERNATIVES_DESCRIPTION,
      EXA_COMPARE_TITLE,
      EXA_COMPARE_DESCRIPTION,
      ...EXA_FIRECRAWL_THREE_WAY.flatMap((row) => [row.topic, row.exa, row.firecrawl, row.webcrawl]),
      JINA_ALTERNATIVES_TITLE,
      JINA_ALTERNATIVES_DESCRIPTION,
      JINA_COMPARE_TITLE,
      JINA_COMPARE_DESCRIPTION,
    ]) {
      assert.equal(BAD_DASH.test(s), false, s.slice(0, 120));
    }
  });

  it("keeps Firecrawl alternatives and compare titles CTR-sized and distinct", () => {
    const altTitle = `${FIRECRAWL_ALTERNATIVES_TITLE}${TITLE_BRAND_SUFFIX}`;
    const cmpTitle = `${FIRECRAWL_COMPARE_TITLE}${TITLE_BRAND_SUFFIX}`;
    assert.ok(altTitle.length <= 60, `alternatives title length ${altTitle.length}`);
    assert.ok(cmpTitle.length <= 60, `compare title length ${cmpTitle.length}`);
    assert.notEqual(FIRECRAWL_ALTERNATIVES_TITLE, FIRECRAWL_COMPARE_TITLE);
    assert.match(FIRECRAWL_ALTERNATIVES_TITLE, /Firecrawl alternatives/i);
    assert.match(FIRECRAWL_ALTERNATIVES_TITLE, /MIT|scrape/i);
    assert.match(FIRECRAWL_COMPARE_TITLE, /Webcrawl vs Firecrawl/i);
    assert.ok(
      FIRECRAWL_ALTERNATIVES_DESCRIPTION.length >= 140 && FIRECRAWL_ALTERNATIVES_DESCRIPTION.length <= 165,
      `alternatives description length ${FIRECRAWL_ALTERNATIVES_DESCRIPTION.length}`
    );
    assert.ok(
      FIRECRAWL_COMPARE_DESCRIPTION.length >= 140 && FIRECRAWL_COMPARE_DESCRIPTION.length <= 165,
      `compare description length ${FIRECRAWL_COMPARE_DESCRIPTION.length}`
    );
    assert.match(FIRECRAWL_ALTERNATIVES_DESCRIPTION, /Firecrawl alternatives/i);
    assert.match(FIRECRAWL_ALTERNATIVES_DESCRIPTION, /MCP|self-host/i);
    assert.match(FIRECRAWL_COMPARE_DESCRIPTION, /Webcrawl vs Firecrawl/i);
    assert.match(FIRECRAWL_COMPARE_DESCRIPTION, /self-host/i);
    assert.match(FIRECRAWL_COMPARE_DESCRIPTION, /MCP/i);

    const firecrawl = COMPETITORS.find((c) => c.slug === "firecrawl");
    assert.ok(firecrawl);
    const faqBlob = firecrawl.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [/pric/i, /self-host/i, /migrat/i, /MCP/i, /markdown|JSON|format/i, /cheaper|open source/i]) {
      assert.match(faqBlob, topic);
    }
    assert.equal(firecrawl.faqs.length, 6);
    assert.match(firecrawl.alternativesIntro, /good Firecrawl alternative/i);
    assert.match(firecrawl.compareIntro, /Webcrawl vs Firecrawl/i);
  });

  it("keeps Tavily alternatives and compare titles CTR-sized and distinct", () => {
    const altTitle = `${TAVILY_ALTERNATIVES_TITLE}${TITLE_BRAND_SUFFIX}`;
    const cmpTitle = `${TAVILY_COMPARE_TITLE}${TITLE_BRAND_SUFFIX}`;
    assert.ok(altTitle.length <= 60, `alternatives title length ${altTitle.length}`);
    assert.ok(cmpTitle.length <= 60, `compare title length ${cmpTitle.length}`);
    assert.notEqual(TAVILY_ALTERNATIVES_TITLE, TAVILY_COMPARE_TITLE);
    assert.match(TAVILY_ALTERNATIVES_TITLE, /Tavily alternatives/i);
    assert.match(TAVILY_COMPARE_TITLE, /Tavily/i);
    assert.match(TAVILY_COMPARE_TITLE, /MIT|search/i);
    assert.ok(
      TAVILY_ALTERNATIVES_DESCRIPTION.length >= 140 && TAVILY_ALTERNATIVES_DESCRIPTION.length <= 165,
      `alternatives description length ${TAVILY_ALTERNATIVES_DESCRIPTION.length}`
    );
    assert.ok(
      TAVILY_COMPARE_DESCRIPTION.length >= 140 && TAVILY_COMPARE_DESCRIPTION.length <= 165,
      `compare description length ${TAVILY_COMPARE_DESCRIPTION.length}`
    );
    assert.match(TAVILY_ALTERNATIVES_DESCRIPTION, /search/i);
    assert.match(TAVILY_ALTERNATIVES_DESCRIPTION, /MCP/i);
    assert.match(TAVILY_ALTERNATIVES_DESCRIPTION, /markdown|self-host/i);
    assert.match(TAVILY_COMPARE_DESCRIPTION, /Webcrawl vs Tavily|agents/i);
  });

  it("keeps SerpAPI alternatives and compare titles CTR-sized and distinct", () => {
    const altTitle = `${SERPAPI_ALTERNATIVES_TITLE}${TITLE_BRAND_SUFFIX}`;
    const cmpTitle = `${SERPAPI_COMPARE_TITLE}${TITLE_BRAND_SUFFIX}`;
    assert.ok(altTitle.length <= 60, `alternatives title length ${altTitle.length}`);
    assert.ok(cmpTitle.length <= 60, `compare title length ${cmpTitle.length}`);
    assert.ok(altTitle.length >= 50, `alternatives title length ${altTitle.length}`);
    assert.notEqual(SERPAPI_ALTERNATIVES_TITLE, SERPAPI_COMPARE_TITLE);
    assert.match(SERPAPI_ALTERNATIVES_TITLE, /SerpAPI alternatives/i);
    assert.match(SERPAPI_COMPARE_TITLE, /SerpAPI/i);
    assert.match(SERPAPI_COMPARE_TITLE, /MIT|search/i);
    assert.ok(
      SERPAPI_ALTERNATIVES_DESCRIPTION.length >= 140 && SERPAPI_ALTERNATIVES_DESCRIPTION.length <= 165,
      `alternatives description length ${SERPAPI_ALTERNATIVES_DESCRIPTION.length}`
    );
    assert.ok(
      SERPAPI_COMPARE_DESCRIPTION.length >= 140 && SERPAPI_COMPARE_DESCRIPTION.length <= 165,
      `compare description length ${SERPAPI_COMPARE_DESCRIPTION.length}`
    );
    assert.match(SERPAPI_ALTERNATIVES_DESCRIPTION, /search/i);
    assert.match(SERPAPI_ALTERNATIVES_DESCRIPTION, /MCP/i);
    assert.match(SERPAPI_ALTERNATIVES_DESCRIPTION, /markdown|self-host/i);
    assert.match(SERPAPI_COMPARE_DESCRIPTION, /Webcrawl vs SerpAPI|agents/i);
  });

  it("keeps Scrapling alternatives and compare titles CTR-sized with developer value", () => {
    for (const [title, description] of [
      [SCRAPLING_ALTERNATIVES_TITLE, SCRAPLING_ALTERNATIVES_DESCRIPTION],
      [SCRAPLING_COMPARE_TITLE, SCRAPLING_COMPARE_DESCRIPTION],
    ] as const) {
      const fullTitle = `${title}${TITLE_BRAND_SUFFIX}`;
      assert.ok(fullTitle.length <= 60, `title length ${fullTitle.length}: ${fullTitle}`);
      assert.ok(
        description.length >= 140 && description.length <= 165,
        `description length ${description.length}`
      );
      assert.match(title, /Scrapling/i);
      assert.match(description, /Scrapling/i);
      assert.match(description, /MCP|markdown|hosted|API/i);
    }

    assert.match(SCRAPLING_ALTERNATIVES_TITLE, /alternative/i);
    assert.match(SCRAPLING_ALTERNATIVES_DESCRIPTION, /hosted/i);
    assert.match(SCRAPLING_COMPARE_TITLE, /API|Scrapling/i);
    assert.match(SCRAPLING_COMPARE_DESCRIPTION, /BSD-3|Python/i);

    const scrapling = COMPETITORS.find((c) => c.slug === "scrapling");
    assert.ok(scrapling);
    assert.equal(scrapling.faqs.length, 5);
    const faqBlob = scrapling.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [
      /What is Scrapling/i,
      /alternative/i,
      /hosted scrape API|Python/i,
      /MCP/i,
      /pric|credit|PyPI|Docker/i,
    ]) {
      assert.match(faqBlob, topic);
    }
    assert.match(scrapling.alternativesIntro, /hosted/i);
    assert.match(scrapling.compareIntro, /Python library|local MCP/i);
  });

  it("keeps ScraperAPI alternatives and compare titles CTR-sized with developer value", () => {
    for (const [title, description] of [
      [SCRAPERAPI_ALTERNATIVES_TITLE, SCRAPERAPI_ALTERNATIVES_DESCRIPTION],
      [SCRAPERAPI_COMPARE_TITLE, SCRAPERAPI_COMPARE_DESCRIPTION],
    ] as const) {
      const fullTitle = `${title}${TITLE_BRAND_SUFFIX}`;
      assert.ok(fullTitle.length <= 60, `title length ${fullTitle.length}: ${fullTitle}`);
      assert.ok(
        description.length >= 140 && description.length <= 165,
        `description length ${description.length}`
      );
      assert.match(title, /ScraperAPI/i);
      assert.match(description, /ScraperAPI/i);
      assert.match(description, /MCP|markdown|scrape|MIT/i);
    }

    assert.match(SCRAPERAPI_ALTERNATIVES_TITLE, /ScraperAPI alternatives/i);
    assert.match(SCRAPERAPI_ALTERNATIVES_DESCRIPTION, /scrape to markdown|MCP/i);
    assert.match(SCRAPERAPI_COMPARE_TITLE, /ScraperAPI/i);
    assert.match(SCRAPERAPI_COMPARE_DESCRIPTION, /self-host|MCP/i);

    const scraperapi = COMPETITORS.find((c) => c.slug === "scraperapi");
    assert.ok(scraperapi);
    assert.equal(scraperapi.faqs.length, 5);
    assert.match(scraperapi.mcpServer, /mcp\.scraperapi\.com/i);
    assert.ok(scraperapi.sources.some((s) => /scraperapi\.com\/pricing/i.test(s.url)));
    assert.ok(scraperapi.sources.some((s) => /docs\.scraperapi\.com.*mcp/i.test(s.url)));
    assert.ok(scraperapi.relatedSlugs.includes("scrapingbee"));
    assert.ok(scraperapi.relatedSlugs.includes("zyte"));
    assert.ok(scraperapi.relatedSlugs.includes("firecrawl"));
    const faqBlob = scraperapi.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [
      /What is a good ScraperAPI alternative/i,
      /open source/i,
      /pricing models differ/i,
      /migrate from ScraperAPI/i,
      /MCP/i,
    ]) {
      assert.match(faqBlob, topic);
    }
    assert.match(scraperapi.alternativesIntro, /ScraperAPI alternatives/i);
    assert.match(scraperapi.compareIntro, /Webcrawl vs ScraperAPI/i);
  });

  it("keeps Exa alternatives and compare titles CTR-sized with developer value", () => {
    for (const [title, description] of [
      [EXA_ALTERNATIVES_TITLE, EXA_ALTERNATIVES_DESCRIPTION],
      [EXA_COMPARE_TITLE, EXA_COMPARE_DESCRIPTION],
    ] as const) {
      const fullTitle = `${title}${TITLE_BRAND_SUFFIX}`;
      assert.ok(fullTitle.length <= 60, `title length ${fullTitle.length}: ${fullTitle}`);
      assert.ok(
        description.length >= 140 && description.length <= 165,
        `description length ${description.length}`
      );
      assert.match(title, /Exa/i);
      assert.match(description, /Exa/i);
      assert.match(description, /MCP|markdown|search|MIT/i);
    }

    assert.match(EXA_ALTERNATIVES_TITLE, /Exa alternatives/i);
    assert.match(EXA_ALTERNATIVES_DESCRIPTION, /search/i);
    assert.match(EXA_COMPARE_TITLE, /Exa vs Firecrawl vs Webcrawl/i);
    assert.match(EXA_COMPARE_DESCRIPTION, /Exa vs Firecrawl|neural search|agents/i);
    assert.notEqual(EXA_ALTERNATIVES_TITLE, EXA_COMPARE_TITLE);

    const exa = COMPETITORS.find((c) => c.slug === "exa");
    assert.ok(exa);
    assert.equal(exa.faqs.length, 6);
    assert.match(exa.mcpServer, /mcp\.exa\.ai/i);
    assert.ok(exa.sources.some((s) => /exa\.ai\/pricing/i.test(s.url)));
    assert.ok(exa.sources.some((s) => /exa\.ai\/docs\/get-started\/exa-mcp/i.test(s.url)));
    assert.ok(exa.sources.some((s) => /github\.com\/exa-labs\/exa-mcp-server/i.test(s.url)));
    assert.ok(exa.sources.some((s) => /firecrawl\.dev\/pricing/i.test(s.url)));
    assert.ok(exa.sources.some((s) => /github\.com\/firecrawl\/firecrawl$/i.test(s.url)));
    assert.ok(exa.relatedSlugs.includes("firecrawl"));
    assert.ok(exa.relatedSlugs.includes("tavily"));
    const faqBlob = exa.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [
      /Is Exa or Firecrawl better/i,
      /open source alternative to Exa and Firecrawl/i,
      /MCP/i,
      /pricing models differ/i,
      /self-host/i,
      /When should we choose Webcrawl/i,
    ]) {
      assert.match(faqBlob, topic);
    }
    assert.match(exa.alternativesIntro, /Exa alternative/i);
    assert.match(exa.alternativesIntro, /\/compare\/exa/);
    assert.match(exa.compareIntro, /Pick Exa|neural|Firecrawl|Pick Webcrawl/i);

    assert.equal(EXA_FIRECRAWL_THREE_WAY.length, 5);
    for (const topic of [/What it does/i, /Open source/i, /Self-host/i, /MCP/i, /Pricing|free tier/i]) {
      assert.ok(EXA_FIRECRAWL_THREE_WAY.some((row) => topic.test(row.topic)), String(topic));
    }
  });

  it("keeps Jina Reader alternatives and compare titles CTR-sized with developer value", () => {
    for (const [title, description] of [
      [JINA_ALTERNATIVES_TITLE, JINA_ALTERNATIVES_DESCRIPTION],
      [JINA_COMPARE_TITLE, JINA_COMPARE_DESCRIPTION],
    ] as const) {
      const fullTitle = `${title}${TITLE_BRAND_SUFFIX}`;
      assert.ok(fullTitle.length <= 60, `title length ${fullTitle.length}: ${fullTitle}`);
      assert.ok(
        description.length >= 140 && description.length <= 165,
        `description length ${description.length}`
      );
      assert.match(title, /Jina Reader/i);
      assert.match(description, /Jina Reader|markdown/i);
      assert.match(description, /MCP|markdown|crawl|MIT/i);
    }

    assert.match(JINA_ALTERNATIVES_TITLE, /Jina Reader alternative/i);
    assert.match(JINA_ALTERNATIVES_DESCRIPTION, /markdown/i);
    assert.match(JINA_COMPARE_TITLE, /Jina Reader/i);
    assert.match(JINA_COMPARE_DESCRIPTION, /Webcrawl vs Jina Reader|r\.jina\.ai/i);

    const jina = COMPETITORS.find((c) => c.slug === "jina-reader");
    assert.ok(jina);
    assert.equal(jina.faqs.length, 6);
    assert.match(jina.mcpServer, /mcp\.jina\.ai/i);
    assert.match(jina.openSource, /Apache-2\.0/i);
    assert.ok(jina.sources.some((s) => /jina\.ai\/reader/i.test(s.url)));
    assert.ok(jina.sources.some((s) => /jina\.ai\/api-dashboard\/pricing/i.test(s.url)));
    assert.ok(jina.sources.some((s) => /github\.com\/jina-ai\/reader/i.test(s.url)));
    assert.ok(jina.relatedSlugs.includes("tavily"));
    const faqBlob = jina.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [
      /instead of Jina Reader|URLs into markdown/i,
      /open-source Jina Reader alternative/i,
      /MCP/i,
      /billing differ/i,
      /self-host/i,
      /When should I keep Jina Reader/i,
    ]) {
      assert.match(faqBlob, topic);
    }
    assert.match(jina.alternativesIntro, /Jina Reader alternative/i);
    assert.match(jina.compareIntro, /URL-to-markdown|LLM-ready/i);
  });
});
