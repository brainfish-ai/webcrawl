import assert from "node:assert/strict";
import test from "node:test";
import { calculateRequestCredits, CREDIT_PRICING } from "../billing/index.js";
import { fetchJinaSearch } from "../search/providers.js";

test("search costs 1 credit normally", () => {
  const c = calculateRequestCredits({ endpoint: "/v1/search" });
  assert.equal(c.totalCredits, 1);
});

test("search served by the Jina fallback costs one extra credit", () => {
  const c = calculateRequestCredits({ endpoint: "/v1/search", usedFallback: true });
  assert.equal(c.totalCredits, 1 + CREDIT_PRICING.SEARCH_FALLBACK_ADDITIONAL_CREDITS);
});

test("fallback surcharge stacks with structured data", () => {
  const c = calculateRequestCredits({ endpoint: "/v1/search", usedFallback: true, hasStructuredData: true });
  assert.equal(c.totalCredits, 1 + 1 + CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS);
});

test("jina fetch returns nothing without a key", async () => {
  const prev = process.env.JINA_API_KEY;
  delete process.env.JINA_API_KEY;
  assert.deepEqual(await fetchJinaSearch("x", 5), []);
  if (prev) process.env.JINA_API_KEY = prev;
});

test("provider choices include auto and the paid engines", async () => {
  const { SEARCH_PROVIDER_CHOICES, PAID_SEARCH_PROVIDERS } = await import("../search/catalog.js");
  assert.ok(SEARCH_PROVIDER_CHOICES.includes("auto"));
  assert.ok(SEARCH_PROVIDER_CHOICES.includes("ddg"));
  assert.ok(PAID_SEARCH_PROVIDERS.has("jina"));
  assert.ok(!PAID_SEARCH_PROVIDERS.has("ddg"));
});
