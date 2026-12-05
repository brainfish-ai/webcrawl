import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blockedScrapeError, isBlockedScrape, zeroChargeCredits } from "../scrape-blocked.js";

describe("cloud scrape blocked pages", () => {
  it("treats 403 / 429 / 503 as blocked and a normal 200 page as content", () => {
    assert.equal(isBlockedScrape(403, "Forbidden", ""), true);
    assert.equal(isBlockedScrape(429, "", ""), true);
    assert.equal(isBlockedScrape(503, "Service Unavailable", "busy"), true);
    assert.equal(isBlockedScrape(200, "Quotes", "# Quotes\n\nReal text about things."), false);
    assert.equal(isBlockedScrape(404, "Not found", "# Page not found"), false);
  });

  it("treats a 200 bot-check page as blocked", () => {
    assert.equal(isBlockedScrape(200, "Just a moment...", "Checking your browser before accessing"), true);
  });

  it("charges 0 and keeps the user's balance", () => {
    assert.deepEqual(zeroChargeCredits({ creditsUsed: 40, creditsLimit: 1000 }), {
      charged: 0,
      baseCredits: 0,
      structuredDataCredits: 0,
      used: 40,
      remaining: 960,
      limit: 1000,
    });
    assert.equal(
      zeroChargeCredits({ creditsUsed: 40, creditsLimit: 1000, bonusCredits: 25 }).remaining,
      985
    );
    assert.equal(zeroChargeCredits().charged, 0);
    assert.match(blockedScrapeError(403), /HTTP 403.*no credits were charged/);
  });
});
