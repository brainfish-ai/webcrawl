import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  checkToolsRateLimit,
  resetToolsRateLimit,
  toolsLimitMessage,
  toolsRateConfigFromEnv,
} from "../tools/rate-limit";
import { toolsApiKeyConfigured, TOOLS_API_KEY_ENV } from "../tools/house";
import { buildLlmsTxtFiles, buildSitemapXml } from "../tools/handler";

describe("free tools rate limit", () => {
  beforeEach(() => resetToolsRateLimit());

  it("allows up to ipMax then blocks with retry", () => {
    const cfg = { ipMax: 3, ipWindowMs: 60_000, dailyGlobalMax: 100 };
    const t = 1_700_000_000_000;
    assert.equal(checkToolsRateLimit("1.1.1.1", t, cfg).allowed, true);
    assert.equal(checkToolsRateLimit("1.1.1.1", t + 1, cfg).allowed, true);
    assert.equal(checkToolsRateLimit("1.1.1.1", t + 2, cfg).allowed, true);
    const blocked = checkToolsRateLimit("1.1.1.1", t + 3, cfg);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.reason, "ip");
    assert.ok(blocked.retryAfterSec >= 1);
    assert.equal(checkToolsRateLimit("2.2.2.2", t + 3, cfg).allowed, true);
  });

  it("enforces daily global cap", () => {
    const cfg = { ipMax: 100, ipWindowMs: 60_000, dailyGlobalMax: 2 };
    const t = Date.UTC(2026, 10, 11, 12, 0, 0);
    assert.equal(checkToolsRateLimit("a", t, cfg).allowed, true);
    assert.equal(checkToolsRateLimit("b", t + 1, cfg).allowed, true);
    const blocked = checkToolsRateLimit("c", t + 2, cfg);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.reason, "daily");
  });

  it("reads env overrides with safe defaults", () => {
    const cfg = toolsRateConfigFromEnv({
      WEBCRAWL_TOOLS_IP_MAX: "12",
      WEBCRAWL_TOOLS_IP_WINDOW_MS: "120000",
      WEBCRAWL_TOOLS_DAILY_CAP: "50",
    } as unknown as NodeJS.ProcessEnv);
    assert.equal(cfg.ipMax, 12);
    assert.equal(cfg.ipWindowMs, 120_000);
    assert.equal(cfg.dailyGlobalMax, 50);
  });

  it("reports missing house key", () => {
    assert.equal(toolsApiKeyConfigured({} as unknown as NodeJS.ProcessEnv), false);
    assert.equal(
      toolsApiKeyConfigured({ [TOOLS_API_KEY_ENV]: "wc_live_test" } as unknown as NodeJS.ProcessEnv),
      true
    );
    assert.match(toolsLimitMessage("unconfigured"), /free account/i);
  });

  it("builds llms.txt drafts without em dashes", () => {
    const files = buildLlmsTxtFiles({
      siteUrl: "https://example.com",
      siteHost: "example.com",
      entries: [{ url: "https://example.com/docs", title: "Docs", summary: "Start here" }],
    });
    assert.match(files.llmsTxt, /# example.com/);
    assert.match(files.llmsFullTxt, /## Docs/);
    assert.equal(/—|--/.test(files.llmsTxt), false);
    assert.equal(/—|--/.test(files.llmsFullTxt), false);
  });

  it("blocks by browser fingerprint before IP limit and isolates quotas per tool", () => {
    const cfg = { ipMax: 8, fpMax: 2, ipWindowMs: 60_000, dailyGlobalMax: 100 };
    const t = 1_700_000_000_000;
    const r1 = checkToolsRateLimit("1.1.1.1", t, cfg, "fp_abc", "scrape");
    assert.equal(r1.allowed, true);
    assert.equal(r1.remainingFp, 1);
    const r2 = checkToolsRateLimit("1.1.1.1", t + 1, cfg, "fp_abc", "scrape");
    assert.equal(r2.allowed, true);
    assert.equal(r2.remainingFp, 0);
    const blocked = checkToolsRateLimit("2.2.2.2", t + 2, cfg, "fp_abc", "scrape");
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.reason, "fingerprint");

    // Other tools for the same IP and fingerprint remain unblocked.
    const otherTool = checkToolsRateLimit("1.1.1.1", t + 3, cfg, "fp_abc", "map");
    assert.equal(otherTool.allowed, true);
    assert.equal(otherTool.remainingFp, 1);
    assert.equal(checkToolsRateLimit("1.1.1.1", t + 4, cfg, "fp_other", "scrape").allowed, true);
  });

  it("buildSitemapXml formats deduplicated, XML-escaped urlset", () => {
    const xml = buildSitemapXml(
      [
        "https://example.com/",
        "https://example.com/search?a=1&b=2",
        "https://example.com/",
      ],
      { lastmod: "2026-11-28", changefreq: "weekly" }
    );
    assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
    assert.match(xml, /<loc>https:\/\/example\.com\/search\?a=1&amp;b=2<\/loc>/);
    assert.match(xml, /<lastmod>2026-11-28<\/lastmod>/);
    assert.match(xml, /<changefreq>weekly<\/changefreq>/);
    assert.equal((xml.match(/<url>/g) ?? []).length, 2);
  });
});
