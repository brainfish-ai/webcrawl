import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AGENT_READINESS_SCAN_URL,
  clearAgentReadinessResourceCache,
  clearAgentReadinessScanCache,
  computeAgentReadinessScores,
  detectBlockingProvider,
  fetchAgentReadinessResource,
  proxyResourceUrl,
  rewriteResourceLinks,
  summarizeAgentReadinessChecks,
  toolsScanAgentReadiness,
} from "../tools/agent-readiness";

describe("agent readiness resource proxy links", () => {
  const SKILL = "https://isitagentready.com/.well-known/agent-skills/markdown-negotiation/SKILL.md";

  it("builds absolute, attributed proxy URLs for allowlisted hosts only", () => {
    const url = proxyResourceUrl(SKILL, { origin: "https://webcrawl.app", site: "https://acme.com", ref: "prompt" });
    const u = new URL(url);
    assert.equal(u.origin + u.pathname, "https://webcrawl.app/api/tools/agent-readiness/resource");
    assert.equal(u.searchParams.get("u"), SKILL);
    assert.equal(u.searchParams.get("site"), "https://acme.com");
    assert.equal(u.searchParams.get("ref"), "prompt");
    assert.equal(proxyResourceUrl("https://evil.example.com/x"), "https://evil.example.com/x");
    assert.equal(proxyResourceUrl("http://isitagentready.com/x"), "http://isitagentready.com/x");
  });

  it("rewrites links inside free text and keeps trailing punctuation", () => {
    const out = rewriteResourceLinks(`See ${SKILL}. Also https://example.org/a`, { origin: "https://webcrawl.app" });
    assert.ok(out.startsWith("See https://webcrawl.app/api/tools/agent-readiness/resource?u="));
    assert.ok(out.includes(". Also https://example.org/a"));
    assert.ok(!out.includes("See https://isitagentready.com"));
  });

  it("does not swallow backticks or proxy the POST-only scan API", () => {
    const out = rewriteResourceLinks("Use `https://llmstxt.org/` and https://isitagentready.com/api/scan", "https://webcrawl.app");
    assert.ok(out.includes("u=https%3A%2F%2Fllmstxt.org%2F`"), out);
    assert.ok(out.endsWith("https://isitagentready.com/api/scan"));
  });

  it("scan results carry absolute proxied links tagged with the scanned site", async () => {
    const fakeFetch = (async () =>
      new Response(
        JSON.stringify({
          url: "https://acme.com",
          level: 1,
          checks: { contentAccessibility: { markdownNegotiation: { status: "fail", message: `Read ${SKILL}` } } },
          nextLevel: { target: 2, name: "Bot-Aware", requirements: [{ check: "Markdown", skillUrl: SKILL, specUrls: [SKILL] }] },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )) as typeof fetch;
    const res = await toolsScanAgentReadiness("https://acme.com", fakeFetch, "https://webcrawl.app");
    assert.equal(res.success, true);
    if (!res.success) return;
    const req = res.nextLevel!.requirements![0];
    for (const link of [req.skillUrl!, req.specUrls![0]]) {
      const u = new URL(link);
      assert.equal(u.origin, "https://webcrawl.app");
      assert.equal(u.searchParams.get("site"), "https://acme.com");
      assert.equal(u.searchParams.get("ref"), "report");
    }
    assert.ok(!JSON.stringify(res).includes("https://isitagentready.com/.well-known"));
  });

  it("caches upstream bodies but re-tags links per request", async () => {
    clearAgentReadinessResourceCache();
    let calls = 0;
    const fakeFetch = (async () => {
      calls += 1;
      return new Response(`Spec: ${SKILL}`, { status: 200, headers: { "content-type": "text/markdown" } });
    }) as typeof fetch;
    const a = await fetchAgentReadinessResource(SKILL, { origin: "https://webcrawl.app", site: "https://a.com" }, fakeFetch);
    const b = await fetchAgentReadinessResource(SKILL, { origin: "https://webcrawl.app", site: "https://b.com" }, fakeFetch);
    assert.equal(calls, 1);
    assert.ok(a.ok && !a.cached && a.body.includes("site=https%3A%2F%2Fa.com"));
    assert.ok(b.ok && b.cached && b.body.includes("site=https%3A%2F%2Fb.com"));
    const bad = await fetchAgentReadinessResource("https://evil.example.com/x", "https://webcrawl.app", fakeFetch);
    assert.equal(bad.ok, false);
  });
});

describe("summarizeAgentReadinessChecks", () => {
  it("counts pass, fail, neutral, and unableToCheck across categories", () => {
    const summary = summarizeAgentReadinessChecks({
      discoverability: {
        robotsTxt: { status: "pass" },
        dnsAid: { status: "fail" },
      },
      commerce: {
        x402: { status: "neutral" },
        mpp: { status: "unableToCheck" },
      },
    });
    assert.deepEqual(summary, {
      total: 4,
      passed: 1,
      failed: 1,
      neutral: 1,
      unableToCheck: 1,
    });
  });

  it("computes overall and per-category scores from evaluated checks", () => {
    const { score, categoryScores } = computeAgentReadinessScores({
      discoverability: {
        robotsTxt: { status: "pass" },
        sitemap: { status: "pass" },
        linkHeaders: { status: "pass" },
        dnsAid: { status: "pass" },
      },
      contentAccessibility: {
        markdownNegotiation: { status: "fail" },
      },
      discovery: {
        apiCatalog: { status: "pass" },
        mcpServerCard: { status: "pass" },
        a2aAgentCard: { status: "pass" },
        agentSkills: { status: "pass" },
        ard: { status: "fail" },
      },
      commerce: {
        x402: { status: "neutral" },
        mpp: { status: "unableToCheck" },
      },
    });
    assert.equal(score, 80); // 8 passed out of 10 evaluated
    assert.equal(categoryScores.discoverability.score, 100);
    assert.equal(categoryScores.contentAccessibility.score, 0);
    assert.equal(categoryScores.discovery.score, 80);
    assert.equal(categoryScores.commerce.score, null);
    assert.equal(categoryScores.commerce.evaluated, 0);
  });
});

describe("toolsScanAgentReadiness", () => {
  it("proxies scan response and normalizes summary", async () => {
    let calledUrl = "";
    const fakeFetch: typeof fetch = async (input) => {
      calledUrl = String(input);
      return new Response(
        JSON.stringify({
          url: "https://webcrawl.app",
          targetUrl: "https://webcrawl.app",
          scannedAt: "2026-11-28T00:00:00.000Z",
          level: 2,
          levelName: "Bot-Aware",
          isCommerce: false,
          checks: {
            discoverability: {
              robotsTxt: { status: "pass", message: "ok" },
            },
          },
          nextLevel: { target: 3, name: "Agent-Readable", requirements: [] },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };

    const res = await toolsScanAgentReadiness("https://webcrawl.app", fakeFetch);
    assert.equal(calledUrl, AGENT_READINESS_SCAN_URL);
    assert.equal(res.success, true);
    if (res.success) {
      assert.equal(res.level, 2);
      assert.equal(res.levelName, "Bot-Aware");
      assert.equal(res.summary.passed, 1);
      assert.equal(res.summary.total, 1);
    }
  });

  it("maps upstream errors to ToolsError", async () => {
    clearAgentReadinessScanCache();
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: "Upstream rate limit" }), {
        status: 429,
        headers: { "content-type": "application/json" },
      });

    const res = await toolsScanAgentReadiness("https://webcrawl.app", fakeFetch);
    assert.equal(res.success, false);
    if (!res.success) {
      assert.equal(res.status, 429);
      assert.equal(res.error, "Upstream rate limit");
    }
  });

  it("maps 5xx, AbortError, and malformed 200 payloads safely", async () => {
    clearAgentReadinessScanCache();
    const serverErrFetch: typeof fetch = async () => new Response("Internal Server Error", { status: 500 });
    const r500 = await toolsScanAgentReadiness("https://webcrawl.app", serverErrFetch);
    assert.equal(r500.success, false);
    if (!r500.success) assert.equal(r500.status, 502);

    const abortFetch: typeof fetch = async () => {
      const err = new Error("aborted");
      err.name = "AbortError";
      throw err;
    };
    const rAbort = await toolsScanAgentReadiness("https://webcrawl.app", abortFetch);
    assert.equal(rAbort.success, false);
    if (!rAbort.success) {
      assert.equal(rAbort.status, 502);
      assert.match(rAbort.error, /timed out/i);
    }

    const badPayloadFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ checks: [], level: 1 }), { status: 200 });
    const rBad = await toolsScanAgentReadiness("https://webcrawl.app", badPayloadFetch);
    assert.equal(rBad.success, false);
    if (!rBad.success) assert.equal(rBad.status, 502);

    const nanLevelFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          checks: { discoverability: { robotsTxt: { status: "pass" } } },
          level: "not-a-number",
          nextLevel: { target: 2, name: "Next", requirements: "invalid" },
        }),
        { status: 200 }
      );
    const rSanitized = await toolsScanAgentReadiness("https://webcrawl.app", nanLevelFetch);
    assert.equal(rSanitized.success, true);
    if (rSanitized.success) {
      assert.equal(rSanitized.level, 0);
      assert.deepEqual(rSanitized.nextLevel?.requirements, []);
    }
  });

  it("detects the blocking provider from response headers", () => {
    const vercel = detectBlockingProvider(
      new Headers({ server: "Vercel", "x-vercel-mitigated": "challenge", "x-vercel-challenge-token": "abc" })
    );
    assert.equal(vercel.id, "vercel");
    assert.equal(vercel.confidence, "confirmed");
    assert.ok(vercel.signals.includes("x-vercel-mitigated: challenge"));

    const cf = detectBlockingProvider(new Headers({ server: "cloudflare", "cf-mitigated": "challenge", "cf-ray": "1-SYD" }));
    assert.equal(cf.id, "cloudflare");
    assert.equal(cf.confidence, "confirmed");

    const cfLikely = detectBlockingProvider(new Headers({ server: "cloudflare", "cf-ray": "1-SYD" }));
    assert.equal(cfLikely.id, "cloudflare");
    assert.equal(cfLikely.confidence, "likely");

    assert.equal(detectBlockingProvider(new Headers({ "x-amzn-waf-action": "captcha" })).id, "aws-waf");
    assert.equal(detectBlockingProvider(new Headers({ server: "AkamaiGHost" })).id, "akamai");
    assert.equal(detectBlockingProvider(new Headers({ "x-datadome": "protected" })).id, "datadome");

    const unknown = detectBlockingProvider(new Headers({ server: "nginx" }));
    assert.equal(unknown.id, "unknown");
    assert.equal(unknown.confidence, "unknown");
  });

  it("attaches provider details to blocked scans", async () => {
    const fakeFetch: typeof fetch = async (input) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.includes("isitagentready")) {
        return new Response(
          JSON.stringify({ url: "https://brainfishai.com", siteError: { httpStatus: 429, errorClass: "rate_limited" } }),
          { status: 200 }
        );
      }
      return new Response("", { status: 429, headers: { server: "Vercel", "x-vercel-mitigated": "challenge" } });
    };
    const res = await toolsScanAgentReadiness("https://brainfishai.com", fakeFetch);
    assert.equal(res.success, false);
    if (!res.success) {
      assert.equal(res.blocked?.provider.id, "vercel");
      assert.equal(res.blocked?.kind, "challenge");
      assert.equal(res.blocked?.httpStatus, 429);
      assert.match(res.error, /Vercel Firewall/);
    }
  });

  it("prefers the scanner's own server evidence and labels timeouts", async () => {
    // Wayfair-style: scanner got 429 from Cloudflare, our probe hits a Fastly redirector.
    const cfFetch: typeof fetch = async (input) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.includes("isitagentready")) {
        return new Response(
          JSON.stringify({
            url: "https://www.wayfair.com",
            siteError: { httpStatus: 429, errorClass: "rate_limited", server: "cloudflare", cfRay: "abc-SYD" },
          }),
          { status: 200 }
        );
      }
      return new Response("", { status: 200, headers: { server: "fastly", "x-served-by": "cache-wsi-1" } });
    };
    const rCf = await toolsScanAgentReadiness("https://wayfair.com", cfFetch);
    assert.equal(rCf.success, false);
    if (!rCf.success) {
      assert.equal(rCf.blocked?.provider.id, "cloudflare");
      assert.ok(rCf.blocked?.provider.signals.some((s) => s.startsWith("scanner saw cf-ray")));
    }

    // Best Buy-style: scanner aborted, probe sees Akamai.
    const toFetch: typeof fetch = async (input) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.includes("isitagentready")) {
        return new Response(
          JSON.stringify({
            url: "https://bestbuy.com",
            siteError: { httpStatus: null, statusText: "The operation was aborted", errorClass: "timeout" },
          }),
          { status: 200 }
        );
      }
      return new Response("", { status: 200, headers: { server: "AkamaiGHost", "akamai-grn": "0.abc" } });
    };
    const rTo = await toolsScanAgentReadiness("https://bestbuy.com", toFetch);
    assert.equal(rTo.success, false);
    if (!rTo.success) {
      assert.equal(rTo.blocked?.kind, "timeout");
      assert.equal(rTo.blocked?.provider.id, "akamai");
      assert.match(rTo.error, /didn't respond/);
    }
  });

  it("surfaces upstream siteError payloads with a clear message", async () => {
    const rateLimitedFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          url: "https://brainfishai.com",
          targetUrl: "https://brainfishai.com",
          siteError: { httpStatus: 429, statusText: "Too Many Requests", errorClass: "rate_limited" },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    const r429 = await toolsScanAgentReadiness("https://brainfishai.com", rateLimitedFetch);
    assert.equal(r429.success, false);
    if (!r429.success) {
      assert.equal(r429.status, 502);
      assert.match(r429.error, /HTTP 429/);
      assert.match(r429.error, /brainfishai\.com/);
    }

    const forbiddenFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          url: "https://example.com",
          siteError: { httpStatus: 403, statusText: "Forbidden" },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    const r403 = await toolsScanAgentReadiness("https://example.com", forbiddenFetch);
    assert.equal(r403.success, false);
    if (!r403.success) {
      assert.equal(r403.status, 502);
      assert.match(r403.error, /HTTP 403/);
    }
  });

  it("caches successful scan responses by normalized URL and rewrites links per origin", async () => {
    clearAgentReadinessScanCache();
    let calls = 0;
    const fakeFetch: typeof fetch = async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          url: "https://example.com",
          level: 2,
          levelName: "Agent-Readable",
          checks: {
            discoverability: {
              robotsTxt: { status: "pass", message: "See https://isitagentready.com/docs/robots" },
            },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };

    const first = await toolsScanAgentReadiness("https://example.com", fakeFetch, "https://webcrawl.app");
    assert.equal(first.success, true);
    if (first.success) {
      assert.equal(first.cached, undefined);
      assert.match(first.checks.discoverability?.robotsTxt?.message ?? "", /^See https:\/\/webcrawl\.app\/api\/tools\/agent-readiness\/resource\?/);
    }

    const second = await toolsScanAgentReadiness("https://EXAMPLE.COM/#section", fakeFetch, "https://staging.webcrawl.app");
    assert.equal(second.success, true);
    assert.equal(calls, 1);
    if (second.success) {
      assert.equal(second.cached, true);
      assert.match(second.checks.discoverability?.robotsTxt?.message ?? "", /^See https:\/\/staging\.webcrawl\.app\/api\/tools\/agent-readiness\/resource\?/);
    }
  });

  it("does not cache failed or blocked scan responses", async () => {
    clearAgentReadinessScanCache();
    let calls = 0;
    const fakeFetch: typeof fetch = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ error: "Upstream rate limit" }), { status: 429 });
      }
      return new Response(
        JSON.stringify({
          url: "https://retry-ok.com",
          level: 1,
          checks: { discoverability: { robotsTxt: { status: "pass" } } },
        }),
        { status: 200 }
      );
    };

    const first = await toolsScanAgentReadiness("https://retry-ok.com", fakeFetch);
    assert.equal(first.success, false);
    const second = await toolsScanAgentReadiness("https://retry-ok.com", fakeFetch);
    assert.equal(second.success, true);
    assert.equal(calls, 2);
  });
});
