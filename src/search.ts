import {
  decodeHtmlEntities,
  fastHtmlToMarkdown,
  fetchWithTlsImpersonation,
  getCachedPage,
  setCachedPage,
  sha256,
} from "./engine.js";
import {
  dedupePropertyListings,
  extractDomainHost,
  extractOfferFromSerpSnippet,
  extractOffersFromHtml,
  extractPropertyListingFromSerpResult,
  extractPropertyListingsFromHtml,
  extractPropertyListingsWithScaleDown,
  groupOffersIntoProducts,
  parseBingShoppingHtml,
  parsePriceString,
  type AggregatedProduct,
  type ProductOffer,
  type PropertyListing,
} from "./offers.js";
import {
  rankDocuments,
  type DecisionModelId,
  type DocumentScoreBreakdown,
  type RawCandidateDocument,
  type SearchEngineSource,
  type SearchFilterContext,
  type UserLocationContext,
  resolveCountryDisplayName,
} from "./ranker.js";
import { escalateToSandboxOrBrowser } from "./sandbox.js";

export type {
  AggregatedProduct,
  ProductOffer,
  PropertyListing,
} from "./offers.js";

export interface SearchAgentFilters {
  /** Restrict to these engines (overrides the category's default engine plan) */
  engines?: SearchEngineSource[];
  excludeEngines?: SearchEngineSource[];
  /** Prefer domains on the user's country-code TLD and demote other country TLDs */
  preferLocalDomains?: boolean;
  /** How to localize the upstream query: add city, country, region, or nothing. Default "auto" = per category policy */
  localizeBy?: "auto" | "city" | "country" | "region" | "none";
  mustIncludeTerms?: string[];
  excludeTerms?: string[];
  boostTerms?: string[];
  includeDomains?: string[];
  excludeDomains?: string[];
  /** Target specific retailer domains or URLs (e.g. ["jbhifi.com.au", "amazon.com.au"]) */
  sites?: string[];
  /** Enable structured product/offer extraction & grouping (default: true when category === "shopping") */
  productMode?: boolean;
  /** Allow headless browser / sandbox escalation on bot-gated candidate product pages (default: false) */
  allowBrowserEscalation?: boolean;
  /** Free-text ranking instruction passed to the decision model */
  customInstruction?: string;
  /** When true, mustIncludeTerms / excludeTerms hard-drop candidates instead of only lowering scores */
  strict?: boolean;
}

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
  /** Any category string; see GET /v1/search/categories for the built-in catalog */
  category?: string;
  /** Any subcategory string(s) within the category */
  subcategory?: string | string[];
  /** Legacy multi-category list; first entry is used when `category` is unset */
  categories?: string[];
  filters?: SearchAgentFilters;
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
  offer?: ProductOffer;
  listings?: PropertyListing[];
}

export interface SearchResponse {
  success: boolean;
  data: SearchResultItem[];
  /** Structured product clusters with normalized multi-vendor offers and lowest-price `bestOffer` (populated by default when category === "shopping" or filters.productMode === true) */
  products?: AggregatedProduct[];
  /** Flat list of all extracted product offers across engines and candidate pages */
  offers?: ProductOffer[];
  /** Structured real-estate property listings with address, price, beds/baths/parking, propertyType, portal, and agency (populated when category === "real-estate") */
  listings?: PropertyListing[];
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

export interface CategoryDefinition {
  description: string;
  engines: SearchEngineSource[];
  /** Where to localize the upstream query by default */
  localizeBy: "city" | "country" | "none";
  preferLocalDomains: boolean;
  subcategories: Record<string, { description: string }>;
}

/** Declarative category catalog. Categories/subcategories passed by agents are free-form; this is only the default engine plan. */
export const SEARCH_CATEGORY_CATALOG: Record<string, CategoryDefinition> = {
  general: {
    description: "Broad web search across general-purpose engines.",
    engines: ["brave-native", "ddg-lite", "google-news-rss", "wikipedia"],
    localizeBy: "none",
    preferLocalDomains: false,
    subcategories: {
      reference: { description: "Encyclopedic / reference answers" },
      howto: { description: "Guides and tutorials" },
    },
  },
  news: {
    description:
      "Recent news and current events, localized to the user's city.",
    engines: ["brave-native", "ddg-lite", "google-news-rss"],
    localizeBy: "city",
    preferLocalDomains: true,
    subcategories: {
      local: { description: "Local news" },
      world: { description: "International news" },
      business: { description: "Business and finance news" },
      sports: { description: "Sports news" },
    },
  },
  shopping: {
    description:
      "Product-oriented shopping search with live multi-retailer prices, normalized offers, and bestOffer comparison, localized to the user's country.",
    engines: ["bing-shopping", "google-shopping", "brave-native", "ddg-lite"],
    localizeBy: "country",
    preferLocalDomains: true,
    subcategories: {
      deals: { description: "Discounts and promotions" },
      "price-comparison": { description: "Compare prices across retailers" },
      reviews: { description: "Product reviews" },
    },
  },
  "real-estate": {
    description:
      "Real-estate property search with structured listings (address, price, bedrooms, bathrooms, parking, property type, agency, and portal URL), localized to the user's city/country.",
    engines: ["brave-native", "ddg-lite"],
    localizeBy: "city",
    preferLocalDomains: true,
    subcategories: {
      buy: { description: "Properties for sale" },
      rent: { description: "Properties for rent / lease" },
      sold: { description: "Recently sold properties and sale prices" },
      commercial: { description: "Commercial real estate" },
      land: { description: "Vacant land and house-and-land packages" },
    },
  },
  academic: {
    description: "Research papers and scholarly content.",
    engines: ["brave-native", "ddg-lite", "wikipedia", "arxiv"],
    localizeBy: "none",
    preferLocalDomains: false,
    subcategories: { papers: { description: "Preprints and papers" } },
  },
  tech: {
    description: "Software, developer and technology content.",
    engines: ["brave-native", "ddg-lite", "wikipedia", "hn-algolia"],
    localizeBy: "none",
    preferLocalDomains: false,
    subcategories: {
      code: { description: "Code and documentation" },
      discussion: { description: "Developer discussions" },
    },
  },
};

export function resolveCategory(req: SearchRequest): string {
  const raw = (req.category || req.categories?.[0] || "")
    .trim()
    .toLowerCase();
  if (
    raw === "realestate" ||
    raw === "real_estate" ||
    raw === "property" ||
    raw === "properties" ||
    raw === "housing" ||
    raw === "homes" ||
    raw === "rentals"
  ) {
    return "real-estate";
  }
  if (raw && raw !== "general") {
    return raw;
  }
  // Auto-detect real-estate intent when category is omitted or "general"
  const q = (req.query || "").toLowerCase();
  if (
    /\b(houses?|homes?|apartments?|flats?|townhouses?|units?|villas?|condos?|duplex(?:es)?|land|property|properties|real\s+estate)\b/.test(
      q
    ) &&
    /\b(for\s+sale|for\s+rent|to\s+rent|for\s+lease|sold|recently\s+sold|buy|rent|rental|auction|bedroom|bed)\b/.test(
      q
    )
  ) {
    return "real-estate";
  }
  return raw || "general";
}

function planEngines(
  category: string,
  filters?: SearchAgentFilters
): SearchEngineSource[] {
  const base = (
    SEARCH_CATEGORY_CATALOG[category] ?? SEARCH_CATEGORY_CATALOG.general
  ).engines;
  let plan = filters?.engines?.length ? [...filters.engines] : [...base];
  if (filters?.excludeEngines?.length) {
    const excluded = filters.excludeEngines;
    plan = plan.filter((e) => !excluded.includes(e));
  }
  return plan;
}

/** DuckDuckGo region param derived from country + language, no lookup table. */
function ddgRegion(country?: string, lang?: string): string | undefined {
  if (!country || country.length !== 2) {
    return undefined;
  }
  return `${country.toLowerCase()}-${(lang || "en").toLowerCase().slice(0, 2)}`;
}

export function getSearchCategoriesCatalog() {
  return {
    categories: Object.entries(SEARCH_CATEGORY_CATALOG).map(([id, def]) => ({
      id,
      ...def,
      subcategories: Object.entries(def.subcategories).map(([sid, s]) => ({
        id: sid,
        ...s,
      })),
    })),
    notes:
      "`category` and `subcategory` accept any string; unknown categories fall back to the general engine plan.",
    filters: {
      engines: "SearchEngineSource[] — override engine plan",
      excludeEngines: "SearchEngineSource[]",
      preferLocalDomains: "boolean",
      localizeBy: "auto | city | country | region | none",
      mustIncludeTerms: "string[]",
      excludeTerms: "string[]",
      boostTerms: "string[]",
      includeDomains:
        "string[] — post-fetch host allowlist (supports subdomains)",
      excludeDomains:
        "string[] — post-fetch host blocklist (supports subdomains)",
      sites:
        "string[] — target specific retailer domains or URLs (e.g. ['jbhifi.com.au', 'amazon.com.au'])",
      productMode:
        "boolean — return structured products[] and offers[] with prices (default true for category='shopping')",
      allowBrowserEscalation:
        "boolean — allow headless browser escalation on blocked candidate pages (default false)",
      customInstruction: "string — ranking hint for decision model",
      strict:
        "boolean — hard-drop results that miss mustIncludeTerms or match excludeTerms (default false = score penalty only)",
    },
  };
}

function normalizeHostList(domainsOrUrls?: string[]): string[] {
  if (!domainsOrUrls?.length) {
    return [];
  }
  const out: string[] = [];
  for (const raw of domainsOrUrls) {
    const trimmed = (raw || "").trim().toLowerCase();
    if (!trimmed) {
      continue;
    }
    if (trimmed.includes("://")) {
      const h = extractDomainHost(trimmed);
      if (h) {
        out.push(h);
      }
    } else {
      const h = trimmed
        .replace(/^www\./i, "")
        .split("/")[0]
        .trim();
      if (h) {
        out.push(h);
      }
    }
  }
  return Array.from(new Set(out));
}

function hostMatchesAny(urlOrHost: string, allowedHosts: string[]): boolean {
  if (!allowedHosts.length) {
    return true;
  }
  const host = urlOrHost.includes("://")
    ? extractDomainHost(urlOrHost)
    : urlOrHost.replace(/^www\./i, "").toLowerCase();
  if (!host) {
    return false;
  }
  return allowedHosts.some(
    (target) => host === target || host.endsWith(`.${target}`)
  );
}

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

  if (req.country) {
    loc.country = req.country.trim().toUpperCase();
  }
  if (req.region) {
    loc.region = req.region.trim();
  }
  if (req.city) {
    loc.city = req.city.trim();
  }
  if (req.timezone) {
    loc.timezone = req.timezone.trim();
  }

  // Infer city from IANA timezone (e.g. "Australia/Sydney" -> Sydney) when nothing else is known
  if (loc.timezone && !loc.city && !loc.country && loc.timezone.includes("/")) {
    loc.city = loc.timezone.split("/").pop()?.replace(/_/g, " ");
  }

  return loc;
}

const searchCache = new Map<
  string,
  {
    data: SearchResultItem[];
    products?: AggregatedProduct[];
    offers?: ProductOffer[];
    listings?: PropertyListing[];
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

  const effectiveQuery = req.query.trim();
  const targetSites = normalizeHostList([
    ...(req.filters?.sites ?? []),
    ...(req.includeDomains ?? []),
    ...(req.filters?.includeDomains ?? []),
  ]);
  const excludedHosts = normalizeHostList([
    ...(req.excludeDomains ?? []),
    ...(req.filters?.excludeDomains ?? []),
  ]);

  const userLocation = resolveUserLocation(req);
  const hasGeo = Boolean(
    userLocation.country || userLocation.city || userLocation.region
  );

  const category = resolveCategory(req);
  const filters = req.filters;
  const productMode =
    filters?.productMode !== undefined
      ? Boolean(filters.productMode)
      : category === "shopping";
  const allowBrowserEscalation = Boolean(filters?.allowBrowserEscalation);
  const catDef =
    SEARCH_CATEGORY_CATALOG[category] ?? SEARCH_CATEGORY_CATALOG.general;
  const countryName =
    resolveCountryDisplayName(userLocation.country) || userLocation.country;
  const localizeBy =
    filters?.localizeBy && filters.localizeBy !== "auto"
      ? filters.localizeBy
      : catDef.localizeBy;
  const qLower = effectiveQuery.toLowerCase();
  const queryAlreadyHasPlace =
    Boolean(
      userLocation.city && qLower.includes(userLocation.city.toLowerCase())
    ) || Boolean(countryName && qLower.includes(countryName.toLowerCase()));
  const geoSuffix =
    localizeBy === "city"
      ? userLocation.city || countryName || ""
      : localizeBy === "country"
        ? countryName || userLocation.city || ""
        : localizeBy === "region"
          ? userLocation.region || countryName || ""
          : "";
  const localizedSearchQuery =
    geoSuffix && !queryAlreadyHasPlace && hasGeo
      ? `${effectiveQuery} ${geoSuffix}`.trim()
      : effectiveQuery;
  const filterContext: SearchFilterContext = {
    category,
    subcategory: req.subcategory,
    preferLocalDomains:
      filters?.preferLocalDomains ?? catDef.preferLocalDomains,
    boostTerms: filters?.boostTerms,
    mustIncludeTerms: filters?.mustIncludeTerms,
    excludeTerms: filters?.excludeTerms,
    customInstruction: filters?.customInstruction,
  };

  const useDecisionModel = req.rankOptions?.useDecisionModel !== false;
  const decisionModel: DecisionModelId =
    req.rankOptions?.decisionModel ?? "auto";

  const cacheKey = JSON.stringify({
    q: localizedSearchQuery,
    country: userLocation.country,
    city: userLocation.city,
    limit,
    tbs: req.tbs,
    category,
    subcategory: req.subcategory,
    filters: req.filters,
    targetSites,
    excludedHosts,
    productMode,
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
        ...(cached.products ? { products: cached.products } : {}),
        ...(cached.offers ? { offers: cached.offers } : {}),
        ...(cached.listings ? { listings: cached.listings } : {}),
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
  const collectedOffers: ProductOffer[] = [];
  const offerByUrl = new Map<string, ProductOffer>();
  const recordOffer = (offer: ProductOffer) => {
    if (
      targetSites.length > 0 &&
      !hostMatchesAny(offer.domain || offer.url, targetSites)
    ) {
      return;
    }
    if (
      excludedHosts.length > 0 &&
      hostMatchesAny(offer.domain || offer.url, excludedHosts)
    ) {
      return;
    }
    collectedOffers.push(offer);
    if (offer.url && !offerByUrl.has(offer.url)) {
      offerByUrl.set(offer.url, offer);
    }
  };

  const rawCandidatesUnfiltered = await fetchHedgedNativeFederation(
    effectiveQuery,
    localizedSearchQuery,
    perEngineLimit,
    req,
    userLocation,
    quorumTimeoutMs,
    targetSites,
    recordOffer
  );

  // Post-fetch host filtering for `sites`, `includeDomains`, and `excludeDomains` (never uses `-site:` which breaks Brave)
  const rawCandidates = rawCandidatesUnfiltered.filter((cand) => {
    if (!cand.url) {
      return false;
    }
    if (targetSites.length > 0 && !hostMatchesAny(cand.url, targetSites)) {
      return false;
    }
    if (excludedHosts.length > 0 && hostMatchesAny(cand.url, excludedHosts)) {
      return false;
    }
    return true;
  });

  // Stage 2: Pre-rank with W-RRF + Lexical BM25F+ so if content scraping is requested,
  // we only scrape the highest-value top candidate URLs.
  const wantsMarkdown = req.scrapeOptions?.formats?.includes("markdown");
  const wantsLinks = req.scrapeOptions?.formats?.includes("links");

  // Enrich any candidates that are ALREADY in our warm 24-hour pageCache for 0ms cost!
  const retainImages = req.scrapeOptions?.retainImages ?? "all";
  for (const cand of rawCandidates) {
    if (!cand.url) {
      continue;
    }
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
      filterContext,
    });
    const urlsToScrape = new Set(
      preRanked.results.slice(0, limit).map((r) => r.url)
    );
    const scrapeTimeoutMs = req.scrapeOptions?.scrapeTimeoutMs ?? 2500;

    await Promise.all(
      rawCandidates.map(async (item) => {
        if (!item.url || !urlsToScrape.has(item.url) || item.markdown) {
          return;
        }
        try {
          const res = await fetchWithTlsImpersonation(
            item.url,
            scrapeTimeoutMs
          );
          if (res.status < 200 || res.status >= 400 || !res.html) {
            return;
          }
          const parsed = fastHtmlToMarkdown(res.html, item.url, {
            retainImages,
          });
          setCachedPage(item.url, retainImages, {
            title: parsed.title || item.title,
            markdown: parsed.markdown,
            links: parsed.links,
            statusCode: res.status,
            contentHash: sha256(parsed.markdown),
          });
          if (wantsMarkdown) {
            item.markdown = parsed.markdown;
          }
          if (wantsLinks) {
            item.links = parsed.links;
          }
        } catch {
          // Keep SERP snippet if individual page times out
        }
      })
    );
  }

  // Stage 4 & 5: Full 5-Stage Document & Passage Ranking + Vercel AI Gateway Decision Model (`baseten/mammoth-1` / `convaiinnovations/laya`)
  let rankCandidates = rawCandidates;
  if (
    filters?.strict &&
    (filters.mustIncludeTerms?.length || filters.excludeTerms?.length)
  ) {
    const must = (filters.mustIncludeTerms ?? [])
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const exclude = (filters.excludeTerms ?? [])
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    rankCandidates = rawCandidates.filter((c) => {
      const hay =
        `${c.title || ""} ${c.description || ""} ${c.url || ""} ${c.markdown || ""}`.toLowerCase();
      return (
        must.every((t) => hay.includes(t)) &&
        !exclude.some((t) => hay.includes(t))
      );
    });
  }

  const ranked = await rankDocuments(localizedSearchQuery, rankCandidates, {
    topK: limit,
    useDecisionModel,
    decisionModel,
    decisionTimeoutMs: req.rankOptions?.decisionTimeoutMs ?? 1200,
    decisionTopN: Math.min(limit + 3, 12),
    maxPerDomain: req.rankOptions?.maxPerDomain,
    userLocation,
    filterContext,
  });

  // Stage 6 (Shopping Product Mode): Extract JSON-LD/OpenGraph/SERP offers from top ranked pages when needed,
  // with optional browser escalation on blocked candidate pages (`allowBrowserEscalation: true`).
  if (productMode) {
    for (const doc of ranked.results) {
      if (!offerByUrl.has(doc.url)) {
        const snippetOffer = extractOfferFromSerpSnippet(
          doc.title,
          doc.description,
          doc.url,
          userLocation.country
        );
        if (snippetOffer) {
          recordOffer(snippetOffer);
        }
      }
    }

    // Only probe top candidate pages for JSON-LD / OpenGraph if we still need more offers (< limit)
    const candidatesMissingOffer =
      collectedOffers.length >= limit
        ? []
        : ranked.results.filter((doc) => !offerByUrl.has(doc.url)).slice(0, 3);

    if (candidatesMissingOffer.length > 0) {
      await Promise.all(
        candidatesMissingOffer.map(async (doc) => {
          try {
            const res = await fetchWithTlsImpersonation(doc.url, 1800);
            let html = res.html || "";
            if (
              (!html || res.status === 403 || res.status === 503) &&
              allowBrowserEscalation
            ) {
              const esc = await escalateToSandboxOrBrowser(doc.url, {
                timeoutMs: 4500,
              });
              if (esc?.html) {
                html = esc.html;
              }
            }
            if (html) {
              const pageOffers = extractOffersFromHtml(
                html,
                doc.url,
                doc.title,
                userLocation.country
              );
              for (const o of pageOffers) {
                recordOffer(o);
              }
            }
          } catch {
            // Best-effort extraction
          }
        })
      );
    }
  }

  const products = productMode
    ? groupOffersIntoProducts(collectedOffers, effectiveQuery, limit)
    : undefined;

  const isRealEstate = category === "real-estate";
  const collectedListings: PropertyListing[] = [];
  const listingsByUrl = new Map<string, PropertyListing[]>();

  if (isRealEstate) {
    const seenPortalUrls = new Set<string>();
    const seenDomains = new Set<string>();
    const portalCandidates: Array<{
      url: string;
      title: string;
      description: string;
    }> = [];
    for (const doc of ranked.results.slice(0, Math.min(limit, 8))) {
      seenPortalUrls.add(doc.url);
      const dom = extractDomainHost(doc.url);
      if (dom) {
        seenDomains.add(dom);
      }
      portalCandidates.push(doc);
    }
    // Include additional organic SERP candidates from distinct domains so if 1-2 top domains
    // return 403/CAPTCHA on cloud datacenter IPs, other organic results still yield listings.
    for (const cand of rankCandidates) {
      if (portalCandidates.length >= 10) {
        break;
      }
      const dom = extractDomainHost(cand.url);
      if (!seenPortalUrls.has(cand.url) && dom && !seenDomains.has(dom)) {
        seenPortalUrls.add(cand.url);
        seenDomains.add(dom);
        portalCandidates.push(cand);
      }
    }
    const scrapedMarkdowns: Array<{ url: string; markdown: string }> = [];
    await Promise.all(
      portalCandidates.map(async (doc) => {
        const pageListings: PropertyListing[] = [];
        try {
          const fetched = await fetchWithTlsImpersonation(doc.url, 2600);
          if (
            fetched.status >= 200 &&
            fetched.status < 400 &&
            fetched.html.length > 500
          ) {
            const extracted = extractPropertyListingsFromHtml(
              fetched.html,
              doc.url,
              userLocation.country
            );
            pageListings.push(...extracted);
            if (extracted.length === 0) {
              const md = fastHtmlToMarkdown(fetched.html, doc.url, {
                retainImages: "none",
              }).markdown;
              if (md && md.length > 120) {
                scrapedMarkdowns.push({ url: doc.url, markdown: md });
              }
            }
          }
        } catch {
          // Best-effort extraction
        }

        if (pageListings.length === 0) {
          const fallback = extractPropertyListingFromSerpResult(
            doc.title,
            doc.description,
            doc.url,
            userLocation.country
          );
          if (fallback) {
            pageListings.push(fallback);
          }
        }

        if (pageListings.length > 0) {
          listingsByUrl.set(doc.url, pageListings.slice(0, 10));
          collectedListings.push(...pageListings);
        }
      })
    );

    // Tier-2 fallback: if deterministic JSON-state / JSON-LD extraction yielded fewer than 3 listings,
    // run `scaledown/scaledown-extract-1` ($0.05/1M input, $0 output) over scraped page markdown + SERP snippets.
    if (collectedListings.length < 3) {
      const combinedContext = [
        ...scrapedMarkdowns
          .slice(0, 3)
          .map((m) => `Source URL: ${m.url}\n${m.markdown.slice(0, 3500)}`),
        ...rankCandidates
          .slice(0, 10)
          .map((c) => `Result: ${c.title} | ${c.url}\n${c.description}`),
      ].join("\n\n");
      const primaryUrl =
        scrapedMarkdowns[0]?.url ||
        ranked.results[0]?.url ||
        "https://webcrawl.app";
      const scaledownListings = await extractPropertyListingsWithScaleDown(
        combinedContext,
        primaryUrl,
        userLocation.country,
        3000
      );
      if (scaledownListings.length > 0) {
        collectedListings.push(...scaledownListings);
      }
    }
  }

  const dedupedListings = isRealEstate
    ? dedupePropertyListings(collectedListings, Math.max(limit * 5, 25))
    : undefined;

  const finalItems: SearchResultItem[] = ranked.results.map((doc) => {
    const matchedOffer = offerByUrl.get(doc.url);
    const matchedListings = listingsByUrl.get(doc.url);
    return {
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
      ...(matchedOffer ? { offer: matchedOffer } : {}),
      ...(matchedListings?.length ? { listings: matchedListings } : {}),
    };
  });

  const provider: SearchResponse["provider"] =
    ranked.rankingMetrics.enginesContributing.length > 1
      ? "native-federated"
      : ranked.rankingMetrics.enginesContributing.includes("serper")
        ? "serper"
        : ranked.rankingMetrics.enginesContributing.includes("brave-api") ||
            ranked.rankingMetrics.enginesContributing.includes("brave-native")
          ? "brave"
          : "ddg-edge";

  if (
    finalItems.length > 0 ||
    (products && products.length > 0) ||
    (dedupedListings && dedupedListings.length > 0)
  ) {
    searchCache.set(cacheKey, {
      data: finalItems,
      ...(products ? { products } : {}),
      ...(productMode ? { offers: collectedOffers } : {}),
      ...(dedupedListings ? { listings: dedupedListings } : {}),
      provider,
      rankingMetrics: ranked.rankingMetrics,
      expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
    });
  }

  return {
    success: true,
    data: finalItems,
    ...(products ? { products } : {}),
    ...(productMode ? { offers: collectedOffers } : {}),
    ...(dedupedListings ? { listings: dedupedListings } : {}),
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
  rawQuery: string,
  localizedQuery: string,
  perEngineLimit: number,
  req: SearchRequest,
  userLocation: UserLocationContext,
  quorumTimeoutMs: number,
  targetSites: string[],
  onOffer: (offer: ProductOffer) => void
): Promise<RawCandidateDocument[]> {
  const collected: RawCandidateDocument[] = [];
  let completedPrimaryEngines = 0;
  let totalCompletedEngines = 0;

  const category = resolveCategory(req);
  const plan = planEngines(category, req.filters);
  let completedShoppingEngine = !plan.includes("bing-shopping");
  const siteHintQuery =
    targetSites.length > 0 && targetSites.length <= 3
      ? `${localizedQuery} ${targetSites.join(" ")}`
      : localizedQuery;

  const factories: Partial<
    Record<
      SearchEngineSource,
      { primary: boolean; run: () => Promise<RawCandidateDocument[]> }
    >
  > = {
    "bing-shopping": {
      primary: true,
      run: () =>
        fetchBingShoppingNative(
          rawQuery,
          perEngineLimit,
          userLocation,
          targetSites,
          onOffer
        ),
    },
    "google-shopping": {
      primary: true,
      run: () =>
        fetchGoogleShoppingProvider(
          rawQuery,
          localizedQuery,
          perEngineLimit,
          userLocation,
          targetSites,
          onOffer
        ),
    },
    "brave-native": {
      primary: true,
      run: () =>
        fetchBraveNativeSerp(siteHintQuery, perEngineLimit, userLocation),
    },
    "ddg-lite": {
      primary: true,
      run: () =>
        fetchDuckDuckGoLiteOnly(siteHintQuery, perEngineLimit, userLocation),
    },
    "google-news-rss": {
      primary: false,
      run: () =>
        fetchGoogleNewsSearchRss(
          localizedQuery,
          Math.min(perEngineLimit, category === "shopping" ? 4 : 8),
          userLocation,
          req.lang
        ),
    },
    wikipedia: {
      primary: false,
      run: () => fetchWikipediaOpenSearch(localizedQuery, 4),
    },
    "hn-algolia": {
      primary: false,
      run: () => fetchHackerNewsAlgolia(localizedQuery, 5),
    },
    arxiv: { primary: false, run: () => fetchArxivApi(localizedQuery, 5) },
  };
  const tasks: Array<{
    name: SearchEngineSource;
    primary: boolean;
    promise: Promise<RawCandidateDocument[]>;
  }> = [];
  for (const name of plan) {
    const f = factories[name];
    if (f) {
      tasks.push({ name, primary: f.primary, promise: f.run() });
    }
  }

  if (process.env.SERPER_API_KEY) {
    tasks.push({
      name: "serper",
      primary: true,
      promise: fetchSerperApi(localizedQuery, perEngineLimit, req),
    });
  }

  if (process.env.BRAVE_SEARCH_API_KEY) {
    tasks.push({
      name: "brave-api",
      primary: true,
      promise: fetchBraveSearchApi(localizedQuery, perEngineLimit),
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
      if (settled) {
        return;
      }
      if (totalCompletedEngines >= tasks.length) {
        settled = true;
        clearTimeout(hardTimer);
        if (graceTimer) {
          clearTimeout(graceTimer);
        }
        resolve();
        return;
      }
      // Early-exit quorum: at least 1 primary web engine + 2 total engines + enough candidates (and shopping engine finished when in shopping plan)
      if (
        completedShoppingEngine &&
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
            if (task.primary) {
              completedPrimaryEngines++;
            }
          }
        })
        .catch(() => {
          // ignore engine error
        })
        .finally(() => {
          if (task.name === "bing-shopping") {
            completedShoppingEngine = true;
          }
          totalCompletedEngines++;
          checkQuorum();
        });
    }
  });

  return collected;
}

/**
 * 0A. Bing Shopping Native Provider (`bing-shopping`) via Impit Chrome TLS impersonation.
 * Parses embedded `CustomData` JSON + `<li class="br-item">` seller/rating cards with zero API keys and zero headless browsers (~400ms).
 * When `targetSites` is set (e.g. `["jbhifi.com.au", "amazon.com.au"]`), queries per-site in parallel so even bot-gated retailers return live prices and direct product URLs.
 */
export async function fetchBingShoppingNative(
  rawQuery: string,
  limit: number,
  userLocation?: UserLocationContext,
  targetSites?: string[],
  onOffer?: (offer: ProductOffer) => void
): Promise<RawCandidateDocument[]> {
  try {
    const cc = (userLocation?.country || "us").toLowerCase();
    const queries =
      targetSites && targetSites.length > 0
        ? targetSites.slice(0, 4).map((site) => `${rawQuery} ${site}`)
        : [rawQuery];

    const items: RawCandidateDocument[] = [];
    const seenUrls = new Set<string>();

    await Promise.all(
      queries.map(async (q) => {
        try {
          const url = `https://www.bing.com/shop?q=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}`;
          const res = await fetchWithTlsImpersonation(url, 2400);
          if (res.status !== 200 || !res.html) {
            return;
          }

          const offers = parseBingShoppingHtml(res.html, userLocation?.country);
          for (const offer of offers) {
            onOffer?.(offer);
            if (seenUrls.has(offer.url)) {
              continue;
            }
            seenUrls.add(offer.url);
            const descParts = [
              `${offer.rawPrice} (${offer.currency}) at ${offer.vendor}`,
              offer.rating ? `Rating: ${offer.rating}/5` : "",
              offer.freeShipping ? "Free shipping" : "",
              offer.title,
            ].filter(Boolean);
            items.push({
              title: `${offer.title} — ${offer.rawPrice} (${offer.vendor})`,
              url: offer.url,
              description: descParts.join(" · "),
              engine: "bing-shopping",
              engineRank: items.length + 1,
            });
          }
        } catch {
          // Ignore individual site query timeout
        }
      })
    );

    return items.slice(0, Math.max(limit * 2, 16));
  } catch {
    return [];
  }
}

/**
 * 0B. Google Shopping Provider (`google-shopping`).
 * Tier 1: Serper `/shopping` endpoint when `SERPER_API_KEY` is configured.
 * Tier 2 (Zero-key fallback): Shopping-intent Brave query ("<query> buy price") with snippet price extraction.
 */
export async function fetchGoogleShoppingProvider(
  rawQuery: string,
  localizedQuery: string,
  limit: number,
  userLocation?: UserLocationContext,
  targetSites?: string[],
  onOffer?: (offer: ProductOffer) => void
): Promise<RawCandidateDocument[]> {
  const serperKey = process.env.SERPER_API_KEY;
  if (serperKey) {
    try {
      const gl = (userLocation?.country || "us").toLowerCase();
      const q =
        targetSites && targetSites.length > 0
          ? `${rawQuery} ${targetSites.slice(0, 3).join(" OR ")}`
          : rawQuery;
      const res = await fetch("https://google.serper.dev/shopping", {
        method: "POST",
        headers: {
          "X-API-KEY": serperKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ q, gl, num: Math.min(limit * 2, 20) }),
        signal: AbortSignal.timeout(2200),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          shopping?: Array<{
            title?: string;
            source?: string;
            link?: string;
            price?: string;
            delivery?: string;
            imageUrl?: string;
            rating?: number;
            ratingCount?: number;
          }>;
        };
        const items: RawCandidateDocument[] = [];
        for (const entry of json.shopping ?? []) {
          if (!entry.link || !entry.title) {
            continue;
          }
          const parsedPrice = parsePriceString(
            entry.price,
            userLocation?.country
          );
          const domain = extractDomainHost(entry.link);
          if (parsedPrice && domain) {
            onOffer?.({
              title: entry.title,
              vendor: entry.source || domain,
              domain,
              url: entry.link,
              price: parsedPrice.price,
              rawPrice: parsedPrice.rawPrice,
              currency: parsedPrice.currency,
              availability: "in_stock",
              ...(entry.rating ? { rating: entry.rating } : {}),
              ...(entry.ratingCount ? { reviewCount: entry.ratingCount } : {}),
              ...(entry.delivery
                ? {
                    freeShipping: /free/i.test(entry.delivery),
                    shippingNote: entry.delivery,
                  }
                : {}),
              ...(entry.imageUrl ? { imageUrl: entry.imageUrl } : {}),
              source: "google-shopping",
            });
          }
          items.push({
            title: entry.price
              ? `${entry.title} — ${entry.price}`
              : entry.title,
            url: entry.link,
            description: [
              entry.price,
              entry.source,
              entry.delivery,
              entry.title,
            ]
              .filter(Boolean)
              .join(" · "),
            engine: "google-shopping",
            engineRank: items.length + 1,
          });
        }
        if (items.length > 0) {
          return items.slice(0, limit);
        }
      }
    } catch {
      // Fall through to zero-key shopping query
    }
  }

  // Zero-key shopping intent query to capture price-aggregator and retailer pages
  try {
    const shoppingQuery =
      targetSites && targetSites.length > 0
        ? `${rawQuery} ${targetSites.slice(0, 3).join(" ")} price`
        : `${localizedQuery} price buy`;
    const candidates = await fetchBraveNativeSerp(
      shoppingQuery,
      limit,
      userLocation
    );
    for (const c of candidates) {
      c.engine = "google-shopping";
      const snippetOffer = extractOfferFromSerpSnippet(
        c.title,
        c.description,
        c.url,
        userLocation?.country
      );
      if (snippetOffer) {
        onOffer?.(snippetOffer);
      }
    }
    return candidates;
  } catch {
    return [];
  }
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
    if (res.status !== 200 || !res.html) {
      return [];
    }

    const html = res.html;
    const items: RawCandidateDocument[] = [];
    const seen = new Set<string>();

    // Brave organic web results use `data-type="web"` blocks or `<a href="https://..." class="... l1 ...">`
    const snippetBlocks = html.split(/data-type=["']web["']/i).slice(1);

    for (const block of snippetBlocks) {
      if (items.length >= limit) {
        break;
      }
      const linkMatch = block.match(
        /<a[^>]+href=["'](https?:\/\/(?!(?:search|cdn\.search|imgs\.search)\.brave\.com)[^"']+)["'][^>]*>([\s\S]*?)<\/a>/i
      );
      if (!linkMatch) {
        continue;
      }
      const rawUrl = linkMatch[1].trim();
      if (seen.has(rawUrl)) {
        continue;
      }

      const titleMatch =
        block.match(
          /class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
        ) ||
        block.match(
          /<div[^>]+class=["'][^"']*heading[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
        );
      const rawTitle = titleMatch ? titleMatch[1] : linkMatch[2];
      const title = decodeHtmlEntities(
        rawTitle
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      );

      const descMatch =
        block.match(
          /class=["'][^"']*snippet-description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
        ) ||
        block.match(
          /class=["'][^"']*generic-snippet[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
        );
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
        if (seen.has(linkUrl)) {
          continue;
        }
        const text = decodeHtmlEntities(
          m[2]
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
        );
        if (
          text.length < 12 ||
          /^(Ask|All|Images|News|Videos|Maps|Goggles)$/i.test(text)
        ) {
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
      title: decodeHtmlEntities(
        title
          .replace(/<[^>]+>/g, "")
          .replace(/\s+/g, " ")
          .trim()
      ),
      url: cleanUrl,
      description: decodeHtmlEntities(
        description
          .replace(/<[^>]+>/g, "")
          .replace(/\s+/g, " ")
          .trim()
      ),
      engine: "ddg-lite",
      engineRank: items.length + 1,
    });
  };

  try {
    const countryCode = (userLocation?.country || "").toUpperCase();
    const kl = ddgRegion(countryCode, undefined);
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
        html.matchAll(
          /<td\s+[^>]*class=["']result-snippet["'][^>]*>([\s\S]*?)<\/td>/gi
        )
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
    while (
      (match = itemRegex.exec(res.html)) !== null &&
      items.length < limit
    ) {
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
      const pubDate = (
        block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || ""
      ).trim();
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
    if (!cleanQuery) {
      return [];
    }
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      cleanQuery
    )}&srlimit=${limit}&format=json`;
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "WebCrawl/1.0 (https://webcrawl.app; search@webcrawl.app)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(1400),
    });
    if (!res.ok) {
      return [];
    }
    const json = (await res.json()) as {
      query?: {
        search?: Array<{
          title?: string;
          snippet?: string;
          timestamp?: string;
        }>;
      };
    };
    const hits = json.query?.search || [];
    return hits.slice(0, limit).map((hit, idx) => {
      const title = (hit.title || "").trim();
      const slug = encodeURIComponent(title.replace(/\s+/g, "_"));
      const snippet = decodeHtmlEntities(
        (hit.snippet || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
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
    if (!res.ok) {
      return [];
    }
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
      if (items.length >= limit) {
        break;
      }
      const targetUrl =
        hit.url ||
        (hit.objectID
          ? `https://news.ycombinator.com/item?id=${hit.objectID}`
          : "");
      if (!targetUrl || !hit.title) {
        continue;
      }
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
    if (!res.ok) {
      return [];
    }
    const xml = await res.text();
    const entries = xml.match(/<entry>([\s\S]*?)<\/entry>/gi) || [];
    const items: RawCandidateDocument[] = [];

    for (const entry of entries) {
      if (items.length >= limit) {
        break;
      }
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
    if (!res.ok) {
      return [];
    }
    const json = (await res.json()) as {
      organic?: Array<{
        title?: string;
        link?: string;
        snippet?: string;
        date?: string;
      }>;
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
    if (!res.ok) {
      return [];
    }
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
  if (
    cleaned.includes("duckduckgo.com/y.js") ||
    cleaned.includes("duckduckgo.com/duckduckgo-help-pages")
  ) {
    return "";
  }
  if (cleaned.includes("uddg=")) {
    try {
      const parsed = new URL(cleaned, "https://duckduckgo.com");
      const uddg = parsed.searchParams.get("uddg");
      if (uddg) {
        return decodeURIComponent(uddg);
      }
    } catch {
      // ignore
    }
  }
  return cleaned;
}
