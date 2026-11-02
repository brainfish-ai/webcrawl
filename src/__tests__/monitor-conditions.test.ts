import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeLineDiff,
  evaluateMonitorCondition,
  extractPrimaryPrice,
  formatMonitorConditionJev,
  parseMonitorCondition,
} from "../monitors/conditions.js";

describe("Monitor typesafe conditions & JEV evaluator", () => {
  it("parses JEV numeric and string expressions into typesafe AST", () => {
    const cond = parseMonitorCondition('price < 50 && content contains "In Stock"');
    assert.ok(cond);
    assert.deepEqual(cond, {
      all: [
        { field: "price", op: "lt", value: 50 },
        { field: "content", op: "contains", value: "In Stock" },
      ],
    });
    assert.equal(formatMonitorConditionJev(cond), 'price < 50 && content contains "In Stock"');
  });

  it("parses regex and site URL count conditions", () => {
    const cond = parseMonitorCondition("urls.added > 0 || diff.added matches /v2\\.\\d+/i");
    assert.ok(cond);
    const res = evaluateMonitorCondition(cond, {
      content: "Release v2.4 is out now",
      diffAdded: "Release v2.4 is out now",
      urlsAdded: 0,
    });
    assert.equal(res.matched, true);
    assert.equal(res.checks.length, 2);
    assert.equal(res.checks[0].matched, false);
    assert.equal(res.checks[1].matched, true);
  });

  it("extracts prices from markdown and JSON-LD and evaluates threshold", () => {
    const priceFromMd = extractPrimaryPrice("Pro Plan is now $39.99 / month");
    assert.equal(priceFromMd, 39.99);

    const priceFromJsonLd = extractPrimaryPrice("No price in text", {
      offers: { price: "29.00" },
    });
    assert.equal(priceFromJsonLd, 29);

    const cond = parseMonitorCondition({ field: "price", op: "lte", value: 40 });
    assert.ok(cond);

    const matchedRes = evaluateMonitorCondition(cond, {
      content: "Special offer: $39.00",
    });
    assert.equal(matchedRes.matched, true);
    assert.match(matchedRes.summary, /Condition matched/);

    const unmetRes = evaluateMonitorCondition(cond, {
      content: "Regular price: $59.00",
    });
    assert.equal(unmetRes.matched, false);
    assert.match(unmetRes.summary, /Condition not met/);
  });

  it("evaluates dropped_by_pct and json.<path> rules", () => {
    const dropCond = parseMonitorCondition("price dropped_by_pct 20%");
    assert.ok(dropCond);
    const dropEval = evaluateMonitorCondition(dropCond, {
      content: "Now $75",
      price: 75,
      previousPrice: 100,
    });
    assert.equal(dropEval.matched, true);

    const jsonCond = parseMonitorCondition('json.availability == "InStock"');
    assert.ok(jsonCond);
    const jsonEval = evaluateMonitorCondition(jsonCond, {
      content: "",
      json: { availability: "InStock" },
    });
    assert.equal(jsonEval.matched, true);
  });

  it("rejects invalid fields or mismatched operator value types", () => {
    assert.throws(() => parseMonitorCondition("unknown_field < 10"), /Unsupported monitor condition field/);
    assert.throws(
      () => parseMonitorCondition({ field: "price", op: "contains", value: "cheap" }),
      /Text operator "contains" cannot be used on numeric field "price"/,
    );
    assert.throws(
      () => parseMonitorCondition({ field: "price", op: "lt", value: "not-a-number" }),
      /requires a finite numeric value/,
    );
  });

  it("computes line diffs scoped to watchFor keywords", () => {
    const prev = "# Pricing\nStarter: $19/mo\nPro: $49/mo\nFooter copyright 2025";
    const curr = "# Pricing\nStarter: $19/mo\nPro: $39/mo\nFooter copyright 2026";
    const diff = computeLineDiff(prev, curr, "Pricing Pro plan");
    assert.equal(diff.changed, true);
    assert.ok(diff.addedLines.some((l) => l.includes("$39/mo")));
    assert.ok(diff.removedLines.some((l) => l.includes("$49/mo")));
  });
});
