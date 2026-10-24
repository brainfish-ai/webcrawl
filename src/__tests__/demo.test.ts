import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  assertPublicUrl,
  checkDemoRateLimit,
  isPrivateAddress,
  resetDemoRateLimit,
  runDemo,
  safeImage,
  toDemoCards,
} from "../demo.js";
import type { SearchResponse } from "../search.js";

const base: SearchResponse = {
  success: true,
  data: [],
  provider: "native-federated",
  latencyMs: 10,
};

describe("demo rate limit", () => {
  beforeEach(() => resetDemoRateLimit());

  it("allows 5 per minute then blocks with retry-after", () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) {
      assert.equal(checkDemoRateLimit("1.2.3.4", t + i).allowed, true);
    }
    const blocked = checkDemoRateLimit("1.2.3.4", t + 10);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec >= 1 && blocked.retryAfterSec <= 60);
    // other IPs unaffected
    assert.equal(checkDemoRateLimit("5.6.7.8", t + 10).allowed, true);
    // window slides
    assert.equal(checkDemoRateLimit("1.2.3.4", t + 61_000).allowed, true);
  });
});

describe("demo SSRF guard", () => {
  it("flags private and loopback ranges", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.1", "172.20.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"]) {
      assert.equal(isPrivateAddress(ip), true, ip);
    }
    for (const ip of ["8.8.8.8", "104.16.1.1", "2606:4700::1111"]) {
      assert.equal(isPrivateAddress(ip), false, ip);
    }
  });

  it("rejects internal hosts, odd ports, credentials and DNS rebinding to private IPs", async () => {
    const pub = async () => ["93.184.216.34"];
    const priv = async () => ["10.0.0.5"];
    await assert.rejects(assertPublicUrl("http://localhost/", pub));
    await assert.rejects(assertPublicUrl("http://169.254.169.254/latest", pub));
    await assert.rejects(assertPublicUrl("https://example.com:8080/", pub));
    await assert.rejects(assertPublicUrl("https://u:p@example.com/", pub));
    await assert.rejects(assertPublicUrl("file:///etc/passwd", pub));
    await assert.rejects(assertPublicUrl("https://evil.example/", priv));
    const ok = await assertPublicUrl("example.com", pub);
    assert.equal(ok.hostname, "example.com");
  });

  it("runDemo scrape returns 400 for private targets without fetching", async () => {
    const r = await runDemo(
      { mode: "scrape", url: "http://127.0.0.1/admin" },
      { resolve: async () => ["127.0.0.1"] }
    );
    assert.equal(r.success, false);
    if (!r.success) assert.equal(r.status, 400);
  });
});

describe("demo cards", () => {
  it("shopping: distinct URLs per store kept, repeats dropped, sorted, best price marked", () => {
    const offer = (vendor: string, price: number, path = "p") => ({
      title: "Sony WH-1000XM5",
      vendor,
      domain: `${vendor.toLowerCase()}.com`,
      url: `https://${vendor.toLowerCase()}.com/${path}`,
      price,
      rawPrice: `$${price}`,
      currency: "AUD",
      source: "json-ld" as const,
    });
    const { cards, summary } = toDemoCards("shopping", {
      ...base,
      offers: [
        offer("Amazon", 449),
        offer("JB", 398),
        offer("Amazon", 455), // same URL as first Amazon offer → dropped
        offer("Amazon", 470, "p-renewed"), // same store, different listing → kept
        offer("Harvey", 429),
      ],
    });
    assert.equal(cards.length, 4);
    assert.equal(cards[0].subtitle, "JB");
    assert.equal(cards[0].best, true);
    assert.equal(cards.filter((c) => c.best).length, 1);
    assert.equal(cards.filter((c) => c.subtitle === "Amazon").length, 2);
    assert.equal(summary, "4 offers from 3 stores");
  });

  it("flights: nonstop label, route and cheapest fare", () => {
    const { cards } = toDemoCards("flights", {
      ...base,
      flights: [
        { title: "x", airline: "Qantas", origin: "SYD", destination: "SIN", duration: "8h 10m", stops: 0, price: 520, priceText: "$520", currency: "AUD", url: "https://a.com", provider: "a.com", extractedVia: "serp-snippet" },
        { title: "y", airline: "Scoot", origin: "SYD", destination: "SIN", stops: 1, price: 389, priceText: "$389", currency: "AUD", url: "https://b.com", provider: "b.com", extractedVia: "serp-snippet" },
      ],
    });
    assert.equal(cards[0].subtitle, "SYD → SIN");
    assert.ok(cards[0].meta?.includes("Nonstop"));
    assert.equal(cards.find((c) => c.best)?.title, "Scoot");
  });

  it("images: https only, relative resolved, unsafe schemes dropped", () => {
    assert.equal(safeImage("https://cdn.x.com/a.jpg"), "https://cdn.x.com/a.jpg");
    assert.equal(safeImage("/img/b.png", "https://shop.com/p"), "https://shop.com/img/b.png");
    assert.equal(safeImage("http://cdn.x.com/a.jpg"), undefined);
    assert.equal(safeImage("javascript:alert(1)"), undefined);
    assert.equal(safeImage("data:image/png;base64,AAAA"), undefined);
    assert.equal(safeImage(""), undefined);
    const { cards } = toDemoCards("real-estate", {
      ...base,
      listings: [
        { title: "t", address: "1 Crown St, Surry Hills", priceText: "$900/wk", listingType: "rent", url: "https://re.com/1", portal: "re.com", image: "https://i.re.com/1.jpg", extractedVia: "json-ld" },
      ],
    });
    assert.equal(cards[0].image, "https://i.re.com/1.jpg");
  });

  it("output never leaks internal engine fields", () => {
    const { cards } = toDemoCards("general", {
      ...base,
      data: [{ title: "T", url: "https://x.com/a", description: "d", sources: ["brave-native" as never], score: 0.9 }],
    });
    const json = JSON.stringify(cards);
    assert.ok(!/brave|score|engine|cache/i.test(json), json);
  });

  it("runDemo search uses injected search, passes category and geo", async () => {
    let seen: Record<string, unknown> = {};
    const r = await runDemo(
      { mode: "search", query: "hotels in Shibuya", category: "hotels" },
      {
        location: { country: "AU", city: "Sydney" },
        search: (async (req: Record<string, unknown>) => {
          seen = req;
          return {
            ...base,
            hotels: [{ name: "Shibuya Stream Excel", pricePerNight: 210, priceText: "$210", currency: "USD", starRating: 4, url: "https://h.com", provider: "h.com", extractedVia: "json-ld" }],
          };
        }) as never,
      }
    );
    assert.equal(seen.category, "hotels");
    assert.equal(seen.city, "Sydney");
    assert.equal(r.success, true);
    if (r.success) {
      assert.equal(r.location, "Sydney");
      assert.equal(r.cards[0].price, "$210/night");
    }
  });

  it("falls back to the browser timezone only when the edge sent no location", async () => {
    const seenReqs: Record<string, unknown>[] = [];
    const search = (async (req: Record<string, unknown>) => {
      seenReqs.push(req);
      return base;
    }) as never;
    const withTz = await runDemo(
      { mode: "search", query: "cafes", category: "local", timezone: "Australia/Sydney" },
      { search }
    );
    assert.equal(seenReqs[0].timezone, "Australia/Sydney");
    assert.equal(withTz.success && withTz.location, "Sydney");

    await runDemo(
      { mode: "search", query: "cafes", category: "local", timezone: "America/Chicago" },
      { search, location: { country: "AU", city: "Sydney" } }
    );
    assert.notEqual(seenReqs[1].timezone, "America/Chicago");

    await runDemo(
      { mode: "search", query: "cafes", category: "local", timezone: "<script>/x" },
      { search }
    );
    assert.equal(seenReqs[2].timezone, undefined);
  });

  it("unknown category falls back to general; empty query is 400", async () => {
    const r = await runDemo({ mode: "search", query: "" });
    assert.equal(r.success, false);
    let cat: unknown;
    await runDemo(
      { query: "x", category: "../../etc" },
      { search: (async (q: Record<string, unknown>) => ((cat = q.category), base)) as never }
    );
    assert.equal(cat, "general");
  });
});
