import { createGateway } from "@ai-sdk/gateway";
import { experimental_decide as decide } from "ai";

export type SearchEngineSource =
  | "brave-native"
  | "ddg-lite"
  | "google-news-rss"
  | "wikipedia"
  | "hn-algolia"
  | "arxiv"
  | "serper"
  | "brave-api";

export type DecisionModelId =
  | "baseten/mammoth-1"
  | "baseten/elephant-1"
  | "convaiinnovations/laya"
  | "auto"
  | "none";

export interface RawCandidateDocument {
  title: string;
  url: string;
  description: string;
  markdown?: string;
  links?: string[];
  publishedDate?: string;
  engine?: SearchEngineSource;
  engineRank?: number;
  sources?: SearchEngineSource[];
  engineRanks?: Partial<Record<SearchEngineSource, number>>;
}

export interface UserLocationContext {
  country?: string;
  region?: string;
  city?: string;
  timezone?: string;
  latitude?: number;
  longitude?: number;
}

export interface DocumentScoreBreakdown {
  rrfScore: number;
  bm25fScore: number;
  passageMaxSimScore: number;
  proximityScore: number;
  freshnessAuthorityScore: number;
  geoAffinityScore?: number;
  lexicalHybridScore: number;
  decisionScore?: number;
  decisionRawScore?: number;
  decisionConfidence?: number;
  decisionModelUsed?: string;
  multiEngineConsensusCount: number;
}

export interface RankedDocument {
  title: string;
  url: string;
  canonicalUrl: string;
  description: string;
  markdown?: string;
  links?: string[];
  publishedDate?: string;
  score: number;
  rank: number;
  sources: SearchEngineSource[];
  highlights: string[];
  scoreBreakdown: DocumentScoreBreakdown;
}

export interface RerankOptions {
  topK?: number;
  rrfK?: number;
  useDecisionModel?: boolean;
  decisionModel?: DecisionModelId;
  decisionTimeoutMs?: number;
  decisionTopN?: number;
  extractHighlights?: boolean;
  maxHighlights?: number;
  /** Maximum results per publisher/domain in topK when diverse candidates exist (default: 1 for topK <= 10, 2 for topK > 10) */
  maxPerDomain?: number;
  /** Maximal Marginal Relevance lambda in [0, 1] balancing relevance vs diversity (default: 0.82) */
  mmrLambda?: number;
  /** Optional user geolocation context for boosting local/regional sources and ccTLDs */
  userLocation?: UserLocationContext;
}

export interface RerankResult {
  results: RankedDocument[];
  rankingMetrics: {
    totalCandidates: number;
    uniqueCandidates: number;
    lexicalLatencyMs: number;
    decisionLatencyMs: number;
    totalRankingLatencyMs: number;
    decisionModelUsed: string | null;
    enginesContributing: SearchEngineSource[];
  };
}

const ENGINE_WEIGHTS: Record<SearchEngineSource, number> = {
  serper: 1.35,
  "brave-api": 1.3,
  "brave-native": 1.25,
  "ddg-lite": 1.15,
  "google-news-rss": 1.05,
  wikipedia: 1.1,
  "hn-algolia": 1.0,
  arxiv: 1.05,
};

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "has",
  "he",
  "in",
  "is",
  "it",
  "its",
  "of",
  "on",
  "or",
  "that",
  "the",
  "to",
  "was",
  "were",
  "will",
  "with",
  "what",
  "when",
  "where",
  "who",
  "why",
  "how",
  "can",
  "we",
  "you",
  "your",
  "this",
  "these",
  "those",
  "into",
  "about",
  "over",
  "after",
  "before",
]);

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
]);

/**
 * Canonicalize a URL for cross-engine deduplication and RRF fusion.
 */
export function canonicalizeUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    for (const key of Array.from(u.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith("utm_")) {
        u.searchParams.delete(key);
      }
    }
    if (u.pathname.length > 1 && u.pathname.endsWith("/")) {
      u.pathname = u.pathname.slice(0, -1);
    }
    return u.toString();
  } catch {
    return rawUrl.trim();
  }
}

/**
 * Fast 32-bit FNV-1a integer hash for zero-allocation token/trigram comparison.
 */
export function fnv1a32(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Ultra-fast Porter-style suffix stripper for English IR normalization.
 */
export function stemToken(word: string): string {
  if (word.length <= 3) {return word;}
  let w = word;
  if (w.endsWith("ies") && w.length > 4) {return w.slice(0, -3) + "y";}
  if (w.endsWith("es") && w.length > 4 && /(ches|shes|xes|zes|ses)$/.test(w)) {
    return w.slice(0, -2);
  }
  if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !w.endsWith("is")) {
    w = w.slice(0, -1);
  }
  if (w.endsWith("ing") && w.length > 5) {
    w = w.slice(0, -3);
  } else if (w.endsWith("ed") && w.length > 4) {
    w = w.slice(0, -2);
  } else if (w.endsWith("ational") && w.length > 8) {
    w = w.slice(0, -5) + "e";
  } else if (w.endsWith("tion") && w.length > 6) {
    w = w.slice(0, -3);
  } else if (w.endsWith("ment") && w.length > 6) {
    w = w.slice(0, -4);
  } else if (w.endsWith("ness") && w.length > 6) {
    w = w.slice(0, -4);
  } else if (w.endsWith("ly") && w.length > 5) {
    w = w.slice(0, -2);
  }
  return w;
}

export interface TokenizedText {
  tokens: string[];
  hashes: Uint32Array;
  freqMap: Map<number, number>;
  trigramSet: Set<number>;
}

export function tokenizeAndHash(text: string, includeTrigrams = false): TokenizedText {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  const tokens = normalized.map(stemToken);
  const hashes = new Uint32Array(tokens.length);
  const freqMap = new Map<number, number>();
  const trigramSet = new Set<number>();

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const h = fnv1a32(tok);
    hashes[i] = h;
    freqMap.set(h, (freqMap.get(h) ?? 0) + 1);

    if (includeTrigrams) {
      const padded = `^${tok}$`;
      for (let j = 0; j <= padded.length - 3; j++) {
        trigramSet.add(fnv1a32(padded.slice(j, j + 3)));
      }
    }
  }

  return { tokens, hashes, freqMap, trigramSet };
}

/**
 * Stage 2: Weighted Reciprocal Rank Fusion (W-RRF) across heterogeneous engines.
 * Formula: RRF(d) = sum_{e in Engines} w_e / (k + rank_e(d))
 */
export function fuseWithWeightedRrf(
  rawCandidates: RawCandidateDocument[],
  rrfK = 60
): {
  merged: Array<{
    doc: RawCandidateDocument;
    canonicalUrl: string;
    sources: SearchEngineSource[];
    engineRanks: Partial<Record<SearchEngineSource, number>>;
    rrfRaw: number;
  }>;
  enginesContributing: SearchEngineSource[];
} {
  const byUrl = new Map<
    string,
    {
      doc: RawCandidateDocument;
      canonicalUrl: string;
      sources: SearchEngineSource[];
      engineRanks: Partial<Record<SearchEngineSource, number>>;
      rrfRaw: number;
    }
  >();
  const engineSet = new Set<SearchEngineSource>();

  rawCandidates.forEach((cand, idx) => {
    const canonical = canonicalizeUrl(cand.url || `doc:${idx}`);
    const engine: SearchEngineSource = cand.engine || "ddg-lite";
    const rank = cand.engineRank ?? idx + 1;
    const weight = ENGINE_WEIGHTS[engine] ?? 1.0;
    const rrfContribution = weight / (rrfK + rank);

    engineSet.add(engine);

    const existing = byUrl.get(canonical);
    if (!existing) {
      const sources = cand.sources ? Array.from(new Set([...cand.sources, engine])) : [engine];
      byUrl.set(canonical, {
        doc: { ...cand },
        canonicalUrl: canonical,
        sources,
        engineRanks: { ...(cand.engineRanks || {}), [engine]: rank },
        rrfRaw: rrfContribution,
      });
    } else {
      if (!existing.sources.includes(engine)) {
        existing.sources.push(engine);
      }
      const prevRank = existing.engineRanks[engine];
      if (prevRank === undefined || rank < prevRank) {
        existing.engineRanks[engine] = rank;
        existing.rrfRaw += rrfContribution;
      }
      // Keep richest title/description/markdown
      if ((cand.title?.length || 0) > (existing.doc.title?.length || 0)) {
        existing.doc.title = cand.title;
      }
      if ((cand.description?.length || 0) > (existing.doc.description?.length || 0)) {
        existing.doc.description = cand.description;
      }
      if (cand.markdown && (!existing.doc.markdown || cand.markdown.length > existing.doc.markdown.length)) {
        existing.doc.markdown = cand.markdown;
      }
      if (cand.publishedDate && !existing.doc.publishedDate) {
        existing.doc.publishedDate = cand.publishedDate;
      }
    }
  });

  // Apply multi-engine consensus bonus (+12% per additional independent search engine)
  const merged = Array.from(byUrl.values()).map((entry) => {
    const consensusMultiplier = 1 + Math.min(entry.sources.length - 1, 4) * 0.12;
    return {
      ...entry,
      rrfRaw: entry.rrfRaw * consensusMultiplier,
    };
  });

  return {
    merged,
    enginesContributing: Array.from(engineSet),
  };
}

/**
 * Extract headings (H1-H3) from Markdown text for fielded BM25F scoring.
 */
function extractMarkdownHeadings(markdown?: string): string {
  if (!markdown) {return "";}
  const matches = markdown.match(/^#{1,3}\s+.+$/gm);
  return matches ? matches.join(" ") : "";
}

/**
 * Stage 4a: ColBERT-inspired Subword + Token MaxSim Passage Scorer & Highlight Extractor.
 * Splits document into semantic blocks and computes maximum late-interaction similarity
 * per query token + minimum window proximity.
 */
function computePassageMaxSimAndHighlights(
  queryTok: TokenizedText,
  rawQueryLower: string,
  doc: RawCandidateDocument,
  maxHighlights = 2
): { maxSimScore: number; highlights: string[] } {
  const sourceText = [doc.description || "", doc.markdown || ""].filter(Boolean).join("\n\n");
  if (!sourceText.trim() || queryTok.hashes.length === 0) {
    return {
      maxSimScore: 0,
      highlights: doc.description ? [doc.description.slice(0, 320)] : [],
    };
  }

  // Segment into semantic blocks (~150-500 chars) without ES2018 lookbehind
  const rawBlocks = sourceText
    .replace(/([.!?])\s+(?=[A-Z0-9#*\-[])/g, "$1\n\n")
    .split(/\n{2,}/g)
    .map((blk) => blk.replace(/\s+/g, " ").trim())
    .filter((blk) => blk.length >= 25);

  const blocks = rawBlocks.length > 0 ? rawBlocks.slice(0, 32) : [sourceText.slice(0, 500)];

  // Pre-build per-query-token trigram sets for subword matching
  const queryTokenTrigrams: Array<Set<number>> = queryTok.tokens.map((tok) => {
    const set = new Set<number>();
    const padded = `^${tok}$`;
    for (let j = 0; j <= padded.length - 3; j++) {
      set.add(fnv1a32(padded.slice(j, j + 3)));
    }
    return set;
  });

  const scoredBlocks: Array<{ text: string; score: number }> = [];

  for (const block of blocks) {
    const bTok = tokenizeAndHash(block, true);
    if (bTok.hashes.length === 0) {continue;}

    // ColBERT MaxSim: for each query term, find maximum similarity across all tokens in block
    let sumMaxSim = 0;
    for (let qi = 0; qi < queryTok.hashes.length; qi++) {
      const qHash = queryTok.hashes[qi];
      if (bTok.freqMap.has(qHash)) {
        // Exact stemmed token match = 1.0
        sumMaxSim += 1.0;
      } else {
        // Subword character 3-gram Dice overlap
        const qTris = queryTokenTrigrams[qi];
        if (qTris.size > 0) {
          let overlap = 0;
          for (const tri of qTris) {
            if (bTok.trigramSet.has(tri)) {overlap++;}
          }
          const subwordSim = overlap / qTris.size;
          if (subwordSim > 0.35) {
            sumMaxSim += subwordSim * 0.75;
          }
        }
      }
    }

    let blockScore = sumMaxSim / queryTok.hashes.length;
    if (rawQueryLower.length >= 4 && block.toLowerCase().includes(rawQueryLower)) {
      blockScore = Math.min(1, blockScore + 0.25);
    }

    scoredBlocks.push({ text: block, score: blockScore });
  }

  if (scoredBlocks.length === 0) {
    return {
      maxSimScore: 0,
      highlights: doc.description ? [doc.description.slice(0, 320)] : [],
    };
  }

  scoredBlocks.sort((a, b) => b.score - a.score);
  const top1 = scoredBlocks[0].score;
  const top2 = scoredBlocks[1]?.score ?? top1;
  // KeyB2+ style Top-1 + Top-2 block aggregation
  const maxSimScore = Math.min(1, top1 * 0.7 + top2 * 0.3);

  const highlights: string[] = [];
  for (const b of scoredBlocks) {
    if (highlights.length >= maxHighlights) {break;}
    const clipped = b.text.length > 360 ? `${b.text.slice(0, 357)}...` : b.text;
    if (!highlights.includes(clipped)) {
      highlights.push(clipped);
    }
  }

  return { maxSimScore, highlights };
}

/**
 * Stage 4b: Exact phrase, ordered bigram, and minimum window proximity score.
 */
function computeProximityAndExactScore(
  queryTok: TokenizedText,
  rawQueryLower: string,
  titleTok: TokenizedText,
  descTok: TokenizedText,
  rawTitleLower: string,
  rawDescLower: string
): number {
  if (queryTok.hashes.length === 0) {return 0;}
  let score = 0;

  // 1. Exact phrase match in title or description
  if (rawQueryLower.length >= 3) {
    if (rawTitleLower.includes(rawQueryLower)) {
      score += 0.55;
    }
    if (rawDescLower.includes(rawQueryLower)) {
      score += 0.3;
    }
  }

  // 2. Ordered query bi-grams in title + description
  if (queryTok.hashes.length >= 2) {
    const combined = new Uint32Array(titleTok.hashes.length + descTok.hashes.length);
    combined.set(titleTok.hashes, 0);
    combined.set(descTok.hashes, titleTok.hashes.length);

    let matchedBigrams = 0;
    const totalBigrams = queryTok.hashes.length - 1;
    for (let qi = 0; qi < totalBigrams; qi++) {
      const h1 = queryTok.hashes[qi];
      const h2 = queryTok.hashes[qi + 1];
      for (let ci = 0; ci < combined.length - 1; ci++) {
        if (combined[ci] === h1 && (combined[ci + 1] === h2 || combined[ci + 2] === h2)) {
          matchedBigrams++;
          break;
        }
      }
    }
    score += 0.35 * (matchedBigrams / totalBigrams);
  } else {
    // Single-term query: check title hit
    if (titleTok.freqMap.has(queryTok.hashes[0])) {
      score += 0.5;
    }
  }

  return Math.min(1, score);
}

/**
 * Extract effective publisher/domain key for domain diversity.
 * For Google News RSS redirect URLs (`news.google.com/rss/articles/...`), extracts the
 * actual publisher (`[Publisher]` or `- Publisher` suffix) so distinct news outlets
 * aren't collapsed under `news.google.com`, while true same-publisher pages share a key.
 */
function extractPublisherDomainKey(
  canonicalUrl: string,
  title: string,
  description: string
): string {
  try {
    const u = new URL(canonicalUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "news.google.com" && u.pathname.includes("/rss/articles/")) {
      const bracketMatch = description.match(/^\[([^\]]+)\]/);
      if (bracketMatch?.[1]) {
        return `publisher:${bracketMatch[1].trim().toLowerCase()}`;
      }
      const dashMatch = title.match(/\s[-|]\s([^-|]+)$/);
      if (dashMatch?.[1]) {
        return `publisher:${dashMatch[1].trim().toLowerCase()}`;
      }
    }
    return host;
  } catch {
    return canonicalUrl;
  }
}

/**
 * Compute token-set Jaccard + containment similarity in [0, 1] between two candidates
 * to detect near-duplicate headlines or syndicated wire stories.
 */
function computeTokenSimilarity(setA: Set<number>, setB: Set<number>): number {
  if (setA.size === 0 || setB.size === 0) {
    return 0;
  }
  let intersection = 0;
  for (const h of setA) {
    if (setB.has(h)) {
      intersection++;
    }
  }
  if (intersection === 0) {
    return 0;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = intersection / union;
  const minContainment = intersection / Math.min(setA.size, setB.size);
  return jaccard * 0.6 + minContainment * 0.4;
}

const COUNTRY_GEO_META: Record<
  string,
  { tlds: string[]; terms: string[]; retailers: string[]; currencies: string[] }
> = {
  AU: {
    tlds: [".au"],
    terms: ["australia", "australian", "sydney", "melbourne", "brisbane", "perth", "adelaide", "nsw", "qld", "vic"],
    retailers: [
      "jbhifi.com.au",
      "harveynorman.com.au",
      "thegoodguys.com.au",
      "officeworks.com.au",
      "bunnings.com.au",
      "kogan.com",
      "davidjones.com",
      "myer.com.au",
      "kmart.com.au",
      "bigw.com.au",
      "target.com.au",
      "woolworths.com.au",
      "coles.com.au",
      "amazon.com.au",
      "ozbargain.com.au",
      "choice.com.au",
      "getprice.com.au",
      "staticice.com.au",
      "buywisely.com.au",
      "catch.com.au",
      "theiconic.com.au",
      "chemistwarehouse.com.au",
      "appliancesonline.com.au",
    ],
    currencies: ["aud", "a$"],
  },
  US: {
    tlds: [".us", ".gov", ".mil"],
    terms: ["united states", "u.s.", "american", "usa"],
    retailers: [
      "amazon.com",
      "walmart.com",
      "bestbuy.com",
      "target.com",
      "bhphotovideo.com",
      "costco.com",
      "newegg.com",
      "homedepot.com",
      "lowes.com",
      "slickdeals.net",
    ],
    currencies: ["usd", "us$"],
  },
  GB: {
    tlds: [".uk", ".co.uk", ".org.uk", ".gov.uk"],
    terms: ["uk", "united kingdom", "britain", "british", "london", "england", "scotland"],
    retailers: [
      "amazon.co.uk",
      "currys.co.uk",
      "argos.co.uk",
      "johnlewis.com",
      "ao.com",
      "very.co.uk",
      "tesco.com",
      "sainsburys.co.uk",
      "asda.com",
      "hotukdeals.com",
      "richersounds.com",
    ],
    currencies: ["gbp", "£"],
  },
  UK: {
    tlds: [".uk", ".co.uk", ".org.uk", ".gov.uk"],
    terms: ["uk", "united kingdom", "britain", "british", "london", "england", "scotland"],
    retailers: [
      "amazon.co.uk",
      "currys.co.uk",
      "argos.co.uk",
      "johnlewis.com",
      "ao.com",
      "very.co.uk",
      "tesco.com",
      "sainsburys.co.uk",
      "asda.com",
      "hotukdeals.com",
      "richersounds.com",
    ],
    currencies: ["gbp", "£"],
  },
  CA: {
    tlds: [".ca"],
    terms: ["canada", "canadian", "toronto", "vancouver", "montreal", "ottawa", "ontario"],
    retailers: [
      "amazon.ca",
      "bestbuy.ca",
      "canadiantire.ca",
      "walmart.ca",
      "costco.ca",
      "thebay.com",
      "redflagdeals.com",
      "memoryexpress.com",
      "canadacomputers.com",
    ],
    currencies: ["cad", "c$"],
  },
  NZ: {
    tlds: [".nz", ".co.nz"],
    terms: ["new zealand", "kiwi", "auckland", "wellington", "christchurch"],
    retailers: [
      "pbtech.co.nz",
      "noelleeming.co.nz",
      "jbhifi.co.nz",
      "harveynorman.co.nz",
      "mightyape.co.nz",
      "pricespy.co.nz",
      "trademe.co.nz",
      "thewarehouse.co.nz",
    ],
    currencies: ["nzd", "nz$"],
  },
  IN: {
    tlds: [".in", ".co.in"],
    terms: ["india", "indian", "mumbai", "delhi", "bengaluru", "bangalore", "chennai", "hyderabad"],
    retailers: [
      "amazon.in",
      "flipkart.com",
      "croma.com",
      "reliancedigital.in",
      "tatacliq.com",
      "vijaysales.com",
    ],
    currencies: ["inr", "₹", "rs."],
  },
  SG: {
    tlds: [".sg", ".com.sg"],
    terms: ["singapore", "singaporean"],
    retailers: [
      "shopee.sg",
      "lazada.sg",
      "amazon.sg",
      "courts.com.sg",
      "harveynorman.com.sg",
      "challenger.sg",
    ],
    currencies: ["sgd", "s$"],
  },
  IE: {
    tlds: [".ie"],
    terms: ["ireland", "irish", "dublin"],
    retailers: ["currys.ie", "harveynorman.ie", "did.ie", "smyths.ie", "amazon.ie"],
    currencies: ["eur", "€"],
  },
  DE: {
    tlds: [".de"],
    terms: ["germany", "german", "berlin", "munich", "deutschland"],
    retailers: ["amazon.de", "mediamarkt.de", "saturn.de", "otto.de", "idealo.de", "mydealz.de"],
    currencies: ["eur", "€"],
  },
  FR: {
    tlds: [".fr"],
    terms: ["france", "french", "paris"],
    retailers: ["amazon.fr", "fnac.com", "darty.com", "cdiscount.com", "boulanger.com", "dealabs.com"],
    currencies: ["eur", "€"],
  },
  JP: {
    tlds: [".jp", ".co.jp"],
    terms: ["japan", "japanese", "tokyo", "osaka"],
    retailers: ["amazon.co.jp", "rakuten.co.jp", "kakaku.com", "yodobashi.com", "biccamera.com"],
    currencies: ["jpy", "¥"],
  },
};

const ALL_COUNTRY_TLDS = [
  ".au",
  ".uk",
  ".ca",
  ".nz",
  ".in",
  ".sg",
  ".ie",
  ".de",
  ".fr",
  ".jp",
  ".za",
];

/**
 * Stage 4d: Geolocation & Regional Commerce Affinity score in [0, 1].
 * Boosts local ccTLD domains (e.g. `.com.au`, `.net.au` for AU), known regional retailers
 * (e.g. `kogan.com`, `jbhifi.com.au`, `harveynorman.com.au`, `ozbargain.com.au`),
 * local currencies, and documents mentioning the user's city, region, or country.
 */
function computeGeoAffinityScore(
  doc: RawCandidateDocument,
  canonicalUrl: string,
  userLocation?: UserLocationContext,
  isShoppingIntent = false
): number {
  if (!userLocation || (!userLocation.country && !userLocation.city && !userLocation.region)) {
    return 0.5;
  }

  let score = 0.35;
  const countryCode = (userLocation.country || "").trim().toUpperCase();
  const cityLower = (userLocation.city || "").trim().toLowerCase();
  const regionLower = (userLocation.region || "").trim().toLowerCase();
  const combinedText = `${doc.title || ""} ${doc.description || ""} ${canonicalUrl}`.toLowerCase();

  // 1. Check ccTLD match & regional retailer match on hostname
  const geoMeta = countryCode ? COUNTRY_GEO_META[countryCode] : undefined;
  try {
    const host = new URL(canonicalUrl).hostname.toLowerCase().replace(/^www\./, "");
    const matchesLocalTld = geoMeta
      ? geoMeta.tlds.some((tld) => host.endsWith(tld))
      : countryCode.length === 2 && host.endsWith(`.${countryCode.toLowerCase()}`);

    const matchesLocalRetailer = Boolean(
      geoMeta?.retailers.some((r) => host === r || host.endsWith(`.${r}`))
    );

    if (matchesLocalTld) {
      score += 0.4;
    }
    if (matchesLocalRetailer) {
      score += isShoppingIntent ? 0.35 : 0.22;
    }

    // Penalize foreign-country ccTLDs on shopping/local queries (e.g., `.co.uk` or `.ca` when user is in `AU`)
    if (!matchesLocalTld && !matchesLocalRetailer && countryCode) {
      const hasForeignCcTld = ALL_COUNTRY_TLDS.some(
        (tld) =>
          host.endsWith(tld) &&
          !(geoMeta?.tlds.includes(tld) || tld === `.${countryCode.toLowerCase()}`)
      );
      if (hasForeignCcTld) {
        score -= isShoppingIntent ? 0.3 : 0.18;
      }
    }
  } catch {
    // ignore
  }

  // 2. Check explicit city match in title/snippet/url
  if (cityLower && cityLower.length >= 2 && combinedText.includes(cityLower)) {
    score += 0.32;
  }

  // 3. Check explicit region/state match
  if (regionLower && regionLower.length >= 2 && combinedText.includes(regionLower)) {
    score += 0.15;
  }

  // 4. Check country/demonym terms & local currency symbols
  if (geoMeta && geoMeta.terms.some((term) => combinedText.includes(term))) {
    score += 0.22;
  }
  if (
    isShoppingIntent &&
    geoMeta?.currencies.some((curr) => combinedText.includes(curr))
  ) {
    score += 0.15;
  }

  return Math.max(0, Math.min(1, score));
}

/**
 * Stage 4c: Freshness & Domain Authority score.
 */
function computeFreshnessAndAuthorityScore(
  doc: RawCandidateDocument,
  canonicalUrl: string
): number {
  let score = 0.5;

  // Clean URL structure & shallow depth bonus
  try {
    const u = new URL(canonicalUrl);
    if (u.protocol === "https:") {score += 0.08;}
    const segments = u.pathname.split("/").filter(Boolean);
    if (segments.length <= 2) {score += 0.1;}
    else if (segments.length >= 5) {score -= 0.08;}

    // High-signal documentation / technical / primary domains
    if (
      /\.(edu|gov|org)$/.test(u.hostname) ||
      /(github\.com|arxiv\.org|wikipedia\.org|developer\.mozilla\.org|vercel\.com|docs\.)/.test(
        u.hostname
      )
    ) {
      score += 0.14;
    }
  } catch {
    // ignore
  }

  // Temporal freshness signal (2026 / 2025 or recent pubDate)
  const combinedMeta = `${doc.publishedDate || ""} ${doc.title || ""} ${doc.description || ""}`;
  if (/\b2026\b/.test(combinedMeta)) {
    score += 0.18;
  } else if (/\b2025\b/.test(combinedMeta)) {
    score += 0.1;
  }

  if (doc.publishedDate) {
    const parsedMs = Date.parse(doc.publishedDate);
    if (!Number.isNaN(parsedMs)) {
      const ageDays = Math.max(0, (Date.now() - parsedMs) / (1000 * 60 * 60 * 24));
      if (ageDays <= 7) {score += 0.18;}
      else if (ageDays <= 30) {score += 0.12;}
      else if (ageDays <= 180) {score += 0.06;}
    }
  }

  return Math.max(0, Math.min(1, score));
}

/**
 * Stage 5: Vercel AI Gateway Decision Model Reranker (`baseten/mammoth-1` & `convaiinnovations/laya`).
 * Scores all top-N candidates in ONE shared-prefix round-trip via `experimental_decide`.
 */
async function runDecisionModelReranker(
  query: string,
  candidates: Array<{
    title: string;
    url: string;
    description: string;
    highlights: string[];
  }>,
  modelOption: DecisionModelId,
  timeoutMs: number
): Promise<{
  scores: Map<
    number,
    { normalizedScore: number; rawScore: number; confidence: number }
  >;
  modelUsed: string | null;
} | null> {
  if (modelOption === "none" || candidates.length === 0) {return null;}

  const apiKey =
    process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!apiKey) {return null;}

  // Primary model selection: `baseten/mammoth-1` (#1 on Jev Decision Index 71.24, ~350ms)
  // or user-specified `convaiinnovations/laya` / `baseten/elephant-1`.
  const primaryModel =
    modelOption === "auto" ? "baseten/mammoth-1" : modelOption;
  const fallbackModels =
    primaryModel === "baseten/mammoth-1"
      ? ["baseten/elephant-1", "convaiinnovations/laya"]
      : ["baseten/mammoth-1", "baseten/elephant-1"];

  const gw = createGateway({ apiKey });

  const stateCandidates = candidates.map((c, idx) => ({
    id: `doc_${idx}`,
    title: c.title.slice(0, 180),
    url: c.url.slice(0, 200),
    snippet: (c.highlights[0] || c.description || "").slice(0, 360),
  }));

  const questions: Record<
    string,
    {
      type: "score";
      instructions: string;
      criteria: string[];
    }
  > = {};

  for (let i = 0; i < stateCandidates.length; i++) {
    questions[`doc_${i}`] = {
      type: "score",
      instructions: `Evaluate how relevant and authoritative candidate doc_${i} is for answering the search query.`,
      criteria: [
        "Irrelevant, off-topic, or spam",
        "Tangentially related or minor keyword overlap only",
        "Relevant and addresses a substantial part of the query",
        "Highly relevant, authoritative, and directly answers the query",
      ],
    };
  }

  try {
    const decisionPromise = decide({
      model: gw.decisionModel(primaryModel),
      state: {
        query,
        candidates: stateCandidates,
      },
      questions,
      providerOptions: {
        gateway: {
          models: fallbackModels,
        },
      },
      abortSignal: AbortSignal.timeout(timeoutMs),
    });

    const result = await decisionPromise;
    const scores = new Map<
      number,
      { normalizedScore: number; rawScore: number; confidence: number }
    >();

    for (let i = 0; i < stateCandidates.length; i++) {
      const ans = result.answers?.[`doc_${i}`] as
        | {
            type?: string;
            score?: number;
            confidence?: number;
            probabilities?: Record<string, number> | number[];
          }
        | undefined;
      if (!ans) {continue;}

      let rawScore = typeof ans.score === "number" ? ans.score : 0;
      let maxProb = typeof ans.confidence === "number" ? ans.confidence : 0;

      if (ans.probabilities) {
        const probs = Array.isArray(ans.probabilities)
          ? ans.probabilities
          : [
              Number(ans.probabilities["0"] ?? 0),
              Number(ans.probabilities["1"] ?? 0),
              Number(ans.probabilities["2"] ?? 0),
              Number(ans.probabilities["3"] ?? 0),
            ];
        const expected =
          0 * (probs[0] || 0) +
          1 * (probs[1] || 0) +
          2 * (probs[2] || 0) +
          3 * (probs[3] || 0);
        if (expected > 0 || rawScore === 0) {
          rawScore = expected;
        }
        maxProb = Math.max(maxProb, ...probs.filter((p) => Number.isFinite(p)));
      }

      const normalizedScore = Math.max(0, Math.min(1, rawScore / 3));
      scores.set(i, {
        normalizedScore,
        rawScore: Number(rawScore.toFixed(4)),
        confidence: Number((maxProb || 0.85).toFixed(4)),
      });
    }

    const modelUsed =
      (result as { response?: { modelId?: string } }).response?.modelId ||
      primaryModel;

    return { scores, modelUsed };
  } catch {
    return null;
  }
}

/**
 * Full 5-Stage Document & Passage Ranking Pipeline:
 * 1. Canonical URL Deduplication
 * 2. Weighted Reciprocal Rank Fusion (W-RRF, k=60) + Multi-Engine Consensus
 * 3. Fielded Okapi BM25F+ (title 3.5x, headings 2.2x, url 2.0x, description 1.5x, body 1.0x)
 * 4. ColBERT-inspired Subword + Token MaxSim Passage Scoring & Highlight Extraction
 * 5. Vercel AI Gateway Decision Model Reranking (`baseten/mammoth-1` / `convaiinnovations/laya`)
 */
export async function rankDocuments(
  query: string,
  rawCandidates: RawCandidateDocument[],
  options: RerankOptions = {}
): Promise<RerankResult> {
  const startTotal = performance.now();
  const topK = Math.min(Math.max(options.topK ?? 10, 1), 50);
  const rrfK = options.rrfK ?? 60;
  const useDecisionModel = options.useDecisionModel !== false;
  const decisionModel: DecisionModelId = options.decisionModel ?? "auto";
  const decisionTimeoutMs = options.decisionTimeoutMs ?? 1200;
  const decisionTopN = Math.min(options.decisionTopN ?? 10, 16);
  const maxHighlights = options.maxHighlights ?? 2;

  if (rawCandidates.length === 0) {
    return {
      results: [],
      rankingMetrics: {
        totalCandidates: 0,
        uniqueCandidates: 0,
        lexicalLatencyMs: 0,
        decisionLatencyMs: 0,
        totalRankingLatencyMs: 0,
        decisionModelUsed: null,
        enginesContributing: [],
      },
    };
  }

  // Stage 1 & 2: Canonical deduplication + Weighted RRF
  const { merged, enginesContributing } = fuseWithWeightedRrf(rawCandidates, rrfK);
  const N = merged.length;

  // Tokenize query once
  const rawQueryLower = query.trim().toLowerCase();
  const queryTok = tokenizeAndHash(query, true);

  // Pre-tokenize all document fields for Fielded BM25F+
  const FIELD_WEIGHTS = {
    title: 3.5,
    headings: 2.2,
    url: 2.0,
    description: 1.5,
    body: 1.0,
  };

  const docFields = merged.map((item) => {
    const titleTok = tokenizeAndHash(item.doc.title || "");
    const headingsTok = tokenizeAndHash(extractMarkdownHeadings(item.doc.markdown));
    const urlTok = tokenizeAndHash(item.canonicalUrl.replace(/https?:\/\//, " "));
    const descTok = tokenizeAndHash(item.doc.description || "");
    const bodyTok = tokenizeAndHash((item.doc.markdown || "").slice(0, 12000));

    const weightedLen =
      titleTok.hashes.length * FIELD_WEIGHTS.title +
      headingsTok.hashes.length * FIELD_WEIGHTS.headings +
      urlTok.hashes.length * FIELD_WEIGHTS.url +
      descTok.hashes.length * FIELD_WEIGHTS.description +
      bodyTok.hashes.length * FIELD_WEIGHTS.body;

    return {
      titleTok,
      headingsTok,
      urlTok,
      descTok,
      bodyTok,
      weightedLen: Math.max(1, weightedLen),
    };
  });

  const avgWeightedLen =
    docFields.reduce((acc, f) => acc + f.weightedLen, 0) / Math.max(1, N);

  // Compute Document Frequency (DF) per query term across the candidate pool
  const dfMap = new Map<number, number>();
  for (let qi = 0; qi < queryTok.hashes.length; qi++) {
    const qHash = queryTok.hashes[qi];
    let df = 0;
    for (let di = 0; di < N; di++) {
      const f = docFields[di];
      if (
        f.titleTok.freqMap.has(qHash) ||
        f.headingsTok.freqMap.has(qHash) ||
        f.urlTok.freqMap.has(qHash) ||
        f.descTok.freqMap.has(qHash) ||
        f.bodyTok.freqMap.has(qHash)
      ) {
        df++;
      }
    }
    dfMap.set(qHash, df);
  }

  // Stage 3: Fielded BM25F+ (`k1 = 1.5, b = 0.75, delta = 1.0`)
  const k1 = 1.5;
  const b = 0.75;
  const delta = 1.0;
  const bm25RawScores = new Float32Array(N);
  let maxBm25 = 0;
  let maxRrf = 0;

  for (let di = 0; di < N; di++) {
    const f = docFields[di];
    const normFactor = 1 - b + b * (f.weightedLen / Math.max(1, avgWeightedLen));
    let docBm25 = 0;

    for (let qi = 0; qi < queryTok.hashes.length; qi++) {
      const qHash = queryTok.hashes[qi];
      const pseudoTf =
        ((f.titleTok.freqMap.get(qHash) ?? 0) * FIELD_WEIGHTS.title +
          (f.headingsTok.freqMap.get(qHash) ?? 0) * FIELD_WEIGHTS.headings +
          (f.urlTok.freqMap.get(qHash) ?? 0) * FIELD_WEIGHTS.url +
          (f.descTok.freqMap.get(qHash) ?? 0) * FIELD_WEIGHTS.description +
          (f.bodyTok.freqMap.get(qHash) ?? 0) * FIELD_WEIGHTS.body) /
        normFactor;

      if (pseudoTf <= 0) {continue;}

      const df = dfMap.get(qHash) ?? 0;
      // Robertson-Sparck Jones IDF with smoothing
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5) + 0.5);
      const tfComponent = ((k1 + 1) * pseudoTf) / (k1 + pseudoTf) + delta;
      docBm25 += idf * tfComponent;
    }

    bm25RawScores[di] = docBm25;
    if (docBm25 > maxBm25) {maxBm25 = docBm25;}
    if (merged[di].rrfRaw > maxRrf) {maxRrf = merged[di].rrfRaw;}
  }

  // Stage 4: ColBERT Subword MaxSim + Proximity + Freshness/Authority
  const stage4Candidates = merged.map((entry, di) => {
    const rrfScore = maxRrf > 0 ? entry.rrfRaw / maxRrf : 0.5;
    const bm25fScore = maxBm25 > 0 ? bm25RawScores[di] / maxBm25 : 0;

    const { maxSimScore: passageMaxSimScore, highlights } =
      computePassageMaxSimAndHighlights(
        queryTok,
        rawQueryLower,
        entry.doc,
        maxHighlights
      );

    const proximityScore = computeProximityAndExactScore(
      queryTok,
      rawQueryLower,
      docFields[di].titleTok,
      docFields[di].descTok,
      (entry.doc.title || "").toLowerCase(),
      (entry.doc.description || "").toLowerCase()
    );

    const freshnessAuthorityScore = computeFreshnessAndAuthorityScore(
      entry.doc,
      entry.canonicalUrl
    );

    const hasUserLocation = Boolean(
      options.userLocation?.country ||
        options.userLocation?.city ||
        options.userLocation?.region
    );
    const isShoppingIntent =
      /\b(buy|price|prices|deals|deal|sale|sales|discount|cheap|cheapest|shop|shopping|store|stockist|retailer|coupon|voucher|promo|for sale|where to buy|cost|rrp|aud|gbp|cad|nzd|specials)\b/i.test(
        rawQueryLower
      );
    const isLocalOrNewsIntent =
      isShoppingIntent ||
      /\b(news|headlines|breaking|weather|local|today|near me|events|traffic|train|mayor|police|council|election|sport)\b/i.test(
        rawQueryLower
      );
    const geoAffinityScore = computeGeoAffinityScore(
      entry.doc,
      entry.canonicalUrl,
      options.userLocation,
      isShoppingIntent
    );

    // Strip trailing " - Publisher" or " | Publisher" before computing title dedup signature
    const cleanHeadline = (entry.doc.title || "")
      .replace(/\s+[-|–—]\s+[^-|–—]{2,50}$/, "")
      .trim();
    const cleanHeadlineTok = tokenizeAndHash(cleanHeadline);
    const queryHashSet = new Set<number>(queryTok.hashes);
    const nonQueryTitleHashes = new Set<number>(
      Array.from(cleanHeadlineTok.hashes).filter((h) => !queryHashSet.has(h))
    );

    // Penalize entity false-friends (e.g., query is "Sydney" city news without "Sweeney",
    // but article is about actress "Sydney Sweeney")
    let entityPenalty = 1.0;
    const combinedLower = `${entry.doc.title || ""} ${entry.doc.description || ""}`.toLowerCase();
    const sydneyContext =
      rawQueryLower.includes("sydney") ||
      (options.userLocation?.city || "").toLowerCase() === "sydney";
    if (
      sydneyContext &&
      !rawQueryLower.includes("sweeney") &&
      combinedLower.includes("sydney sweeney")
    ) {
      entityPenalty = 0.35;
    }

    // On transactional shopping queries with a known user country, demote generic news syndication
    // (`news.google.com`) and encyclopedia pages (`wikipedia.org`) so actual local retailers/deal hubs rank higher
    if (isShoppingIntent && hasUserLocation) {
      try {
        const host = new URL(entry.canonicalUrl).hostname.toLowerCase();
        if (host === "news.google.com" && geoAffinityScore < 0.6) {
          entityPenalty *= 0.68;
        } else if (host.endsWith("wikipedia.org")) {
          entityPenalty *= 0.55;
        }
      } catch {
        // ignore
      }
    }

    // Calibrated Stage 1-4 Lexical + Structural + Geo Hybrid Score in [0, 1]
    const baseLexical =
      rrfScore * 0.22 +
      bm25fScore * 0.3 +
      passageMaxSimScore * 0.24 +
      proximityScore * 0.14 +
      freshnessAuthorityScore * 0.1;

    const geoWeight = hasUserLocation
      ? isShoppingIntent
        ? 0.24
        : isLocalOrNewsIntent
        ? 0.18
        : 0.08
      : 0;
    const lexicalHybridScore =
      (baseLexical * (1 - geoWeight) + geoAffinityScore * geoWeight) *
      entityPenalty;

    return {
      entry,
      highlights,
      titleHashSet: new Set<number>(cleanHeadlineTok.hashes),
      nonQueryTitleHashes,
      signatureHashSet: new Set<number>([
        ...cleanHeadlineTok.hashes,
        ...docFields[di].descTok.hashes.slice(0, 24),
      ]),
      publisherKey: extractPublisherDomainKey(
        entry.canonicalUrl,
        entry.doc.title || "",
        entry.doc.description || ""
      ),
      breakdown: {
        rrfScore: Number(rrfScore.toFixed(4)),
        bm25fScore: Number(bm25fScore.toFixed(4)),
        passageMaxSimScore: Number(passageMaxSimScore.toFixed(4)),
        proximityScore: Number(proximityScore.toFixed(4)),
        freshnessAuthorityScore: Number(freshnessAuthorityScore.toFixed(4)),
        ...(hasUserLocation
          ? { geoAffinityScore: Number(geoAffinityScore.toFixed(4)) }
          : {}),
        lexicalHybridScore: Number(lexicalHybridScore.toFixed(4)),
        multiEngineConsensusCount: entry.sources.length,
      } as DocumentScoreBreakdown,
      finalScore: lexicalHybridScore,
    };
  });

  // Sort by Stage 1-4 score, then apply a light domain diversity pre-pass before Stage 5
  // so our Decision Model top-N budget isn't wasted scoring 3 pages from the same domain.
  stage4Candidates.sort((lhs, rhs) => rhs.finalScore - lhs.finalScore);
  const preDomainCounts = new Map<string, number>();
  for (const cand of stage4Candidates) {
    const prevCount = preDomainCounts.get(cand.publisherKey) ?? 0;
    if (prevCount > 0) {
      cand.finalScore *= Math.pow(0.84, prevCount);
    }
    preDomainCounts.set(cand.publisherKey, prevCount + 1);
  }
  stage4Candidates.sort((lhs, rhs) => rhs.finalScore - lhs.finalScore);
  const lexicalLatencyMs = Number((performance.now() - startTotal).toFixed(2));

  // Stage 5: Vercel AI Gateway Decision Model Reranking (`baseten/mammoth-1` / `convaiinnovations/laya`)
  let decisionLatencyMs = 0;
  let decisionModelUsed: string | null = null;

  if (useDecisionModel && decisionModel !== "none" && stage4Candidates.length > 0) {
    const decisionStart = performance.now();
    const topSlice = stage4Candidates.slice(0, decisionTopN);
    const decisionOut = await runDecisionModelReranker(
      query,
      topSlice.map((c) => ({
        title: c.entry.doc.title || "",
        url: c.entry.canonicalUrl,
        description: c.entry.doc.description || "",
        highlights: c.highlights,
      })),
      decisionModel,
      decisionTimeoutMs
    );
    decisionLatencyMs = Number((performance.now() - decisionStart).toFixed(2));

    if (decisionOut && decisionOut.scores.size > 0) {
      decisionModelUsed = decisionOut.modelUsed;
      for (let i = 0; i < topSlice.length; i++) {
        const dScore = decisionOut.scores.get(i);
        if (dScore) {
          topSlice[i].breakdown.decisionScore = dScore.normalizedScore;
          topSlice[i].breakdown.decisionRawScore = dScore.rawScore;
          topSlice[i].breakdown.decisionConfidence = dScore.confidence;
          topSlice[i].breakdown.decisionModelUsed = decisionModelUsed || undefined;
          // Blend 52% Stage 1-4 IR hybrid + 48% Stage 5 Neural Decision Model probability score
          topSlice[i].finalScore =
            topSlice[i].breakdown.lexicalHybridScore * 0.52 +
            dScore.normalizedScore * 0.48;
        }
      }
      stage4Candidates.sort((lhs, rhs) => rhs.finalScore - lhs.finalScore);
    }
  }

  // Stage 6: Maximal Marginal Relevance (MMR) Near-Duplicate Suppression & Per-Domain Diversity Cap
  const maxPerDomain = options.maxPerDomain ?? (topK <= 10 ? 1 : 2);
  const mmrLambda = options.mmrLambda ?? 0.82;
  const selected: typeof stage4Candidates = [];
  const deferredOverflow: typeof stage4Candidates = [];
  const domainCounts = new Map<string, number>();
  const remaining = [...stage4Candidates];

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = -1;
    let bestMmrScore = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];

      // Check near-duplicate title or title+snippet similarity against already-selected results
      let maxSim = 0;
      let isHardNearDuplicate = false;
      for (const sel of selected) {
        const titleSim = computeTokenSimilarity(cand.titleHashSet, sel.titleHashSet);
        const sigSim = computeTokenSimilarity(
          cand.signatureHashSet,
          sel.signatureHashSet
        );
        const combinedSim = Math.max(titleSim * 0.95, sigSim);
        if (combinedSim > maxSim) {
          maxSim = combinedSim;
        }
        // Suppress syndicated / identical stories with >= 0.72 title/snippet overlap
        if (titleSim >= 0.75 || sigSim >= 0.72) {
          isHardNearDuplicate = true;
          break;
        }
      }

      if (isHardNearDuplicate) {
        remaining.splice(i, 1);
        i--;
        continue;
      }

      const currentDomainCount = domainCounts.get(cand.publisherKey) ?? 0;
      if (currentDomainCount >= maxPerDomain) {
        deferredOverflow.push(cand);
        remaining.splice(i, 1);
        i--;
        continue;
      }

      const domainDecay = Math.pow(0.8, currentDomainCount);
      const mmrScore =
        mmrLambda * (cand.finalScore * domainDecay) - (1 - mmrLambda) * maxSim;

      if (mmrScore > bestMmrScore) {
        bestMmrScore = mmrScore;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) {
      break;
    }

    const chosen = remaining.splice(bestIdx, 1)[0];
    const prevDomainCount = domainCounts.get(chosen.publisherKey) ?? 0;
    if (prevDomainCount > 0) {
      chosen.finalScore = Number(
        (chosen.finalScore * Math.pow(0.85, prevDomainCount)).toFixed(4)
      );
    }
    domainCounts.set(chosen.publisherKey, prevDomainCount + 1);
    selected.push(chosen);
  }

  // If strict domain cap left fewer than topK results and we have overflow candidates, backfill
  for (const overflow of deferredOverflow) {
    if (selected.length >= topK) {
      break;
    }
    const prevDomainCount = domainCounts.get(overflow.publisherKey) ?? 1;
    overflow.finalScore = Number(
      (overflow.finalScore * Math.pow(0.82, prevDomainCount)).toFixed(4)
    );
    domainCounts.set(overflow.publisherKey, prevDomainCount + 1);
    selected.push(overflow);
  }

  selected.sort((lhs, rhs) => rhs.finalScore - lhs.finalScore);

  const results: RankedDocument[] = selected.slice(0, topK).map((item, idx) => ({
      title: item.entry.doc.title,
      url: item.entry.doc.url,
      canonicalUrl: item.entry.canonicalUrl,
      description: item.entry.doc.description,
      ...(item.entry.doc.markdown !== undefined
        ? { markdown: item.entry.doc.markdown }
        : {}),
      ...(item.entry.doc.links !== undefined ? { links: item.entry.doc.links } : {}),
      ...(item.entry.doc.publishedDate !== undefined
        ? { publishedDate: item.entry.doc.publishedDate }
        : {}),
      score: Number(item.finalScore.toFixed(4)),
      rank: idx + 1,
      sources: item.entry.sources,
      highlights: item.highlights,
      scoreBreakdown: item.breakdown,
    }));

  return {
    results,
    rankingMetrics: {
      totalCandidates: rawCandidates.length,
      uniqueCandidates: N,
      lexicalLatencyMs,
      decisionLatencyMs,
      totalRankingLatencyMs: Number((performance.now() - startTotal).toFixed(2)),
      decisionModelUsed,
      enginesContributing,
    },
  };
}
