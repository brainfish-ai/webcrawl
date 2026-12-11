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
    let capturedBody: unknown = null;

    try {
      globalThis.fetch = mock.fn(async (input: string | RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("s.jina.ai")) {
          capturedBody = init?.body ? JSON.parse(init.body as string) : null;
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
      assert.deepEqual(capturedBody, {
        q: "Do Australians need a visa for Japan",
        num: 5,
        gl: "AU",
        hl: "en",
      });
      assert.equal(results.length, 1);
      assert.equal(results[0].url, "https://example.com.au/visa");
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it("fetchHedgedNativeFederation triggers Jina fallback when native engines return < 3 URLs", async () => {
    const realFetch = globalThis.fetch;
    const originalJinaKey = process.env.JINA_API_KEY;
    let jinaFallbackCalled = false;

    try {
      process.env.JINA_API_KEY = "test-key-123";

      globalThis.fetch = mock.fn(async (input: string | RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        // Brave and DDG return empty (simulating production egress blocks)
        if (url.includes("search.brave.com") || url.includes("duckduckgo.com")) {
          return new Response("<html>Challenge page</html>", { status: 403 });
        }

        // Wikipedia returns 1 result
        if (url.includes("en.wikipedia.org")) {
          return new Response(
            JSON.stringify({
              query: {
                search: [{ title: "Ramen", snippet: "Japanese noodle dish", timestamp: "2024-01-01" }],
              },
            }),
            { status: 200 }
          );
        }

        // HN Algolia returns empty
        if (url.includes("hn.algolia.com")) {
          return new Response(JSON.stringify({ hits: [] }), { status: 200 });
        }

        // Jina fallback should be triggered
        if (url.includes("s.jina.ai")) {
          jinaFallbackCalled = true;
          return new Response(
            JSON.stringify({
              data: [
                {
                  title: "Best ramen in Shinjuku Tokyo",
                  url: "https://example.com/shinjuku-ramen",
                  description: "Top ramen shops in Shinjuku, Tokyo",
                },
                {
                  title: "Tokyo ramen guide",
                  url: "https://example.jp/ramen-guide",
                  description: "Complete guide to Tokyo ramen",
                },
                {
                  title: "Shinjuku food guide",
                  url: "https://example.co.jp/shinjuku",
                  description: "Best restaurants in Shinjuku",
                },
              ],
            }),
            { status: 200 }
          );
        }

        return new Response("nope", { status: 404 });
      }) as typeof fetch;

      const results = await fetchHedgedNativeFederation(
        "best ramen Shinjuku Tokyo",
        "best ramen Shinjuku Tokyo",
        5,
        { query: "best ramen Shinjuku Tokyo", provider: "auto" } as SearchRequest,
        { country: "JP" },
        2800,
        [],
        () => {},
        () => {}
      );

      assert.ok(jinaFallbackCalled, "Jina fallback should be triggered when native engines return < 3 URLs");
      assert.ok(results.length > 1, `Should have multiple results from Jina fallback, got ${results.length}`);
      assert.ok(
        results.some((r) => r.engine === "jina"),
        "Results should include Jina engine"
      );
    } finally {
      globalThis.fetch = realFetch;
      if (originalJinaKey) {
        process.env.JINA_API_KEY = originalJinaKey;
      } else {
        delete process.env.JINA_API_KEY;
      }
    }
  });

  it("searchWeb pipeline triggers second-tier Jina fallback when ranked results are thin", async () => {
    const realFetch = globalThis.fetch;
    const originalJinaKey = process.env.JINA_API_KEY;
    let pipelineJinaFallbackCalled = false;

    try {
      process.env.JINA_API_KEY = "test-key-456";

      globalThis.fetch = mock.fn(async (input: string | RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        // Native engines return only 2 irrelevant results
        if (url.includes("search.brave.com") || url.includes("duckduckgo.com")) {
          return new Response(
            `<html><a href="https://dictionary.com/best">BEST definition</a></html>`,
            { status: 200 }
          );
        }

        // Wikipedia returns 1 result
        if (url.includes("en.wikipedia.org")) {
          return new Response(
            JSON.stringify({
              query: {
                search: [{ title: "Best", snippet: "Dictionary definition", timestamp: "2024-01-01" }],
              },
            }),
            { status: 200 }
          );
        }

        // HN and DDG IA return empty
        if (url.includes("hn.algolia.com") || url.includes("api.duckduckgo.com")) {
          return new Response(JSON.stringify({ hits: [] }), { status: 200 });
        }

        // Pipeline Jina fallback
        if (url.includes("s.jina.ai")) {
          pipelineJinaFallbackCalled = true;
          const body = init?.body ? JSON.parse(init.body as string) : {};
          
          // Verify location parameters are forwarded
          assert.equal(body.gl, "AU", "Country should be forwarded to Jina");
          assert.equal(body.hl, "en", "Language should be forwarded to Jina");

          return new Response(
            JSON.stringify({
              data: [
                {
                  title: "Australian passport visa requirements for Japan",
                  url: "https://smartraveller.gov.au/japan-visa",
                  description: "Australians can visit Japan visa-free for up to 90 days",
                },
                {
                  title: "Do Australians need visa for Japan",
                  url: "https://example.com.au/japan-visa-info",
                  description: "Complete guide for Australian travelers to Japan",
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

      assert.ok(pipelineJinaFallbackCalled, "Pipeline Jina fallback should be triggered for thin results");
      assert.ok(response.success, "Search should succeed");
      assert.ok(response.data.length >= 3, `Should have at least 3 results, got ${response.data.length}`);
      assert.ok(
        response.data.some((r) => r.sources?.includes("jina")),
        "Results should include Jina source"
      );
      assert.equal(response.fallback, "jina", "Should report Jina fallback was used");
    } finally {
      globalThis.fetch = realFetch;
      if (originalJinaKey) {
        process.env.JINA_API_KEY = originalJinaKey;
      } else {
        delete process.env.JINA_API_KEY;
      }
    }
  });

  it("Jina fallback respects location parameter (not just country)", async () => {
    const realFetch = globalThis.fetch;
    const originalJinaKey = process.env.JINA_API_KEY;
    let capturedJinaBody: unknown = null;

    try {
      process.env.JINA_API_KEY = "test-key-789";

      globalThis.fetch = mock.fn(async (input: string | RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.includes("s.jina.ai")) {
          capturedJinaBody = init?.body ? JSON.parse(init.body as string) : null;
          return new Response(
            JSON.stringify({
              data: [
                {
                  title: "Australian ramen guide",
                  url: "https://example.com.au/ramen",
                  description: "Best ramen in Australia",
                },
              ],
            }),
            { status: 200 }
          );
        }

        // Other engines return empty
        return new Response(JSON.stringify({ hits: [] }), { status: 200 });
      }) as typeof fetch;

      const response = await searchWeb({
        query: "best ramen near me",
        limit: 5,
        location: "AU", // Using location instead of country
        lang: "en",
        provider: "auto",
      });

      assert.ok(capturedJinaBody, "Jina should be called");
      const jinaBody = capturedJinaBody as { gl?: string; hl?: string };
      assert.equal(jinaBody.gl, "AU", "Location 'AU' should be resolved to country 'AU' for Jina");
      assert.equal(jinaBody.hl, "en", "Language should be forwarded");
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
