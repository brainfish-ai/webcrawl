import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPETITORS,
  FIRECRAWL_COMPARE_DESCRIPTION,
  FIRECRAWL_COMPARE_TITLE,
  SCRAPLING_ALTERNATIVES_DESCRIPTION,
  SCRAPLING_ALTERNATIVES_TITLE,
  SCRAPLING_COMPARE_DESCRIPTION,
  SCRAPLING_COMPARE_TITLE,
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
  it("includes firecrawl, scrapling and unique slugs", () => {
    const slugs = COMPETITORS.map((c) => c.slug);
    assert.ok(slugs.includes("firecrawl"));
    assert.ok(slugs.includes("scrapling"));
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

  it("requires sourced pricing and page-specific FAQs", () => {
    for (const c of COMPETITORS) {
      assert.ok(c.pricingSourceUrl.startsWith("http"), c.slug);
      assert.ok(c.pricingChecked);
      assert.ok(c.sources.length >= 1, c.slug);
      assert.ok(c.faqs.length >= 3 && c.faqs.length <= 5, c.slug);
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
      FIRECRAWL_COMPARE_TITLE,
      FIRECRAWL_COMPARE_DESCRIPTION,
      SCRAPLING_ALTERNATIVES_TITLE,
      SCRAPLING_ALTERNATIVES_DESCRIPTION,
      SCRAPLING_COMPARE_TITLE,
      SCRAPLING_COMPARE_DESCRIPTION,
    ]) {
      assert.equal(BAD_DASH.test(s), false, s.slice(0, 120));
    }
  });

  it("keeps Firecrawl compare title and description CTR-sized with developer value", () => {
    const fullTitle = `${FIRECRAWL_COMPARE_TITLE}${TITLE_BRAND_SUFFIX}`;
    assert.ok(fullTitle.length <= 60, `title length ${fullTitle.length}`);
    assert.ok(
      FIRECRAWL_COMPARE_DESCRIPTION.length >= 140 && FIRECRAWL_COMPARE_DESCRIPTION.length <= 165,
      `description length ${FIRECRAWL_COMPARE_DESCRIPTION.length}`
    );
    assert.match(FIRECRAWL_COMPARE_TITLE, /Firecrawl/i);
    assert.match(FIRECRAWL_COMPARE_TITLE, /MIT|scrape|MCP/i);
    assert.match(FIRECRAWL_COMPARE_DESCRIPTION, /self-host/i);
    assert.match(FIRECRAWL_COMPARE_DESCRIPTION, /MCP/i);
    assert.match(FIRECRAWL_COMPARE_DESCRIPTION, /markdown/i);

    const firecrawl = COMPETITORS.find((c) => c.slug === "firecrawl");
    assert.ok(firecrawl);
    const faqBlob = firecrawl.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n");
    for (const topic of [/pric/i, /self-host/i, /migrat/i, /MCP/i, /markdown|JSON|format/i]) {
      assert.match(faqBlob, topic);
    }
    assert.equal(firecrawl.faqs.length, 5);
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
});
