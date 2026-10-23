import {
  decodeHtmlEntities,
  fastHtmlToMarkdown,
  fetchWithTlsImpersonation,
  getCachedPage,
  setCachedPage,
  sha256,
} from "./engine.js";
import {
  rankDocuments,
  type DecisionModelId,
  type DocumentScoreBreakdown,
  type RawCandidateDocument,
  type SearchEngineSource,
  type UserLocationContext,
} from "./ranker.js";

export interface SearchRequest {
  query: string;
  limit?: number;
  tbs?: string;
  lang?: string;
  country?: string;
  region?: string;
  city?: string;
  timezone?: string;
  location?: string | UserLocationContext;
  categories?: Array<"general" | "news" | "academic" | "tech" | "shopping">;
  includeDomains?: string[];
  excludeDomains?: string[];
  bypassCache?: boolean;
  rankOptions?: {
    useDecisionModel?: boolean;
    decisionModel?: DecisionModelId;
    decisionTimeoutMs?: number;
    quorumTimeoutMs?: number;
    maxPerDomain?: number;
  };
  scrapeOptions?: {
    formats?: Array<"markdown" | "links" | "html">;
    retainImages?: "all" | "none";
    scrapeTimeoutMs?: number;
  };
}

export interface SearchResultItem {
  title: string;
  url: string;
  canonicalUrl?: string;
  description: string;
  markdown?: string;
  links?: string[];
  publishedDate?: string;
  score?: number;
  rank?: number;
  sources?: SearchEngineSource[];
  highlights?: string[];
  scoreBreakdown?: DocumentScoreBreakdown;
}

export interface SearchResponse {
  success: boolean;
  data: SearchResultItem[];
  provider: "native-federated" | "brave" | "serper" | "ddg-edge";
  cached?: boolean;
  latencyMs: number;
  userLocation?: UserLocationContext;
  rankingMetrics?: {
    totalCandidates: number;
    uniqueCandidates: number;
    lexicalLatencyMs: number;
    decisionLatencyMs: number;
    totalRankingLatencyMs: number;
    decisionModelUsed: string | null;
    enginesContributing: SearchEngineSource[];
  };
}

const KNOWN_CITY_TO_GEO: Array<{
  pattern: RegExp;
  city: string;
  region?: string;
  country: string;
}> = [
  { pattern: /\bsydney\b/i, city: "Sydney", region: "NSW", country: "AU" },
  { pattern: /\bmelbourne\b/i, city: "Melbourne", region: "VIC", country: "AU" },
  { pattern: /\bbrisbane\b/i, city: "Brisbane", region: "QLD", country: "AU" },
  { pattern: /\bperth\b/i, city: "Perth", region: "WA", country: "AU" },
  { pattern: /\badelaide\b/i, city: "Adelaide", region: "SA", country: "AU" },
  { pattern: /\bcanberra\b/i, city: "Canberra", region: "ACT", country: "AU" },
  { pattern: /\baustralia\b/i, city: "", country: "AU" },
  { pattern: /\blondon\b/i, city: "London", country: "GB" },
  { pattern: /\btoronto\b/i, city: "Toronto", region: "ON", country: "CA" },
  { pattern: /\bvancouver\b/i, city: "Vancouver", region: "BC", country: "CA" },
  { pattern: /\bauckland\b/i, city: "Auckland", country: "NZ" },
  { pattern: /\bsingapore\b/i, city: "Singapore", country: "SG" },
  { pattern: /\bmumbai\b/i, city: "Mumbai", region: "MH", country: "IN" },
  { pattern: /\bbengaluru|bangalore\b/i, city: "Bengaluru", region: "KA", country: "IN" },
];

const COUNTRY_CODE_TO_NAME: Record<string, string> = {
  AU: "Australia",
  US: "United States",
  GB: "UK",
  UK: "UK",
  CA: "Canada",
  NZ: "New Zealand",
  IN: "India",
  SG: "Singapore",
  IE: "Ireland",
  DE: "Germany",
  FR: "France",
  JP: "Japan",
};

const COUNTRY_TO_DDG_KL: Record<string, string> = {
  AU: "au-en",
  US: "us-en",
  GB: "uk-en",
  UK: "uk-en",
  CA: "ca-en",
  NZ: "nz-en",
  IN: "in-en",
  SG: "sg-en",
  IE: "ie-en",
  ZA: "za-en",
  DE: "de-de",
  FR: "fr-fr",
  JP: "jp-jp",
};

export function resolveUserLocation(req: SearchRequest): UserLocationContext {
  const loc: UserLocationContext = {};

  if (typeof req.location === "string" && req.location.trim()) {
    const parts = req.location
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 1) {
      if (parts[0].length === 2) {
        loc.country = parts[0].toUpperCase();
      } else {
        loc.city = parts[0];
      }
    } else if (parts.length === 2) {
      loc.city = parts[0];
      loc.country = parts[1].length === 2 ? parts[1].toUpperCase() : parts[1];
    } else if (parts.length >= 3) {
      loc.city = parts[0];
      loc.region = parts[1];
      loc.country =
        parts[parts.length - 1].length === 2
          ? parts[parts.length - 1].toUpperCase()
          : parts[parts.length - 1];
    }
  } else if (req.location && typeof req.location === "object") {
    Object.assign(loc, req.location);
  }

  if (req.country) {loc.country = req.country.trim().toUpperCase();}
  if (req.region) {loc.region = req.region.trim();}
  if (req.city) {loc.city = req.city.trim();}
  if (req.timezone) {loc.timezone = req.timezone.trim();}

  // Also infer location when the query explicitly names a known city/country (e.g. "top news in Sydney")
  for (const entry of KNOWN_CITY_TO_GEO) {
    if (entry.pattern.test(req.query)) {
      if (!loc.country) {loc.country = entry.country;}
      if (!loc.city && entry.city) {loc.city = entry.city;}
      if (!loc.region && entry.region) {loc.region = entry.region;}
      break;
    }
  }

  // Infer country from IANA timezone if country is still unset (e.g. "Australia/Sydney" -> AU, Sydney)
  if (loc.timezone && !loc.country) {
    if (loc.timezone.startsWith("Australia/")) {
      loc.country = "AU";
      if (!loc.city) {
        loc.city = loc.timezone.split("/")[1]?.replace(/_/g, " ");
      }
    } else if (loc.timezone === "Pacific/Auckland") {
      loc.country = "NZ";
      if (!loc.city) {loc.city = "Auckland";}
    } else if (loc.timezone === "Europe/London") {
      loc.country = "GB";
      if (!loc.city) {loc.city = "London";}
    } else if (loc.timezone === "Asia/Singapore") {
      loc.country = "SG";
      if (!loc.city) {loc.city = "Singapore";}
    }
  }

  return loc;
}

const searchCache = new Map<
  string,
  {
    data: SearchResultItem[];
    provider: SearchResponse["provider"];
    rankingMetrics?: SearchResponse["rankingMetrics"];
    expiresAt: number;
  }
>();
const SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours warm edge cache

/**
 * High-speed Native Multi-Engine Web Search + 5-Stage Document & Decision Model Reranker (`/v1/search` & `/api/v1/search`).
 * Uses Hedged Quorum Racing + Weighted Reciprocal Rank Fusion (W-RRF) + Fielded BM25F+ + ColBERT Subword MaxSim +
 * Vercel AI Gateway Decision Models (`baseten/mammoth-1` & `convaiinnovations/laya`).
 */
export async function searchWeb(req: SearchRequest): Promise<SearchResponse> {
  const start = performance.now();
  const limit = Math.min(Math.max(req.limit ?? 5, 1), 25);

  // Build effective query with domain filters
  let effectiveQuery = req.query.trim();
  if (req.includeDomains?.length) {
    const siteClause = req.includeDomains.map((d) => `site:${d}`).join(" OR ");
    effectiveQuery = `${effectiveQuery} (${siteClause})`;
  }
  if (req.excludeDomains?.length) {
    const excludeClause = req.excludeDomains.map((d) => `-site:${d}`).join(" ");
    effectiveQuery = `${effectiveQuery} ${excludeClause}`;
  }

  const userLocation = resolveUserLocation(req);
  const hasGeo = Boolean(userLocation.country || userLocation.city || userLocation.region);

  // Detect local-intent or shopping-intent queries where the user did not type their city/country
  // in the query text itself, and enrich the query so upstream search engines return local results.
  const isShoppingIntentQuery =
    req.categories?.includes("shopping" as "general") ||
    /\b(buy|price|prices|deals|deal|sale|sales|discount|cheap|cheapest|shop|shopping|store|stockist|retailer|coupon|voucher|promo|for sale|where to buy|cost|rrp|aud|gbp|cad|nzd|specials)\b/i.test(
      effectiveQuery
    );
  const isLocalIntentQuery =
    isShoppingIntentQuery ||
    req.categories?.includes("news") ||
    /\b(news|headlines|breaking|weather|forecast|local|near me|events|traffic|trains|transport|restaurants|cinema|jobs)\b/i.test(
      effectiveQuery
    );
  const queryAlreadyHasPlace =
    KNOWN_CITY_TO_GEO.some((g) => g.pattern.test(effectiveQuery)) ||
    Boolean(
      userLocation.city &&
        effectiveQuery.toLowerCase().includes(userLocation.city.toLowerCase())
    ) ||
    Boolean(
      userLocation.country &&
        effectiveQuery
          .toLowerCase()
          .includes(
            (COUNTRY_CODE_TO_NAME[userLocation.country] || userLocation.country).toLowerCase()
          )
    );

  // For shopping queries, country-level localization (e.g. "Australia") yields national + local retailers
  // (`jbhifi.com.au`, `harveynorman.com.au`, `ozbargain.com.au`, `kogan.com`), whereas for news/weather/events,
  // city-level localization (e.g. "Sydney") yields hyper-local coverage.
  const geoSuffix = isShoppingIntentQuery
    ? COUNTRY_CODE_TO_NAME[userLocation.country || ""] ||
      userLocation.country ||
      userLocation.city ||
      ""
    : userLocation.city ||
      COUNTRY_CODE_TO_NAME[userLocation.country || ""] ||
      userLocation.country ||
      "";

  const localizedSearchQuery =
    isLocalIntentQuery && !queryAlreadyHasPlace && hasGeo
      ? `${effectiveQuery} ${geoSuffix}`.trim()
      : effectiveQuery;

  const useDecisionModel = req.rankOptions?.useDecisionModel !== false;
  const decisionModel: DecisionModelId = req.rankOptions?.decisionModel ?? "auto";

  const cacheKey = JSON.stringify({
    q: localizedSearchQuery,
    country: userLocation.country,
    city: userLocation.city,
    limit,
    tbs: req.tbs,
    categories: req.categories,
    useDecisionModel,
    decisionModel,
    scrape: Boolean(req.scrapeOptions?.formats?.length),
  });

  if (!req.bypassCache) {
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return {
        success: true,
        data: cached.data,
        provider: cached.provider,
        cached: true,
        latencyMs: Math.round(performance.now() - start),
        ...(hasGeo ? { userLocation } : {}),
        rankingMetrics: cached.rankingMetrics,
      };
    }
  }

  const perEngineLimit = Math.min(Math.max(limit + 4, 8), 15);
  const quorumTimeoutMs = req.rankOptions?.quorumTimeoutMs ?? 2400;

  // Stage 1: Hedged Multi-Engine Native Federation
  const rawCandidates = await fetchHedgedNativeFederation(
    localizedSearchQuery,
    perEngineLimit,
    req,
    userLocation,
    quorumTimeoutMs
  );

  // Stage 2: Pre-rank with W-RRF + Lexical BM25F+ so if content scraping is requested,
  // we only scrape the highest-value top candidate URLs.
  const wantsMarkdown = req.scrapeOptions?.formats?.includes("markdown");
  const wantsLinks = req.scrapeOptions?.formats?.includes("links");

  // Enrich any candidates that are ALREADY in our warm 24-hour pageCache for 0ms cost!
  const retainImages = req.scrapeOptions?.retainImages ?? "all";
  for (const cand of rawCandidates) {
    if (!cand.url) {continue;}
    const warm = getCachedPage(cand.url, retainImages);
    if (warm) {
      cand.markdown = warm.markdown;
      cand.links = warm.links;
    }
  }

  // Stage 3: Optional parallel content scraping (when `scrapeOptions.formats` includes "markdown" or "links")
  if ((wantsMarkdown || wantsLinks) && rawCandidates.length > 0) {
    const preRanked = await rankDocuments(localizedSearchQuery, rawCandidates, {
      topK: limit + 2,
      useDecisionModel: false,
      userLocation,
    });
    const urlsToScrape = new Set(preRanked.results.slice(0, limit).map((r) => r.url));
    const scrapeTimeoutMs = req.scrapeOptions?.scrapeTimeoutMs ?? 2500;

    await Promise.all(
      rawCandidates.map(async (item) => {
        if (!item.url || !urlsToScrape.has(item.url) || item.markdown) {return;}
        try {
          const res = await fetchWithTlsImpersonation(item.url, scrapeTimeoutMs);
          if (res.status < 200 || res.status >= 400 || !res.html) {return;}
          const parsed = fastHtmlToMarkdown(res.html, item.url, { retainImages });
          setCachedPage(item.url, retainImages, {
            title: parsed.title || item.title,
            markdown: parsed.markdown,
            links: parsed.links,
            statusCode: res.status,
            contentHash: sha256(parsed.markdown),
          });
          if (wantsMarkdown) {item.markdown = parsed.markdown;}
          if (wantsLinks) {item.links = parsed.links;}
        } catch {
          // Keep SERP snippet if individual page times out
        }
      })
    );
  }

  // Stage 4 & 5: Full 5-Stage Document & Passage Ranking + Vercel AI Gateway Decision Model (`baseten/mammoth-1` / `convaiinnovations/laya`)
  const ranked = await rankDocuments(localizedSearchQuery, rawCandidates, {
    topK: limit,
    useDecisionModel,
    decisionModel,
    decisionTimeoutMs: req.rankOptions?.decisionTimeoutMs ?? 1200,
    decisionTopN: Math.min(limit + 3, 12),
    maxPerDomain: req.rankOptions?.maxPerDomain,
    userLocation,
  });

  const finalItems: SearchResultItem[] = ranked.results.map((doc) => ({
    title: doc.title,
    url: doc.url,
    canonicalUrl: doc.canonicalUrl,
    description: doc.description,
    ...(wantsMarkdown && doc.markdown ? { markdown: doc.markdown } : {}),
    ...(wantsLinks && doc.links ? { links: doc.links } : {}),
    ...(doc.publishedDate ? { publishedDate: doc.publishedDate } : {}),
    score: doc.score,
    rank: doc.rank,
    sources: doc.sources,
    highlights: doc.highlights,
    scoreBreakdown: doc.scoreBreakdown,
  }));

  const provider: SearchResponse["provider"] =
    ranked.rankingMetrics.enginesContributing.length > 1
      ? "native-federated"
      : ranked.rankingMetrics.enginesContributing.includes("serper")
      ? "serper"
      : ranked.rankingMetrics.enginesContributing.includes("brave-api") ||
        ranked.rankingMetrics.enginesContributing.includes("brave-native")
      ? "brave"
      : "ddg-edge";

  if (finalItems.length > 0) {
    searchCache.set(cacheKey, {
      data: finalItems,
      provider,
      rankingMetrics: ranked.rankingMetrics,
      expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
    });
  }

  return {
    success: true,
    data: finalItems,
    provider,
    cached: false,
    latencyMs: Math.round(performance.now() - start),
    ...(hasGeo ? { userLocation } : {}),
    rankingMetrics: ranked.rankingMetrics,
  };
}

/**
 * Stage 1: Hedged Multi-Engine Native Federation with Early-Exit Quorum.
 * Fires all native zero-key search engines concurrently and exits as soon as a fast
 * quorum (at least 2 engines + >= limit results + 80ms grace window) finishes,
 * preventing any single slow engine from inflating tail latency.
 */
async function fetchHedgedNativeFederation(
  query: string,
  perEngineLimit: number,
  req: SearchRequest,
  userLocation: UserLocationContext,
  quorumTimeoutMs: number
): Promise<RawCandidateDocument[]> {
  const collected: RawCandidateDocument[] = [];
  let completedPrimaryEngines = 0;
  let totalCompletedEngines = 0;

  const isAcademicQuery =
    req.categories?.includes("academic") ||
    /\b(arxiv|paper|research|theorem|algorithm|neural|benchmark|retrieval|bm25|rrf|llm|transformer)\b/i.test(
      query
    );
  const isTechQuery =
    req.categories?.includes("tech") ||
    /\b(github|typescript|javascript|python|rust|vercel|nextjs|react|api|docker|kubernetes|database|ai|sdk|crawler)\b/i.test(
      query
    );

  const isShoppingQuery =
    req.categories?.includes("shopping") ||
    /\b(buy|price|prices|deals|deal|sale|sales|discount|cheap|cheapest|shop|shopping|store|stockist|retailer|coupon|voucher|promo|for sale|where to buy|cost|rrp|aud|gbp|cad|nzd|specials)\b/i.test(
      query
    );

  const tasks: Array<{ name: SearchEngineSource; primary: boolean; promise: Promise<RawCandidateDocument[]> }> = [
    {
      name: "brave-native",
      primary: true,
      promise: fetchBraveNativeSerp(query, perEngineLimit, userLocation),
    },
    {
      name: "ddg-lite",
      primary: true,
      promise: fetchDuckDuckGoLiteOnly(query, perEngineLimit, userLocation),
    },
  ];

  if (!isShoppingQuery) {
    tasks.push(
      {
        name: "google-news-rss",
        primary: false,
        promise: fetchGoogleNewsSearchRss(
          query,
          Math.min(perEngineLimit, 8),
          userLocation,
          req.lang
        ),
      },
      {
        name: "wikipedia",
        primary: false,
        promise: fetchWikipediaOpenSearch(query, 4),
      }
    );
  } else {
    // For shopping queries, also run an un-suffixed or deal-focused DDG/Brave federation pass
    // so both exact product pages and regional price-comparison hubs are captured
    tasks.push({
      name: "google-news-rss",
      primary: false,
      promise: fetchGoogleNewsSearchRss(
        query,
        Math.min(perEngineLimit, 4),
        userLocation,
        req.lang
      ),
    });
  }

  if (isTechQuery) {
    tasks.push({
      name: "hn-algolia",
      primary: false,
      promise: fetchHackerNewsAlgolia(query, 5),
    });
  }

  if (isAcademicQuery) {
    tasks.push({
      name: "arxiv",
      primary: false,
      promise: fetchArxivApi(query, 5),
    });
  }

  if (process.env.SERPER_API_KEY) {
    tasks.push({
      name: "serper",
      primary: true,
      promise: fetchSerperApi(query, perEngineLimit, req),
    });
  }

  if (process.env.BRAVE_SEARCH_API_KEY) {
    tasks.push({
      name: "brave-api",
      primary: true,
      promise: fetchBraveSearchApi(query, perEngineLimit),
    });
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    let graceTimer: ReturnType<typeof setTimeout> | null = null;
    const hardTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve();
      }
    }, quorumTimeoutMs);

    const checkQuorum = () => {
      if (settled) {return;}
      if (totalCompletedEngines >= tasks.length) {
        settled = true;
        clearTimeout(hardTimer);
        if (graceTimer) {clearTimeout(graceTimer);}
        resolve();
        return;
      }
      // Early-exit quorum: at least 1 primary web engine + 2 total engines + enough candidates
      if (
        completedPrimaryEngines >= 1 &&
        totalCompletedEngines >= 2 &&
        collected.length >= perEngineLimit &&
        !graceTimer
      ) {
        graceTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            clearTimeout(hardTimer);
            resolve();
          }
        }, 90);
      }
    };

    for (const task of tasks) {
      task.promise
        .then((items) => {
          if (items.length > 0) {
            collected.push(...items);
            if (task.primary) {completedPrimaryEngines++;}
          }
        })
        .catch(() => {
          // ignore engine error
        })
        .finally(() => {
          totalCompletedEngines++;
          checkQuorum();
        });
    }
  });

  return collected;
}

/**
 * 1. Brave Search Native HTML parser via Impit Chrome TLS impersonation (`search.brave.com/search`).
 * Independent web index with zero API keys required.
 */
export async function fetchBraveNativeSerp(
  query: string,
  limit: number,
  userLocation?: UserLocationContext
): Promise<RawCandidateDocument[]> {
  try {
    const countryParam = userLocation?.country
      ? `&country=${encodeURIComponent(userLocation.country.toLowerCase())}`
      : "";
    const url = `https://search.brave.com/search?q=${encodeURIComponent(
      query
    )}&source=web${countryParam}`;
    const res = await fetchWithTlsImpersonation(url, 2200);
    if (res.status !== 200 || !res.html) {return [];}

    const html = res.html;
    const items: RawCandidateDocument[] = [];
    const seen = new Set<string>();

    // Brave organic web results use `data-type="web"` blocks or `<a href="https://..." class="... l1 ...">`
    const snippetBlocks = html.split(/data-type=["']web["']/i).slice(1);

    for (const block of snippetBlocks) {
      if (items.length >= limit) {break;}
      const linkMatch = block.match(
        /<a[^>]+href=["'](https?:\/\/(?!(?:search|cdn\.search|imgs\.search)\.brave\.com)[^"']+)["'][^>]*>([\s\S]*?)<\/a>/i
      );
      if (!linkMatch) {continue;}
      const rawUrl = linkMatch[1].trim();
      if (seen.has(rawUrl)) {continue;}

      const titleMatch =
        block.match(/class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) ||
        block.match(/<div[^>]+class=["'][^"']*heading[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
      const rawTitle = titleMatch ? titleMatch[1] : linkMatch[2];
      const title = decodeHtmlEntities(
        rawTitle.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      );

      const descMatch =
        block.match(/class=["'][^"']*snippet-description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) ||
        block.match(/class=["'][^"']*generic-snippet[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
      const description = decodeHtmlEntities(
        (descMatch ? descMatch[1] : "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      );

      if (title && rawUrl.startsWith("http")) {
        seen.add(rawUrl);
        items.push({
          title,
          url: rawUrl,
          description: description || title,
          engine: "brave-native",
          engineRank: items.length + 1,
        });
      }
    }

    // Fallback generic anchor + description extraction if Brave's DOM class varied
    if (items.length === 0) {
      const anchorRegex =
        /<a[^>]+href=["'](https?:\/\/(?!(?:search|cdn\.search|imgs\.search)\.brave\.com)[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      let m: RegExpExecArray | null;
      while ((m = anchorRegex.exec(html)) !== null && items.length < limit) {
        const linkUrl = m[1].trim();
        if (seen.has(linkUrl)) {continue;}
        const text = decodeHtmlEntities(
          m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        );
        if (text.length < 12 || /^(Ask|All|Images|News|Videos|Maps|Goggles)$/i.test(text)) {
          continue;
        }
        seen.add(linkUrl);
        items.push({
          title: text,
          url: linkUrl,
          description: text,
          engine: "brave-native",
          engineRank: items.length + 1,
        });
      }
    }

    return items;
  } catch {
    return [];
  }
}

/**
 * 2. DuckDuckGo Lite / HTML SERP via Impit Chrome TLS impersonation.
 */
async function fetchDuckDuckGoLiteOnly(
  query: string,
  limit: number,
  userLocation?: UserLocationContext
): Promise<RawCandidateDocument[]> {
  const seenUrls = new Set<string>();
  const items: RawCandidateDocument[] = [];

  const addResult = (title: string, url: string, description: string) => {
    const cleanUrl = unwrapRedirectUrl(url);
    if (
      !cleanUrl.startsWith("http") ||
      cleanUrl.includes("duckduckgo.com/y.js") ||
      seenUrls.has(cleanUrl)
    ) {
      return;
    }
    seenUrls.add(cleanUrl);
    items.push({
      title: decodeHtmlEntities(title.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()),
      url: cleanUrl,
      description: decodeHtmlEntities(
        description.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
      ),
      engine: "ddg-lite",
      engineRank: items.length + 1,
    });
  };

  try {
    const countryCode = (userLocation?.country || "").toUpperCase();
    const kl = countryCode ? COUNTRY_TO_DDG_KL[countryCode] : undefined;
    const klParam = kl ? `&kl=${encodeURIComponent(kl)}` : "";
    const liteRes = await fetchWithTlsImpersonation(
      `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}${klParam}`,
      2200
    );
    if (liteRes && liteRes.html) {
      const html = liteRes.html;
      const linkMatches = Array.from(
        html.matchAll(
          /<a\s+[^>]*href=["']([^"']+)["'][^>]*class=["']result-link["'][^>]*>([\s\S]*?)<\/a>|<a\s+[^>]*class=["']result-link["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
        )
      );
      const snippetMatches = Array.from(
        html.matchAll(/<td\s+[^>]*class=["']result-snippet["'][^>]*>([\s\S]*?)<\/td>/gi)
      );

      for (let i = 0; i < linkMatches.length && items.length < limit; i++) {
        const m = linkMatches[i];
        const rawUrl = m[1] || m[3] || "";
        const rawTitle = m[2] || m[4] || "";
        const rawSnippet = snippetMatches[i]?.[1] || "";
        addResult(rawTitle, rawUrl, rawSnippet);
      }
    }
  } catch {
    // ignore
  }

  return items;
}

/**
 * 3. Google News Search RSS (`news.google.com/rss/search`) with dynamic edition localization (`gl`, `hl`, `ceid`).
 */
export async function fetchGoogleNewsSearchRss(
  query: string,
  limit: number,
  userLocation?: UserLocationContext,
  lang = "en"
): Promise<RawCandidateDocument[]> {
  try {
    const gl = (userLocation?.country || "US").toUpperCase();
    const cleanLang = (lang || "en").toLowerCase().split("-")[0];
    const hl = `${cleanLang}-${gl}`;
    const ceid = `${gl}:${cleanLang}`;
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query
    )}&hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(gl)}&ceid=${encodeURIComponent(
      ceid
    )}`;
    const res = await fetchWithTlsImpersonation(rssUrl, 2000);
    if (res.status !== 200 || !res.html.includes("<item>")) {
      return [];
    }
    const items: RawCandidateDocument[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(res.html)) !== null && items.length < limit) {
      const block = match[1];
      const title = decodeHtmlEntities(
        (block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "")
          .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
          .trim()
      );
      const link = (block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "").trim();
      const source = decodeHtmlEntities(
        (block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || "").trim()
      );
      const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || "").trim();
      const rawDesc = decodeHtmlEntities(
        block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || ""
      )
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (title && link) {
        items.push({
          title,
          url: link,
          description: [source ? `[${source}]` : "", pubDate, rawDesc]
            .filter(Boolean)
            .join(" — "),
          publishedDate: pubDate || undefined,
          engine: "google-news-rss",
          engineRank: items.length + 1,
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * 4. Wikipedia OpenSearch API (`en.wikipedia.org/w/api.php`) for high-authority entity grounding.
 */
async function fetchWikipediaOpenSearch(
  query: string,
  limit: number
): Promise<RawCandidateDocument[]> {
  try {
    const cleanQuery = query.replace(/\([^)]*\)|-?site:\S+/g, "").trim();
    if (!cleanQuery) {return [];}
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      cleanQuery
    )}&srlimit=${limit}&format=json`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "WebCrawl/1.0 (https://webcrawl.app; search@webcrawl.app)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(1400),
    });
    if (!res.ok) {return [];}
    const json = (await res.json()) as {
      query?: {
        search?: Array<{ title?: string; snippet?: string; timestamp?: string }>;
      };
    };
    const hits = json.query?.search || [];
    return hits.slice(0, limit).map((hit, idx) => {
      const title = (hit.title || "").trim();
      const slug = encodeURIComponent(title.replace(/\s+/g, "_"));
      const snippet = decodeHtmlEntities(
        (hit.snippet || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      );
      return {
        title: `${title} - Wikipedia`,
        url: `https://en.wikipedia.org/wiki/${slug}`,
        description: snippet,
        publishedDate: hit.timestamp,
        engine: "wikipedia" as const,
        engineRank: idx + 1,
      };
    });
  } catch {
    return [];
  }
}

/**
 * 5. HackerNews Algolia API (`hn.algolia.com/api/v1/search`) for ultra-fast tech & developer search.
 */
async function fetchHackerNewsAlgolia(
  query: string,
  limit: number
): Promise<RawCandidateDocument[]> {
  try {
    const cleanQuery = query.replace(/\([^)]*\)|-?site:\S+/g, "").trim();
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
      cleanQuery
    )}&tags=story&hitsPerPage=${limit}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(1400),
    });
    if (!res.ok) {return [];}
    const json = (await res.json()) as {
      hits?: Array<{
        title?: string;
        url?: string;
        objectID?: string;
        points?: number;
        num_comments?: number;
        created_at?: string;
      }>;
    };
    const items: RawCandidateDocument[] = [];
    for (const hit of json.hits || []) {
      if (items.length >= limit) {break;}
      const targetUrl =
        hit.url ||
        (hit.objectID ? `https://news.ycombinator.com/item?id=${hit.objectID}` : "");
      if (!targetUrl || !hit.title) {continue;}
      items.push({
        title: hit.title,
        url: targetUrl,
        description: `${hit.title} (Hacker News: ${hit.points ?? 0} points, ${
          hit.num_comments ?? 0
        } comments)`,
        publishedDate: hit.created_at,
        engine: "hn-algolia",
        engineRank: items.length + 1,
      });
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * 6. ArXiv API (`export.arxiv.org/api/query`) for scientific and ML/IR paper search.
 */
async function fetchArxivApi(
  query: string,
  limit: number
): Promise<RawCandidateDocument[]> {
  try {
    const cleanQuery = query.replace(/\([^)]*\)|-?site:\S+/g, "").trim();
    const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
      cleanQuery
    )}&start=0&max_results=${limit}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(1800),
    });
    if (!res.ok) {return [];}
    const xml = await res.text();
    const entries = xml.match(/<entry>([\s\S]*?)<\/entry>/gi) || [];
    const items: RawCandidateDocument[] = [];

    for (const entry of entries) {
      if (items.length >= limit) {break;}
      const title = decodeHtmlEntities(
        (entry.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "")
          .replace(/\s+/g, " ")
          .trim()
      );
      const idUrl = (entry.match(/<id>([\s\S]*?)<\/id>/i)?.[1] || "").trim();
      const summary = decodeHtmlEntities(
        (entry.match(/<summary>([\s\S]*?)<\/summary>/i)?.[1] || "")
          .replace(/\s+/g, " ")
          .trim()
      );
      const published = (
        entry.match(/<published>([\s\S]*?)<\/published>/i)?.[1] || ""
      ).trim();

      if (title && idUrl) {
        items.push({
          title: `[arXiv] ${title}`,
          url: idUrl,
          description: summary.slice(0, 420),
          publishedDate: published || undefined,
          engine: "arxiv",
          engineRank: items.length + 1,
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchSerperApi(
  effectiveQuery: string,
  limit: number,
  req: SearchRequest
): Promise<RawCandidateDocument[]> {
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": process.env.SERPER_API_KEY || "",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: effectiveQuery,
        num: limit,
        ...(req.country ? { gl: req.country } : {}),
        ...(req.lang ? { hl: req.lang } : {}),
        ...(req.tbs ? { tbs: req.tbs } : {}),
      }),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) {return [];}
    const json = (await res.json()) as {
      organic?: Array<{ title?: string; link?: string; snippet?: string; date?: string }>;
    };
    return (json.organic || []).slice(0, limit).map((item, idx) => ({
      title: item.title || "",
      url: item.link || "",
      description: item.snippet || "",
      publishedDate: item.date,
      engine: "serper" as const,
      engineRank: idx + 1,
    }));
  } catch {
    return [];
  }
}

async function fetchBraveSearchApi(
  effectiveQuery: string,
  limit: number
): Promise<RawCandidateDocument[]> {
  try {
    const u = new URL("https://api.search.brave.com/res/v1/web/search");
    u.searchParams.set("q", effectiveQuery);
    u.searchParams.set("count", String(limit));
    const res = await fetch(u.toString(), {
      headers: {
        Accept: "application/json",
        "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY || "",
      },
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) {return [];}
    const json = (await res.json()) as {
      web?: {
        results?: Array<{
          title?: string;
          url?: string;
          description?: string;
          page_age?: string;
        }>;
      };
    };
    return (json.web?.results || []).slice(0, limit).map((item, idx) => ({
      title: item.title || "",
      url: item.url || "",
      description: item.description || "",
      publishedDate: item.page_age,
      engine: "brave-api" as const,
      engineRank: idx + 1,
    }));
  } catch {
    return [];
  }
}

function unwrapRedirectUrl(rawUrl: string): string {
  let cleaned = rawUrl.replace(/&amp;/g, "&").trim();
  if (cleaned.startsWith("//")) {
    cleaned = `https:${cleaned}`;
  }
  if (cleaned.includes("uddg=")) {
    try {
      const parsed = new URL(cleaned, "https://duckduckgo.com");
      const uddg = parsed.searchParams.get("uddg");
      if (uddg) {return decodeURIComponent(uddg);}
    } catch {
      // ignore
    }
  }
  return cleaned;
}
