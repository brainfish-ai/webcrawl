import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import {
  fetchHedgedNativeFederation,
  fetchJinaSearch,
  JINA_FALLBACK_MIN_URLS,
} from "../search/providers.js";
import { searchWeb } from "../search/pipeline.js";
import type { SearchRequest } from "../search/catalog.js";

describe("Jina fallback with regional parameters", () => {
  it("fetchJinaSearch forwards country and lang parameters to Jina API", async () => {
    const realFetch = globalThis.fetch;
    const originalJinaKey = process.env.JINA_API_KEY;
    let capturedBody: { q?: string; num?: number; gl?: string; hl?: string } | null = null;

    try {
      process.env.JINA_API_KEY = "test-key-params";

      globalThis.fetch = (async (input: string | RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("s.jina.ai")) {
          if (init?.body) {
            capturedBody = JSON.parse(init.body as string);
          }
          return new Response(
            JSON.stringify({
              data: [
                {
                  title: "Australian visa info",
                  url: "https://example.com.au/visa",
                  description: "Visa requirements for Japan",
                  date: "2024-01-01",
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response("nope", { status: 404 });
      }) as typeof fetch;

      const results = await fetchJinaSearch("Do Australians need a visa for Japan", 5, {
        country: "AU",
        lang: "en",
      });

      assert.ok(capturedBody, "Request body should be captured");
      const body = capturedBody as { q: string; num: number; gl: string; hl: string };
      assert.equal(body.q, "Do Australians need a visa for Japan");
      assert.equal(body.num, 5);
      assert.equal(body.gl, "AU");
      assert.equal(body.hl, "en");
      assert.equal(results.length, 1);
      assert.equal(results[0].url, "https://example.com.au/visa");
    } finally {
      globalThis.fetch = realFetch;
      if (originalJinaKey) {
        process.env.JINA_API_KEY = originalJinaKey;
      } else {
        delete process.env.JINA_API_KEY;
      }
    }
  });


  it("searchWeb pipeline uses Jina when native engines are blocked", async () => {
    const realFetch = globalThis.fetch;
    const originalJinaKey = process.env.JINA_API_KEY;

    try {
      process.env.JINA_API_KEY = "test-key-456";

      globalThis.fetch = (async (input: string | RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        // All native engines are blocked or return empty
        if (url.includes("search.brave.com") || url.includes("duckduckgo.com")) {
          return new Response("<html>Challenge page</html>", { status: 403 });
        }

        if (url.includes("en.wikipedia.org") || url.includes("hn.algolia.com") || url.includes("api.duckduckgo.com")) {
          return new Response(JSON.stringify({ hits: [], query: { search: [] } }), { status: 200 });
        }

        // Jina returns relevant results
        if (url.includes("s.jina.ai")) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  title: "Australian passport visa requirements for Japan",
                  url: "https://smartraveller.gov.au/japan-visa",
                  description: "Australians can visit Japan visa-free for up to 90 days",
                },
                {
                  title: "Japan visa information for Australians",
                  url: "https://japan.embassy.gov.au/visa",
                  description: "Official visa requirements",
                },
              ],
            }),
            { status: 200 }
          );
        }

        return new Response("nope", { status: 404 });
      }) as typeof fetch;

      const response = await searchWeb({
        query: "Do Australians need a visa for Japan",
        limit: 5,
        country: "AU",
        lang: "en",
        provider: "auto",
      });

      assert.ok(response.success, "Search should succeed");
      assert.ok(response.data.length >= 2, `Should have at least 2 results, got ${response.data.length}`);
    } finally {
      globalThis.fetch = realFetch;
      if (originalJinaKey) {
        process.env.JINA_API_KEY = originalJinaKey;
      } else {
        delete process.env.JINA_API_KEY;
      }
    }
  });


  it("multi-word query test: best ramen Shinjuku Tokyo returns relevant results", async () => {
    const realFetch = globalThis.fetch;
    const originalJinaKey = process.env.JINA_API_KEY;

    try {
      process.env.JINA_API_KEY = "test-key-multiword";

      globalThis.fetch = mock.fn(async (input: string | RequestInfo | URL) => {
        const url = String(input);

        // Simulate blocked native engines
        if (url.includes("search.brave.com") || url.includes("duckduckgo.com")) {
          return new Response("<html>Challenge</html>", { status: 403 });
        }

        // Wikipedia/HN return empty or irrelevant
        if (url.includes("en.wikipedia.org") || url.includes("hn.algolia.com")) {
          return new Response(JSON.stringify({ hits: [], query: { search: [] } }), { status: 200 });
        }

        // Jina returns relevant multi-word results
        if (url.includes("s.jina.ai")) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  title: "Best Ramen Shops in Shinjuku, Tokyo",
                  url: "https://tokyocheapo.com/food-and-drink/best-ramen-shinjuku/",
                  description: "Top 10 ramen restaurants in the Shinjuku area of Tokyo",
                },
                {
                  title: "Shinjuku Ramen Guide - Tokyo Food Blog",
                  url: "https://example.jp/shinjuku-ramen-guide",
                  description: "Complete guide to ramen in Shinjuku, Tokyo's busiest district",
                },
              ],
            }),
            { status: 200 }
          );
        }

        return new Response("nope", { status: 404 });
      }) as typeof fetch;

      const response = await searchWeb({
        query: "best ramen Shinjuku Tokyo",
        limit: 5,
        provider: "auto",
      });

      assert.ok(response.success, "Search should succeed");
      assert.ok(response.data.length >= 2, `Should have multiple relevant results, got ${response.data.length}`);
      
      // Verify results are actually about ramen in Shinjuku/Tokyo, not unrelated "best" results
      const hasRelevantResult = response.data.some((r) => {
        const text = `${r.title} ${r.description}`.toLowerCase();
        return text.includes("ramen") && (text.includes("shinjuku") || text.includes("tokyo"));
      });
      
      assert.ok(hasRelevantResult, "Should have at least one result about ramen in Shinjuku/Tokyo");
    } finally {
      globalThis.fetch = realFetch;
      if (originalJinaKey) {
        process.env.JINA_API_KEY = originalJinaKey;
      } else {
        delete process.env.JINA_API_KEY;
      }
    }
  });

  it("bing-rss is not called in default auto provider flow", async () => {
    const realFetch = globalThis.fetch;
    let bingRssCalled = false;

    try {
      globalThis.fetch = mock.fn(async (input: string | RequestInfo | URL) => {
        const url = String(input);

        if (url.includes("bing.com/search?format=rss")) {
          bingRssCalled = true;
          return new Response("Should not be called", { status: 200 });
        }

        // Return empty results from other engines
        return new Response(JSON.stringify({ hits: [], query: { search: [] } }), { status: 200 });
      }) as typeof fetch;

      await searchWeb({
        query: "test query",
        limit: 5,
        provider: "auto",
      });

      assert.ok(!bingRssCalled, "Bing RSS should NOT be called in auto provider flow");
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
