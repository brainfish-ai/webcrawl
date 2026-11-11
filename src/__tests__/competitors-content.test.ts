import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COMPETITORS } from "../content/competitors";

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
  it("includes firecrawl and unique slugs", () => {
    const slugs = COMPETITORS.map((c) => c.slug);
    assert.ok(slugs.includes("firecrawl"));
    assert.equal(new Set(slugs).size, slugs.length);
    assert.ok(slugs.length >= 10);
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
  });
});
