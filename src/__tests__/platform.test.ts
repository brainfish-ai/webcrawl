import assert from "node:assert/strict";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { describe, it } from "node:test";
import handler from "../../api/index.js";
import {
  createApiKeyForUser,
  resolveRequestAuth,
  sendOtpCode,
  verifyOtpCode,
} from "../auth/index.js";
import {
  CREDIT_PRICING,
  calculateRequestCredits,
  checkCreditsAvailable,
  finalizeMeteredRequest,
  getUserUsageSummary,
} from "../billing/index.js";
import { db } from "../db/index.js";
import {
  resetPostHogServerClientForTests,
  setPostHogAnalyticsSinkForTests,
  type PostHogAnalyticsClient,
} from "../posthog-analytics.js";
import {
  getCachedMapAsync,
  getCachedPageAsync,
  setCachedMap,
  setCachedPage,
  sha256,
} from "../engine/cache.js";

/**
 * Helper to invoke the Vercel HTTP handler (`api/index.ts`) in-memory without spinning a port.
 */
async function invokeApi(options: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
}): Promise<{
  status: number;
  headers: Record<string, string>;
  json: Record<string, unknown>;
}> {
  const rawBody = options.body ? JSON.stringify(options.body) : "";
  const stream = Readable.from(rawBody ? [Buffer.from(rawBody, "utf8")] : []);
  const req = Object.assign(stream, {
    method: options.method,
    url: options.url,
    headers: {
      host: "localhost:3000",
      "content-type": "application/json",
      ...(options.headers || {}),
    },
    socket: { remoteAddress: "127.0.0.1" },
  }) as unknown as IncomingMessage;

  let statusCode = 200;
  let responseHeaders: Record<string, string> = {};
  const chunks: Buffer[] = [];

  const res = {
    writeHead(status: number, hdrs?: Record<string, string>) {
      statusCode = status;
      if (hdrs) {
        responseHeaders = Object.fromEntries(
          Object.entries(hdrs).map(([k, v]) => [k.toLowerCase(), String(v)])
        );
      }
      return this;
    },
    end(chunk?: string | Buffer) {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
    },
  } as unknown as ServerResponse;

  await handler(req, res);
  const text = Buffer.concat(chunks).toString("utf8");
  return {
    status: statusCode,
    headers: responseHeaders,
    json: text ? (JSON.parse(text) as Record<string, unknown>) : {},
  };
}

describe("WebCrawl Platform: Email OTP Auth, API Keys, 1,000 Credits, L3 Postgres URL Store & Playground", () => {
  it("1. calculates credit costs accurately (1 credit/page crawl + 2 additional credits for structured data)", () => {
    assert.equal(CREDIT_PRICING.MONTHLY_FREE_CREDITS, 1000);
    assert.equal(CREDIT_PRICING.PAGE_CRAWL_CREDIT, 1);
    assert.equal(CREDIT_PRICING.STRUCTURED_DATA_ADDITIONAL_CREDITS, 2);

    // Basic 1-page scrape -> 1 credit
    const basicScrape = calculateRequestCredits({
      endpoint: "/v1/scrape",
      pagesCount: 1,
      hasStructuredData: false,
    });
    assert.equal(basicScrape.baseCredits, 1);
    assert.equal(basicScrape.structuredDataCredits, 0);
    assert.equal(basicScrape.totalCredits, 1);

    // Scrape + structured data -> 1 + 2 = 3 credits
    const structuredScrape = calculateRequestCredits({
      endpoint: "/v1/scrape",
      pagesCount: 1,
      hasStructuredData: true,
    });
    assert.equal(structuredScrape.baseCredits, 1);
    assert.equal(structuredScrape.structuredDataCredits, 2);
    assert.equal(structuredScrape.totalCredits, 3);

    // Multi-page crawl (5 pages) -> 5 credits; with structured extraction -> 5 + 2 = 7 credits
    const crawl5 = calculateRequestCredits({
      endpoint: "/v1/crawl",
      pagesCount: 5,
      hasStructuredData: false,
    });
    assert.equal(crawl5.totalCredits, 5);

    const crawl5Structured = calculateRequestCredits({
      endpoint: "/v1/crawl",
      pagesCount: 5,
      hasStructuredData: true,
    });
    assert.equal(crawl5Structured.baseCredits, 5);
    assert.equal(crawl5Structured.structuredDataCredits, 2);
    assert.equal(crawl5Structured.totalCredits, 7);

    // Search general -> 1 credit; Search shopping/flights/hotels/real-estate/business -> 3 credits
    assert.equal(
      calculateRequestCredits({ endpoint: "/v1/search", category: "general" })
        .totalCredits,
      1
    );
    for (const vertical of [
      "shopping",
      "real-estate",
      "flights",
      "hotels",
      "business",
    ]) {
      const cost = calculateRequestCredits({
        endpoint: "/v1/search",
        category: vertical,
      });
      assert.equal(cost.baseCredits, 1);
      assert.equal(cost.structuredDataCredits, 2);
      assert.equal(cost.totalCredits, 3);
    }
  });

  it("2. sends 6-digit Email OTP, verifies login, grants 1,000 monthly credits, and provisions API key", async () => {
    const captureCalls: Array<Record<string, unknown>> = [];
    const sink: PostHogAnalyticsClient = {
      capture(payload) {
        captureCalls.push(payload);
      },
      identify() {},
      async flush() {},
    };
    setPostHogAnalyticsSinkForTests(sink);

    try {
      const testEmail = `ajain.test.${Date.now()}@brainfish.ai`;
      const otpSent = await sendOtpCode(testEmail, "127.0.0.1");
      assert.equal(otpSent.success, true);
      assert.ok(otpSent.devCode && /^\d{6}$/.test(otpSent.devCode));

      // Wrong code should fail
      const badVerify = await verifyOtpCode(testEmail, "000000");
      assert.equal(badVerify.success, false);

      // Valid 6-digit code succeeds
      const goodVerify = await verifyOtpCode(testEmail, otpSent.devCode!, {
        name: "Ajain Vivek",
        ipAddress: "127.0.0.1",
      });
      assert.equal(goodVerify.success, true);
      assert.equal(goodVerify.isNewUser, true);
      assert.ok(goodVerify.user);
      assert.equal(goodVerify.user!.email, testEmail);
      assert.equal(goodVerify.user!.creditsLimit, 1000);
      assert.equal(goodVerify.user!.creditsUsed, 0);
      assert.ok(goodVerify.sessionToken);
      assert.ok(
        goodVerify.apiKey && goodVerify.apiKey.startsWith("wc_live_")
      );

      const events = captureCalls.map((c) => c.event);
      assert.ok(events.includes("api_key_created"));
      assert.ok(events.includes("user_signed_up"));
      assert.ok(!events.includes("user_logged_in"));
      const signup = captureCalls.find((c) => c.event === "user_signed_up");
      assert.equal(signup?.distinctId, goodVerify.user!.id);
      const keyEvent = captureCalls.find((c) => c.event === "api_key_created");
      assert.equal((keyEvent?.properties as { source?: string })?.source, "signup_default");
      assert.equal((keyEvent?.properties as { is_auto?: boolean })?.is_auto, true);
      assert.ok(!(keyEvent?.properties as Record<string, unknown>)?.api_key);
      assert.ok(!(keyEvent?.properties as Record<string, unknown>)?.rawKey);

      // Returning verify should fire user_logged_in, not another user_signed_up.
      captureCalls.length = 0;
      const otpAgain = await sendOtpCode(testEmail);
      const returning = await verifyOtpCode(testEmail, otpAgain.devCode!);
      assert.equal(returning.isNewUser, false);
      const returningEvents = captureCalls.map((c) => c.event);
      assert.ok(returningEvents.includes("user_logged_in"));
      assert.ok(!returningEvents.includes("user_signed_up"));
    } finally {
      resetPostHogServerClientForTests();
    }
  });

  it("3. creates, authenticates, and revokes API keys", async () => {
    const email = `keys.test.${Date.now()}@brainfish.ai`;
    const otp = await sendOtpCode(email);
    const verified = await verifyOtpCode(email, otp.devCode!);
    const userId = verified.user!.id;

    const newKey = await createApiKeyForUser(userId, "CI Pipeline Key");
    assert.ok(newKey.rawKey.startsWith("wc_live_"));

    // Authenticate fake request with the new key
    const mockReq = {
      headers: {
        authorization: `Bearer ${newKey.rawKey}`,
      },
    } as unknown as IncomingMessage;

    const authCtx = await resolveRequestAuth(mockReq);
    assert.equal(authCtx.authenticated, true);
    assert.ok(authCtx.apiKey);
    assert.equal(authCtx.user?.id, userId);

    // Revoke key and verify it no longer authenticates
    const revoked = await db.revokeApiKey(userId, newKey.record.id);
    assert.equal(revoked, true);

    const authAfterRevoke = await resolveRequestAuth(mockReq);
    assert.equal(authAfterRevoke.authenticated, false);
  });

  it("3b. pages activity logs with offset + hasMore", async () => {
    const email = `activity.page.${Date.now()}@brainfish.ai`;
    const otp = await sendOtpCode(email);
    const verified = await verifyOtpCode(email, otp.devCode!);
    const userId = verified.user!.id;
    const { rawKey } = await createApiKeyForUser(userId, "Pager Key");

    for (let i = 0; i < 5; i++) {
      await db.insertActivityLog({
        userId,
        apiKeyId: null,
        endpoint: "/v1/scrape",
        method: "POST",
        targetUrlOrQuery: `https://example.com/${i}`,
        category: null,
        statusCode: 200,
        creditsCharged: 1,
        cacheHit: false,
        cacheLayer: "miss",
        latencyMs: 10,
        metadata: {},
      });
    }

    const get = (offset: number) =>
      invokeApi({
        method: "GET",
        url: `/v1/account/activity?limit=2&offset=${offset}`,
        headers: { authorization: `Bearer ${rawKey}` },
      });

    const first = await get(0);
    assert.equal(first.status, 200);
    assert.equal((first.json.logs as unknown[]).length, 2);
    assert.equal(first.json.hasMore, true);

    const last = await get(4);
    assert.equal((last.json.logs as unknown[]).length, 1);
    assert.equal(last.json.hasMore, false);

    const firstIds = (first.json.logs as Array<{ id: string }>).map((l) => l.id);
    const secondIds = ((await get(2)).json.logs as Array<{ id: string }>).map((l) => l.id);
    assert.equal(firstIds.some((id) => secondIds.includes(id)), false);
  });

  it("4. stores and retrieves crawled pages and website maps in the shared 3-tier cache (L1/L2/L3 Postgres)", async () => {
    const testUrl = `https://docs.brainfish.ai/test-page-${Date.now()}`;
    const markdown =
      "# Brainfish AI Documentation\n\nWelcome to the autonomous knowledge platform.";
    const contentHash = sha256(markdown);

    setCachedPage(testUrl, "all", {
      title: "Brainfish AI Documentation",
      markdown,
      links: ["https://docs.brainfish.ai/getting-started"],
      structuredData: { product: "Brainfish" },
      statusCode: 200,
      contentHash,
    });

    const cachedPage = await getCachedPageAsync(testUrl, "all");
    assert.ok(cachedPage);
    assert.equal(cachedPage!.title, "Brainfish AI Documentation");
    assert.equal(cachedPage!.markdown, markdown);
    assert.equal(cachedPage!.contentHash, contentHash);

    // Also test website map L3 storage (`crawled_sites`)
    const siteKey = `site-test-${Date.now()}`;
    setCachedMap(
      siteKey,
      {
        links: [
          "https://docs.brainfish.ai/",
          "https://docs.brainfish.ai/api",
        ],
        source: "sitemap+crawl",
        pagesCrawled: 2,
      },
      undefined,
      "docs.brainfish.ai"
    );
    const cachedSite = await getCachedMapAsync(siteKey);
    assert.ok(cachedSite);
    assert.equal(cachedSite!.links.length, 2);
  });

  it("5. executes end-to-end HTTP flows (/v1/auth/*, /v1/parse, /v1/scrape cache hit, /v1/account/usage, /v1/monitors) and deducts credits", async () => {
    // 5a. Health check
    const health = await invokeApi({ method: "GET", url: "/health" });
    assert.equal(health.status, 200);
    assert.equal(health.json.status, "ok");

    // 5b. Send & verify Email OTP via HTTP endpoints
    const email = `e2e.${Date.now()}@brainfish.ai`;
    const sendRes = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/send",
      body: { email },
    });
    assert.equal(sendRes.status, 200);
    const code = String(sendRes.json.devCode);

    const verifyRes = await invokeApi({
      method: "POST",
      url: "/v1/auth/otp/verify",
      body: { email, code, name: "E2E Tester" },
    });
    assert.equal(verifyRes.status, 200);
    const apiKey = String(verifyRes.json.apiKey);
    assert.ok(apiKey.startsWith("wc_live_"));

    const authHeaders = { authorization: `Bearer ${apiKey}` };

    // 5c. Parse raw HTML via POST /v1/parse (charges 3 credits: 1 base + 2 structured parse)
    const parseRes = await invokeApi({
      method: "POST",
      url: "/v1/parse",
      headers: authHeaders,
      body: {
        fileName: "guide.html",
        content:
          "<html><head><title>Guide</title></head><body><h1>Section 1</h1><p>Hello world</p><a href='https://brainfish.ai'>Brainfish</a></body></html>",
      },
    });
    assert.equal(parseRes.status, 200);
    assert.equal(parseRes.headers["x-credits-charged"], "3");
    assert.equal(parseRes.headers["x-credits-remaining"], "997");

    // 5d. Pre-populate a URL in cache and call POST /v1/scrape -> should hit cache and charge 1 credit.
    // Default scrape cache variant is `${retainImages}|full` (full-page markdown default).
    const cachedTargetUrl = `https://www.brainfish.ai/cached-${Date.now()}`;
    setCachedPage(cachedTargetUrl, "all|full", {
      title: "Brainfish Cached Page",
      markdown: "# Brainfish Cached Page\n\nInstant response from cache.",
      links: ["https://www.brainfish.ai/pricing"],
      statusCode: 200,
      contentHash: sha256("# Brainfish Cached Page"),
    });

    const scrapeRes = await invokeApi({
      method: "POST",
      url: "/v1/scrape",
      headers: authHeaders,
      body: { url: cachedTargetUrl },
    });
    assert.equal(scrapeRes.status, 200);
    assert.equal(scrapeRes.json.cached, true);
    assert.equal(scrapeRes.headers["x-credits-charged"], "1");
    assert.equal(scrapeRes.headers["x-credits-remaining"], "996");

    // 5e. Create a Web Monitor on the cached URL (charges 1 credit -> 995 remaining)
    const monitorRes = await invokeApi({
      method: "POST",
      url: "/v1/monitors",
      headers: authHeaders,
      body: { url: cachedTargetUrl, intervalMinutes: 30 },
    });
    assert.equal(monitorRes.status, 200);
    assert.equal(monitorRes.headers["x-credits-charged"], "1");
    assert.equal(monitorRes.headers["x-credits-remaining"], "995");

    // 5f. Verify Account Usage & Activity Logs reflect the 5 credits used (3 + 1 + 1)
    const usageRes = await invokeApi({
      method: "GET",
      url: "/v1/account/usage",
      headers: authHeaders,
    });
    assert.equal(usageRes.status, 200);
    assert.equal(usageRes.json.creditsUsed, 5);
    assert.equal(usageRes.json.creditsRemaining, 995);
    assert.equal(usageRes.json.creditsLimit, 1000);
    assert.ok(Array.isArray(usageRes.json.recentActivity));
    assert.equal((usageRes.json.recentActivity as unknown[]).length, 3);
  });

  it("6. validates Next.js App Router SSR dashboard design system & API Route Handler bridge", async () => {
    const cssPath = path.resolve(process.cwd(), "app/app.css");
    const css = fs.readFileSync(cssPath, "utf8");
    // Shared shell (nav + meter) and the members-only layout that loads the CSS.
    const dashboard = fs.readFileSync(path.resolve(process.cwd(), "app/_app/AppShell.tsx"), "utf8");
    const layout = fs.readFileSync(path.resolve(process.cwd(), "app/app/layout.tsx"), "utf8");
    // Every nav item is a real route.
    for (const view of ["overview", "search", "scrape", "interact", "parse", "crawl", "monitor", "activity", "usage", "billing", "keys", "settings"]) {
      assert.ok(fs.existsSync(path.resolve(process.cwd(), `app/app/${view}/page.tsx`)), `Missing route /app/${view}`);
    }

    // Brainfish charcoal + acid-lime tokens, scoped to .app, with the isometric figure rules
    assert.ok(css.toLowerCase().includes("--ink: #11120f"));
    assert.ok(css.toLowerCase().includes("--lime: #a8eb34"));
    assert.ok(css.includes(".app .iso .iso-sil"));
    assert.ok(layout.includes('import "../app.css"'));
    // No infrastructure wording leaks into the UI
    const appDir = path.resolve(process.cwd(), "app/_app");
    const ui = [dashboard, ...fs.readdirSync(appDir).map((f) => fs.readFileSync(path.join(appDir, f), "utf8"))].join("\n");
    assert.ok(!/Supabase|Postgres|\bL3\b|storageDriver/.test(ui));

    // Overview + all 6 PLAYGROUND items + 4 ACCOUNT items from screenshots
    for (const label of [
      "Overview",
      "Playground",
      "Search the web",
      "Scrape a web page",
      "Interact with a page",
      "Parse a file",
      "Crawl entire website",
      "Monitor the web",
      "Account",
      "Activity Logs",
      "Usage",
      "API Keys",
      "Settings",
    ]) {
      assert.ok(dashboard.includes(label), `Missing UI section: ${label}`);
    }

    // Verify Next.js Web Request -> Response bridge (`handleWebRequest`)
    const { handleWebRequest } = await import("../api-bridge.js");
    const webRes = await handleWebRequest(
      new Request("https://webcrawl.app/v1/health", { method: "GET" })
    );
    assert.equal(webRes.status, 200);
    const webJson = (await webRes.json()) as Record<string, unknown>;
    assert.equal(webJson.status, "ok");
  });

  it("charges a requestId once even when the charge is retried", async () => {
    const { user } = await db.findOrCreateUserByEmail(`idem-${Date.now()}@example.com`);
    const auth = { authenticated: true, isSystemKey: false, isAnonymousAllowed: false, user };
    const charge = () =>
      finalizeMeteredRequest({
        auth,
        costInput: { endpoint: "/v1/interact" },
        targetUrlOrQuery: "https://example.com",
        requestId: `interact:test-run-${user.id}`,
      });

    const usedBefore = user.creditsUsed;
    const first = await charge();
    const second = await charge();
    const after = await db.getUserById(user.id);
    const ledger = (await db.listCreditLedger(user.id)).filter(
      (e) => e.requestId === `interact:test-run-${user.id}`
    );

    assert.equal(first.creditsCharged, 3);
    assert.equal(second.creditsCharged, 3);
    assert.equal(second.creditsUsed, first.creditsUsed);
    assert.equal(first.creditsUsed, usedBefore + 3);
    assert.equal(after?.creditsUsed, usedBefore + 3);
    assert.equal(ledger.length, 1);
  });
});
