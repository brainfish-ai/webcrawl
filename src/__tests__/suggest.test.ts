import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { fetchSuggestions, handleSuggest, resetSuggestCache } from "../suggest.js";
import { resetDemoRateLimit } from "../demo.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("suggest", () => {
  beforeEach(() => {
    resetSuggestCache();
    resetDemoRateLimit();
  });

  it("returns DDG suggestions, drops the echo and duplicates", async () => {
    const calls: string[] = [];
    const out = await fetchSuggestions("sydne", {}, {
      fetchImpl: async (u) => {
        calls.push(u);
        return json(["sydne", ["sydney", "Sydney", "sydne", "sydney weather"]]);
      },
    });
    assert.deepEqual(out, ["sydney", "sydney weather"]);
    assert.equal(calls.length, 1);
    assert.match(calls[0], /duckduckgo\.com\/ac/);
  });

  it("falls back to Google when DDG fails", async () => {
    const out = await fetchSuggestions("paris", { country: "AU" }, {
      fetchImpl: async (u) =>
        u.includes("duckduckgo") ? json({}, 503) : json(["paris", ["paris hilton", "paris weather"]]),
    });
    assert.deepEqual(out, ["paris hilton", "paris weather"]);
  });

  it("caches per query and skips upstream for <2 chars", async () => {
    let n = 0;
    const fetchImpl = async () => {
      n++;
      return json(["ai", ["ai agents"]]);
    };
    assert.deepEqual(await fetchSuggestions("a", {}, { fetchImpl }), []);
    await fetchSuggestions("ai", {}, { fetchImpl });
    await fetchSuggestions(" AI ", {}, { fetchImpl });
    assert.equal(n, 1);
  });

  it("rate limits per IP", async () => {
    const deps = { fetchImpl: async () => json(["x", []]), now: 1_000 };
    let last: Response | undefined;
    for (let i = 0; i < 61; i++) {
      last = await handleSuggest(new URLSearchParams({ q: `q${i}` }), "9.9.9.9", deps);
    }
    assert.equal(last?.status, 429);
  });
});
