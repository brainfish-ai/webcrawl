/**
 * Tests for multi-word query bug fix.
 * 
 * Root cause: Bing RSS endpoint (format=rss) is broken as of Dec 2024.
 * Multi-word queries only search the first word, returning irrelevant results.
 * 
 * Fix: Remove bing-rss from all category engine plans.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { SEARCH_CATEGORY_CATALOG } from "../search/catalog.js";

test("bing-rss is not in any category engine plan", () => {
  for (const [category, config] of Object.entries(SEARCH_CATEGORY_CATALOG)) {
    assert.ok(
      !config.engines.includes("bing-rss"),
      `Category "${category}" should not include bing-rss in its engine plan`
    );
  }
});

test("general category has sufficient engines without bing-rss", () => {
  const { engines } = SEARCH_CATEGORY_CATALOG.general;
  assert.ok(engines.length >= 3, "General category should have at least 3 engines");
  assert.ok(engines.includes("brave-native"), "Should include brave-native");
  assert.ok(engines.includes("ddg-lite"), "Should include ddg-lite");
  assert.ok(engines.includes("wikipedia"), "Should include wikipedia");
  assert.ok(engines.includes("hn-algolia"), "Should include hn-algolia");
  assert.ok(!engines.includes("bing-rss"), "Should NOT include broken bing-rss");
});

test("news category uses google-news-rss (which works correctly)", () => {
  const { engines } = SEARCH_CATEGORY_CATALOG.news;
  assert.ok(
    engines.includes("google-news-rss"),
    "News category should use google-news-rss"
  );
  assert.ok(!engines.includes("bing-rss"), "Should NOT include broken bing-rss");
});

test("shopping category has working engines", () => {
  const { engines } = SEARCH_CATEGORY_CATALOG.shopping;
  assert.ok(engines.includes("bing-shopping"), "Should include bing-shopping (not bing-rss)");
  assert.ok(engines.includes("brave-native"), "Should include brave-native");
  assert.ok(!engines.includes("bing-rss"), "Should NOT include broken bing-rss");
});

test("tech category has fallback engines", () => {
  const { engines } = SEARCH_CATEGORY_CATALOG.tech;
  assert.ok(engines.length >= 3, "Tech category should have multiple engines");
  assert.ok(
    engines.some((e) => ["brave-native", "ddg-lite", "wikipedia", "hn-algolia"].includes(e)),
    "Should have at least one working native engine"
  );
  assert.ok(!engines.includes("bing-rss"), "Should NOT include broken bing-rss");
});

test("security category uses structured CVE sources", () => {
  const { engines } = SEARCH_CATEGORY_CATALOG.security;
  assert.ok(engines.includes("nvd"), "Security category should use nvd");
  assert.ok(engines.includes("osv"), "Security category should use osv");
  assert.ok(!engines.includes("bing-rss"), "Should NOT include broken bing-rss");
});
