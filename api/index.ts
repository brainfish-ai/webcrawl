import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  checkUrlsStatusBatch,
  extractWebsiteData,
  fastHtmlToMarkdown,
  fetchWithTlsImpersonation,
  getCachedPage,
  mapWebsiteUrls,
  needsBrowserEscalation,
  setCachedPage,
  sha256,
} from "../src/engine.js";
import {
  rankDocuments,
  type DecisionModelId,
  type RawCandidateDocument,
  type UserLocationContext,
} from "../src/ranker.js";
import { escalateToSandboxOrBrowser } from "../src/sandbox.js";
import {
  searchWeb,
  fetchGoogleNewsSearchRss,
  getSearchCategoriesCatalog,
  type SearchAgentFilters,
} from "../src/search.js";

// In-memory store for async extract jobs (`/v1/extract/:jobId` compatibility)
const extractJobs = new Map<
  string,
  { id: string; status: "completed" | "processing" | "failed"; data?: unknown; url: string; createdAt: number }
>();

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Retain-Images, X-No-Cache",
    "X-Powered-By": "webcrawl/1.0",
  });
  res.end(body);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === "object") {
    return preParsed as Record<string, unknown>;
  }
  if (typeof preParsed === "string" && preParsed.length > 0) {
    return JSON.parse(preParsed) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {return {};}
  return JSON.parse(raw) as Record<string, unknown>;
}

function isCacheDisabled(req: IncomingMessage, body: Record<string, unknown>): boolean {
  if (body.bypassCache === true || body.cache === false) {return true;}
  const noCacheHeader = String(req.headers["x-no-cache"] || "").toLowerCase();
  if (noCacheHeader === "true" || noCacheHeader === "1") {return true;}
  const cacheControl = String(req.headers["cache-control"] || "").toLowerCase();
  if (cacheControl.includes("no-cache") || cacheControl.includes("no-store")) {return true;}
  return false;
}

function checkAuth(req: IncomingMessage): boolean {
  const expectedKey = process.env.WEBCRAWL_API_KEY;
  if (!expectedKey) {return true;} // Open in dev/benchmark if not set
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token || token.length !== expectedKey.length) {return false;}
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expectedKey));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === "OPTIONS") {
    sendJson(res, 200, { ok: true });
    return;
  }

  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const rawPathname = reqUrl.pathname.replace(/\/$/, "") || "/";
  // Normalize `/api/...` prefix so `/api/v1/scrape`, `/api/scrape`, and `/v1/scrape` all work identically
  let pathname = rawPathname;
  if (pathname === "/api") {
    pathname = "/health";
  } else if (pathname.startsWith("/api/v1/") || pathname.startsWith("/api/v2/")) {
    pathname = pathname.slice(4); // `/api/v1/scrape` -> `/v1/scrape`
  } else if (pathname.startsWith("/api/")) {
    const sub = pathname.slice(5); // `/api/scrape` -> `/v1/scrape`, `/api/health` -> `/health`
    pathname = sub === "health" ? "/health" : `/v1/${sub}`;
  }

  if (pathname === "/health" || pathname === "/v1/health" || pathname === "/v1") {
    sendJson(res, 200, {
      name: "webcrawl",
      version: "1.0.0",
      status: "ok",
      runtime: "vercel-fluid-sandbox",
      endpoints: [
        "POST /v1/scrape (or /api/v1/scrape)",
        "POST /v1/map (or /api/v1/map)",
        "POST /v1/search (or /api/v1/search)",
        "POST /v1/rerank (or /api/v1/rerank)",
        "POST /v1/extract (or /api/v1/extract)",
        "GET /v1/extract/:jobId (or /api/v1/extract/:jobId)",
        "POST /v1/status-batch (or /api/v1/status-batch)",
      ],
    });
    return;
  }

  if (!checkAuth(req)) {
    sendJson(res, 401, { success: false, error: "Unauthorized" });
    return;
  }

  try {
    // 1. GET /v1/extract/:jobId
    // GET /v1/search/categories (dynamic category / subcategory / filter catalog for agents)
    if (
      req.method === "GET" &&
      (pathname === "/v1/search/categories" ||
        pathname === "/v2/search/categories")
    ) {
      sendJson(res, 200, { success: true, ...getSearchCategoriesCatalog() });
      return;
    }

    if (req.method === "GET" && pathname.startsWith("/v1/extract/")) {
      const jobId = pathname.split("/").pop() || "";
      const job = extractJobs.get(jobId);
      if (!job) {
        sendJson(res, 404, { success: false, status: "failed", error: "Extract job not found" });
        return;
      }
      sendJson(res, 200, {
        success: true,
        id: job.id,
        status: job.status,
        data: job.data,
      });
      return;
    }

    if (req.method !== "POST") {
      sendJson(res, 405, { success: false, error: `Method ${req.method} not allowed` });
      return;
    }

    const body = await readJsonBody(req);

    // 2. POST /v1/scrape (Firecrawl `/v1/scrape` + Jina Reader `r.jina.ai` compatible)
    if (pathname === "/v1/scrape" || pathname === "/v2/scrape") {
      const start = performance.now();
      const targetUrl = String(body.url || "");
      if (!targetUrl) {
        sendJson(res, 400, { success: false, error: "Missing `url` parameter" });
        return;
      }

      const retainImages =
        body.retainImages === "none" || req.headers["x-retain-images"] === "none" ? "none" : "all";
      const bypassCache = isCacheDisabled(req, body);
      const timeoutMs = Number(body.timeout || 15000);

      if (!bypassCache) {
        const cached = getCachedPage(targetUrl, retainImages);
        if (cached) {
          const latencyMs = Math.round(performance.now() - start);
          sendJson(res, 200, {
            success: true,
            url: targetUrl,
            title: cached.title,
            markdown: cached.markdown,
            links: cached.links,
            cached: true,
            metadata: {
              title: cached.title,
              statusCode: cached.statusCode,
              sourceURL: targetUrl,
              contentHash: cached.contentHash,
              tier: "cache",
              cachedAt: new Date(cached.cachedAt).toISOString(),
              expiresAt: new Date(cached.expiresAt).toISOString(),
              latencyMs,
            },
            data: {
              title: cached.title,
              content: cached.markdown,
              markdown: cached.markdown,
              links: cached.links,
              metadata: { statusCode: cached.statusCode },
            },
          });
          return;
        }
      }

      let statusCode = 200;
      let html = "";
      let tier: "static" | "sandbox" | "cloudflare" = "static";

      // Special fast-path for Google Search / Google News Search URLs (?q=...) to bypass SG_REL JS gate
      let parsedGoogleSearch: { title: string; markdown: string; links: string[] } | null = null;
      try {
        const parsedTarget = new URL(targetUrl);
        const searchQuery = parsedTarget.searchParams.get("q");
        const isGoogleWebSearch =
          parsedTarget.hostname.includes("google.") &&
          parsedTarget.pathname.startsWith("/search") &&
          Boolean(searchQuery);
        const isGoogleNewsSearch =
          parsedTarget.hostname === "news.google.com" && Boolean(searchQuery);

        if ((isGoogleWebSearch || isGoogleNewsSearch) && searchQuery) {
          const [webSearch, newsItems] = await Promise.all([
            searchWeb({ query: searchQuery, limit: 10 }),
            fetchGoogleNewsSearchRss(searchQuery, 10),
          ]);
          const mdLines: string[] = [`# Google Search Results: ${searchQuery}\n`];
          const discoveredLinks: string[] = [];

          if (webSearch.data.length > 0 && !isGoogleNewsSearch) {
            mdLines.push(`## Organic Web Results\n`);
            for (const item of webSearch.data) {
              mdLines.push(`### [${item.title}](${item.url})`);
              if (item.description) {
                mdLines.push(`${item.description}\n`);
              }
              discoveredLinks.push(item.url);
            }
          }

          if (newsItems.length > 0) {
            mdLines.push(`## Google News Results\n`);
            for (const n of newsItems) {
              mdLines.push(`### [${n.title}](${n.url})`);
              if (n.description) {
                mdLines.push(`${n.description}\n`);
              }
              if (!discoveredLinks.includes(n.url)) {
                discoveredLinks.push(n.url);
              }
            }
          }

          if (discoveredLinks.length > 0) {
            parsedGoogleSearch = {
              title: `${searchQuery} - Google Search`,
              markdown: mdLines.join("\n").trim(),
              links: discoveredLinks,
            };
          }
        }
      } catch {
        // Not a valid Google search URL; proceed normally
      }

      if (!parsedGoogleSearch) {
        try {
          const upstreamRes = await fetchWithTlsImpersonation(targetUrl, timeoutMs);
          statusCode = upstreamRes.status;
          html = upstreamRes.html;
        } catch (fetchErr) {
          statusCode = 503;
          html = "";
        }
      }

      let parsed = parsedGoogleSearch
        ? parsedGoogleSearch
        : html
        ? fastHtmlToMarkdown(html, targetUrl, { retainImages })
        : { title: targetUrl, markdown: "", links: [] as string[] };

      // Check if we need Tier 2/3 escalation (JS SPA shell or WAF 403/503 challenge)
      if (Boolean(body.render) || needsBrowserEscalation(statusCode, html, parsed.markdown)) {
        const escalated = await escalateToSandboxOrBrowser(targetUrl, {
          retainImages,
          timeoutMs,
        });
        if (escalated && escalated.markdown.length > parsed.markdown.length) {
          parsed = {
            title: escalated.title,
            markdown: escalated.markdown,
            links: escalated.links,
          };
          statusCode = escalated.statusCode;
          tier = escalated.tier;
        }
      }

      const contentHash = sha256(parsed.markdown);
      if (statusCode >= 200 && statusCode < 400 && parsed.markdown.length > 0) {
        setCachedPage(targetUrl, retainImages, {
          title: parsed.title,
          markdown: parsed.markdown,
          links: parsed.links,
          statusCode,
          contentHash,
        });
      }

      const latencyMs = Math.round(performance.now() - start);
      sendJson(res, 200, {
        success: statusCode < 500,
        url: targetUrl,
        title: parsed.title,
        markdown: parsed.markdown,
        links: parsed.links,
        metadata: {
          title: parsed.title,
          statusCode,
          sourceURL: targetUrl,
          contentHash,
          tier,
          latencyMs,
        },
        // Jina + Firecrawl v2 unified `data` envelope
        data: {
          title: parsed.title,
          content: parsed.markdown,
          markdown: parsed.markdown,
          links: parsed.links,
          metadata: {
            title: parsed.title,
            statusCode,
            sourceURL: targetUrl,
          },
        },
      });
      return;
    }

    // 3. POST /v1/map (Replaces `fireCrawlApp.mapUrl` — full BFS crawl when sitemap missing + 24h cache)
    if (pathname === "/v1/map" || pathname === "/v2/map") {
      const targetUrl = String(body.url || "");
      if (!targetUrl) {
        sendJson(res, 400, { success: false, error: "Missing `url` parameter" });
        return;
      }
      const bypassCache = isCacheDisabled(req, body);
      const rawDomains = Array.isArray(body.selectedDomains)
        ? body.selectedDomains
        : Array.isArray(body.allowedDomains)
        ? body.allowedDomains
        : undefined;
      const result = await mapWebsiteUrls(targetUrl, {
        onlyRootDomain:
          typeof body.onlyRootDomain === "boolean" ? body.onlyRootDomain : undefined,
        includeSubdomains: Boolean(body.includeSubdomains),
        selectedDomains: rawDomains ? rawDomains.map(String) : undefined,
        limit: body.limit ? Number(body.limit) : undefined,
        maxCrawlPages:
          body.maxCrawlPages !== undefined
            ? Number(body.maxCrawlPages)
            : body.maxCrawl !== undefined
            ? Number(body.maxCrawl)
            : undefined,
        timeoutMs: body.timeout ? Number(body.timeout) : undefined,
        maxDepth: body.maxDepth ? Number(body.maxDepth) : undefined,
        bypassCache,
      });
      sendJson(res, 200, result);
      return;
    }

    // 4. POST /v1/status-batch (Replaces `websiteDeletedPages.ts` `scrapeUrl` status checks)
    if (pathname === "/v1/status-batch") {
      const urls = Array.isArray(body.urls) ? body.urls.map(String) : [];
      if (urls.length === 0) {
        sendJson(res, 400, { success: false, error: "Missing `urls` array" });
        return;
      }
      const start = performance.now();
      const results = await checkUrlsStatusBatch(urls, Number(body.timeout || 8000));
      sendJson(res, 200, {
        success: true,
        results,
        latencyMs: Math.round(performance.now() - start),
      });
      return;
    }

    // 5. POST /v1/extract (Replaces `website-extract.ts` `firecrawl.asyncExtract`)
    if (pathname === "/v1/extract" || pathname === "/v2/extract") {
      const urls = Array.isArray(body.urls)
        ? body.urls.map(String)
        : body.url
          ? [String(body.url)]
          : [];
      const targetUrl = urls[0];
      if (!targetUrl) {
        sendJson(res, 400, { success: false, error: "Missing `url` or `urls`" });
        return;
      }
      const start = performance.now();
      const data = await extractWebsiteData(targetUrl, {
        prompt: body.prompt ? String(body.prompt) : undefined,
        schema: (body.schema as Record<string, unknown>) || undefined,
      });
      const jobId = crypto.randomUUID();
      extractJobs.set(jobId, {
        id: jobId,
        status: "completed",
        data,
        url: targetUrl,
        createdAt: Date.now(),
      });
      sendJson(res, 200, {
        success: true,
        id: jobId,
        status: "completed",
        data,
        latencyMs: Math.round(performance.now() - start),
      });
      return;
    }

    const extractUserLocationFromRequest = (
      reqMsg: IncomingMessage,
      reqBody: Record<string, unknown>
    ): UserLocationContext => {
      const getHeader = (name: string): string | undefined => {
        const val = reqMsg.headers[name.toLowerCase()];
        if (typeof val === "string" && val.trim()) {
          try {
            return decodeURIComponent(val.trim());
          } catch {
            return val.trim();
          }
        }
        return undefined;
      };

      const loc: UserLocationContext = {};

      // 1. Vercel / Cloudflare Edge Geo IP headers (baseline fallback)
      const edgeCountry = getHeader("x-vercel-ip-country") || getHeader("cf-ipcountry");
      const edgeRegion = getHeader("x-vercel-ip-country-region") || getHeader("cf-region");
      const edgeCity = getHeader("x-vercel-ip-city") || getHeader("cf-ipcity");
      const edgeTimezone = getHeader("x-vercel-ip-timezone") || getHeader("cf-timezone");

      // Edge geo is only a fallback: when the caller names a place explicitly (body or X-User-* headers),
      // ignore it entirely so region/timezone from the edge IP can't mix with the explicit city/country.
      const bodyHasPlace =
        (typeof reqBody.location === "string" && reqBody.location.trim().length > 0) ||
        (typeof reqBody.location === "object" && reqBody.location !== null) ||
        ["country", "region", "city"].some(
          (k) => typeof reqBody[k] === "string" && String(reqBody[k]).trim().length > 0
        );
      const headerHasPlace = [
        "x-user-location",
        "x-user-country",
        "x-user-region",
        "x-user-city",
      ].some((h) => Boolean(getHeader(h)));
      const hasExplicitPlace = bodyHasPlace || headerHasPlace;

      if (!hasExplicitPlace) {
        if (edgeCountry && edgeCountry !== "XX") {loc.country = edgeCountry.toUpperCase();}
        if (edgeRegion) {loc.region = edgeRegion;}
        if (edgeCity) {loc.city = edgeCity;}
        if (edgeTimezone) {loc.timezone = edgeTimezone;}
      }

      // 2. Explicit custom headers (`X-User-Location`, `X-User-Country`, `X-User-City`, `X-User-Region`)
      const customLocation = getHeader("x-user-location");
      if (customLocation) {
        const parts = customLocation.split(",").map((s) => s.trim()).filter(Boolean);
        if (parts.length === 1) {
          if (parts[0].length === 2) {loc.country = parts[0].toUpperCase();}
          else {loc.city = parts[0];}
        } else if (parts.length >= 2) {
          loc.city = parts[0];
          loc.country = parts[parts.length - 1].toUpperCase();
          if (parts.length >= 3) {loc.region = parts[1];}
        }
      }
      const customCountry = getHeader("x-user-country");
      const customRegion = getHeader("x-user-region");
      const customCity = getHeader("x-user-city");
      const customTimezone = getHeader("x-user-timezone");
      if (customCountry) {loc.country = customCountry.toUpperCase();}
      if (customRegion) {loc.region = customRegion;}
      if (customCity) {loc.city = customCity;}
      if (customTimezone) {loc.timezone = customTimezone;}

      // 3. Explicit request body fields (`location`, `country`, `region`, `city`, `timezone`)
      if (typeof reqBody.location === "string" && reqBody.location.trim()) {
        const parts = reqBody.location.split(",").map((s) => s.trim()).filter(Boolean);
        if (parts.length === 1) {
          if (parts[0].length === 2) {loc.country = parts[0].toUpperCase();}
          else {loc.city = parts[0];}
        } else if (parts.length >= 2) {
          loc.city = parts[0];
          loc.country = parts[parts.length - 1].toUpperCase();
          if (parts.length >= 3) {loc.region = parts[1];}
        }
      } else if (reqBody.location && typeof reqBody.location === "object") {
        const locObj = reqBody.location as Record<string, unknown>;
        if (locObj.country) {loc.country = String(locObj.country).toUpperCase();}
        if (locObj.region) {loc.region = String(locObj.region);}
        if (locObj.city) {loc.city = String(locObj.city);}
        if (locObj.timezone) {loc.timezone = String(locObj.timezone);}
      }

      if (reqBody.country) {loc.country = String(reqBody.country).toUpperCase();}
      if (reqBody.region) {loc.region = String(reqBody.region);}
      if (reqBody.city) {loc.city = String(reqBody.city);}
      if (reqBody.timezone) {loc.timezone = String(reqBody.timezone);}

      return loc;
    };

    // 6. POST /v1/search & /v2/search (Native Multi-Engine Web Search + 5-Stage Document & Decision Model Ranking)
    if (pathname === "/v1/search" || pathname === "/v2/search") {
      const query = String(body.query || "");
      if (!query) {
        sendJson(res, 400, { success: false, error: "Missing `query` parameter" });
        return;
      }
      const bypassCache = isCacheDisabled(req, body);
      const userLocation = extractUserLocationFromRequest(req, body);
      const rawCategories = Array.isArray(body.categories)
        ? body.categories.map(String)
        : undefined;
      const rawSub = body.subcategory;
      const subcategory = Array.isArray(rawSub)
        ? rawSub.map(String)
        : typeof rawSub === "string" && rawSub
        ? rawSub
        : undefined;
      const filters =
        body.filters && typeof body.filters === "object"
          ? (body.filters as SearchAgentFilters)
          : undefined;
      const result = await searchWeb({
        query,
        limit: body.limit ? Number(body.limit) : 5,
        tbs: body.tbs ? String(body.tbs) : undefined,
        lang: body.lang ? String(body.lang) : undefined,
        country: userLocation.country,
        region: userLocation.region,
        city: userLocation.city,
        timezone: userLocation.timezone,
        location: userLocation,
        category: typeof body.category === "string" ? body.category : undefined,
        subcategory,
        filters,
        categories: rawCategories,
        includeDomains: Array.isArray(body.includeDomains)
          ? body.includeDomains.map(String)
          : undefined,
        excludeDomains: Array.isArray(body.excludeDomains)
          ? body.excludeDomains.map(String)
          : undefined,
        bypassCache,
        rankOptions: {
          useDecisionModel:
            typeof (body.rankOptions as Record<string, unknown> | undefined)
              ?.useDecisionModel === "boolean"
              ? Boolean(
                  (body.rankOptions as Record<string, unknown>).useDecisionModel
                )
              : typeof body.useDecisionModel === "boolean"
              ? body.useDecisionModel
              : true,
          decisionModel: (
            (body.rankOptions as Record<string, unknown> | undefined)?.decisionModel ||
            body.decisionModel ||
            "auto"
          ) as DecisionModelId,
          decisionTimeoutMs: Number(
            (body.rankOptions as Record<string, unknown> | undefined)
              ?.decisionTimeoutMs ||
              body.decisionTimeoutMs ||
              1200
          ),
        },
        scrapeOptions: body.scrapeOptions as {
          formats?: Array<"markdown" | "links" | "html">;
          retainImages?: "all" | "none";
          scrapeTimeoutMs?: number;
        },
      });
      sendJson(res, 200, result);
      return;
    }

    // 7. POST /v1/rerank & /v2/rerank (Standalone 5-Stage Document & Decision Model Reranker)
    if (pathname === "/v1/rerank" || pathname === "/v2/rerank") {
      const query = String(body.query || "");
      const rawDocs = Array.isArray(body.documents) ? body.documents : [];
      if (!query || rawDocs.length === 0) {
        sendJson(res, 400, {
          success: false,
          error: "Missing `query` or `documents` array",
        });
        return;
      }

      const candidates: RawCandidateDocument[] = rawDocs.map((d, idx) => {
        if (typeof d === "string") {
          return {
            title: d.slice(0, 120),
            url: `https://document.local/${idx + 1}`,
            description: d,
            markdown: d,
            engineRank: idx + 1,
          };
        }
        const obj = d as Record<string, unknown>;
        return {
          title: String(obj.title || ""),
          url: String(obj.url || `https://document.local/${idx + 1}`),
          description: String(obj.description || obj.snippet || obj.text || ""),
          markdown: obj.markdown ? String(obj.markdown) : undefined,
          publishedDate: obj.publishedDate ? String(obj.publishedDate) : undefined,
          engineRank: typeof obj.rank === "number" ? obj.rank : idx + 1,
        };
      });

      const modelParam = String(
        body.decisionModel || body.model || "auto"
      ) as DecisionModelId;
      const topK = body.topK
        ? Number(body.topK)
        : body.limit
        ? Number(body.limit)
        : candidates.length;

      const userLocation = extractUserLocationFromRequest(req, body);
      const ranked = await rankDocuments(query, candidates, {
        topK,
        useDecisionModel:
          typeof body.useDecisionModel === "boolean"
            ? body.useDecisionModel
            : modelParam !== "none",
        decisionModel: modelParam,
        decisionTimeoutMs: body.decisionTimeoutMs
          ? Number(body.decisionTimeoutMs)
          : 1500,
        userLocation,
      });

      sendJson(res, 200, {
        success: true,
        query,
        data: ranked.results,
        rankingMetrics: ranked.rankingMetrics,
      });
      return;
    }

    sendJson(res, 404, { success: false, error: `Route ${pathname} not found` });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    sendJson(res, 500, { success: false, error: message });
  }
}
