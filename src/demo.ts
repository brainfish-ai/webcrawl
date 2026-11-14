/**
 * Anonymous landing-page demo (`POST /v1/demo`).
 *
 * - No auth, no credits. Per-IP sliding-window rate limit (in-memory, per instance).
 * - Cache-first for scrape; search reuses the normal search pipeline.
 * - SSRF guard: only public http(s) hosts.
 * - Output is reduced to small visual "cards" so internal fields never reach the browser.
 */
import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import {
  fetchWithTlsImpersonation,
  getCachedPageAsync,
  isAntiBotChallenge,
  mapWebsiteUrls,
  setCachedPage,
  sha256,
} from "./engine.js";
import { fastHtmlToMarkdown } from "./engine/markdown.js";
import { isAwsWafChallenge } from "./engine/awswaf.js";
import { escalateToSandboxOrBrowser } from "./sandbox.js";
import { isPrivateAddress } from "./engine/safe-url.js";
import { searchWeb, type SearchResponse } from "./search.js";
import { canonicalResultUrl } from "./extract/dedupe-key.js";

export type DemoMode = "search" | "scrape" | "map";

export const DEMO_CATEGORIES = [
  "shopping",
  "flights",
  "hotels",
  "real-estate",
  "business",
  "security",
  "news",
  "academic",
  "tech",
  "general",
] as const;
export type DemoCategory = (typeof DEMO_CATEGORIES)[number];

export interface DemoCard {
  kind: "product" | "flight" | "hotel" | "property" | "business" | "cve" | "link";
  title: string;
  subtitle?: string;
  price?: string;
  priceValue?: number;
  badge?: string;
  meta?: string[];
  url: string;
  source: string;
  best?: boolean;
  /** Product / listing photo from the source page. https only. */
  image?: string;
}

/** Keep only absolute https image URLs (no data:, http:, or javascript:). */
export function safeImage(src: unknown, base?: string): string | undefined {
  if (typeof src !== "string" || !src.trim()) return undefined;
  try {
    const u = new URL(src.trim(), base);
    return u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export interface DemoResult {
  success: true;
  mode: DemoMode;
  category?: DemoCategory;
  query?: string;
  url?: string;
  latencyMs: number;
  summary: string;
  location?: string;
  cards: DemoCard[];
  markdown?: string;
  title?: string;
  links?: string[];
  sources: string[];
}

export interface DemoError {
  success: false;
  status: number;
  error: string;
  retryAfterSec?: number;
}

// ---------------------------------------------------------------------------
// Rate limit
// ---------------------------------------------------------------------------
export const DEMO_RATE_LIMIT = { max: 5, windowMs: 60_000 };
const hits = new Map<string, number[]>();

export function checkDemoRateLimit(
  ip: string,
  now = Date.now(),
  limit = DEMO_RATE_LIMIT
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const windowStart = now - limit.windowMs;
  const list = (hits.get(ip) ?? []).filter((t) => t > windowStart);
  if (list.length >= limit.max) {
    hits.set(ip, list);
    const retryAfterSec = Math.max(
      1,
      Math.ceil((list[0] + limit.windowMs - now) / 1000)
    );
    return { allowed: false, retryAfterSec, remaining: 0 };
  }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 10_000) {
    for (const [k, v] of hits) {
      if (!v.some((t) => t > windowStart)) hits.delete(k);
    }
  }
  return { allowed: true, retryAfterSec: 0, remaining: limit.max - list.length };
}

export function resetDemoRateLimit(): void {
  hits.clear();
}

// ---------------------------------------------------------------------------
// SSRF guard
// ---------------------------------------------------------------------------
export { isPrivateAddress };

export async function assertPublicUrl(
  raw: string,
  resolve: (host: string) => Promise<string[]> = async (h) =>
    (await lookup(h, { all: true })).map((r) => r.address)
): Promise<URL> {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error("Enter a valid website address");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("Only http and https addresses are supported");
  }
  if (u.username || u.password) {
    throw new Error("Addresses with credentials are not supported");
  }
  if (u.port && u.port !== "80" && u.port !== "443") {
    throw new Error("Custom ports are not supported in the demo");
  }
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    !host.includes(".")
  ) {
    throw new Error("That address isn't publicly reachable");
  }
  const addrs = isIP(host) ? [host] : await resolve(host).catch(() => []);
  if (addrs.length === 0) {
    throw new Error("We couldn't find that website");
  }
  if (addrs.some(isPrivateAddress)) {
    throw new Error("That address isn't publicly reachable");
  }
  return u;
}

// ---------------------------------------------------------------------------
// Card shaping
// ---------------------------------------------------------------------------
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function money(value: number | undefined, currency = "USD"): string | undefined {
  if (value == null || !Number.isFinite(value)) return undefined;
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: value >= 100 ? 0 : 2,
    }).format(value);
  } catch {
    return `${currency} ${Math.round(value)}`;
  }
}

function clip(s: string | undefined, n: number): string | undefined {
  if (!s) return undefined;
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/** Keep price text only when it contains a number (drops "Check availability"). */
function priceText(t: string | undefined): string | undefined {
  return t && /\d/.test(t) ? clip(t, 24) : undefined;
}

/** Schema.org type names leak from structured data; never show them. */
const SCHEMA_TYPES = /^(PostalAddress|Service|Organization|LocalBusiness|Place|Thing|Product|Offer|WebPage|Store)$/i;
function human(t: string | undefined, n: number): string | undefined {
  const v = clip(t, n);
  return v && !SCHEMA_TYPES.test(v) ? v : undefined;
}

/** Drop prices far below the median (accessories, parse errors). */
function dropLowOutliers<T extends { price: number }>(xs: T[]): T[] {
  if (xs.length < 3) return xs;
  const sorted = [...xs].map((x) => x.price).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return xs.filter((x) => x.price >= median * 0.45);
}

function stopsLabel(stops: number | string | undefined): string | undefined {
  if (stops == null) return undefined;
  if (stops === 0 || stops === "0" || /non.?stop|direct/i.test(String(stops)))
    return "Nonstop";
  if (typeof stops === "number") return `${stops} stop${stops > 1 ? "s" : ""}`;
  return String(stops);
}

function markBest(cards: DemoCard[]): DemoCard[] {
  const priced = cards.filter((c) => c.priceValue != null);
  if (priced.length < 2) return cards;
  const min = Math.min(...priced.map((c) => c.priceValue as number));
  const best = priced.find((c) => c.priceValue === min);
  if (best) best.best = true;
  return cards;
}

export function toDemoCards(
  category: DemoCategory,
  r: SearchResponse,
  max = 6
): { cards: DemoCard[]; summary: string } {
  let cards: DemoCard[] = [];

  if (category === "shopping") {
    const offers =
      r.products?.flatMap((p) => p.offers) ?? r.offers ?? [];
    const seen = new Set<string>();
    for (const o of dropLowOutliers(offers.filter((x) => x.price > 0)).sort(
      (a, b) => a.price - b.price
    )) {
      // Distinct product URLs from the same store are distinct offers; only repeats are dropped.
      const key = canonicalResultUrl(o.url);
      if (seen.has(key) || !o.url || !(o.price > 0)) continue;
      seen.add(key);
      cards.push({
        kind: "product",
        title: clip(o.title, 80) ?? "Product",
        subtitle: o.vendor || hostOf(o.url),
        price: money(o.price, o.currency || "USD"),
        priceValue: o.price,
        meta: [
          o.availability === "in_stock" ? "In stock" : undefined,
          o.freeShipping ? "Free shipping" : undefined,
          o.rating ? `★ ${o.rating.toFixed(1)}` : undefined,
        ].filter(Boolean) as string[],
        url: o.url,
        source: hostOf(o.url),
        image: safeImage(o.imageUrl, o.url),
      });
    }
    cards = markBest(cards.slice(0, max));
    const vendors = new Set(cards.map((c) => c.subtitle ?? c.source)).size;
    return {
      cards,
      summary: cards.length
        ? `${cards.length} offer${cards.length > 1 ? "s" : ""} from ${vendors} store${vendors > 1 ? "s" : ""}`
        : "No prices found",
    };
  }

  if (category === "flights") {
    for (const f of r.flights ?? []) {
      if (!f.url || (!f.price && !f.priceText)) continue;
      const route =
        f.origin && f.destination ? `${f.origin} → ${f.destination}` : undefined;
      cards.push({
        kind: "flight",
        title: f.airline || clip(f.title, 60) || "Flight",
        subtitle: route,
        price: f.price ? money(f.price, f.currency || "USD") : priceText(f.priceText),
        priceValue: f.price,
        meta: [
          f.duration,
          stopsLabel(f.stops),
          f.cabinClass ? f.cabinClass.replace("_", " ") : undefined,
          f.tripType === "round_trip" ? "Return" : f.tripType === "one_way" ? "One way" : undefined,
        ].filter(Boolean) as string[],
        url: f.url,
        source: f.provider || hostOf(f.url),
      });
    }
    cards = markBest(cards.slice(0, max));
    return {
      cards,
      summary: cards.length ? `${cards.length} fares found` : "No fares found",
    };
  }

  if (category === "hotels") {
    for (const h of r.hotels ?? []) {
      if (!h.url) continue;
      cards.push({
        kind: "hotel",
        title: clip(h.name, 70) ?? "Hotel",
        subtitle: human(h.address, 60) ?? human(h.city, 60),
        price: h.pricePerNight
          ? `${money(h.pricePerNight, h.currency || "USD")}/night`
          : priceText(h.priceText),
        priceValue: h.pricePerNight,
        badge: h.starRating ? `${"★".repeat(Math.round(h.starRating))}` : undefined,
        meta: [
          h.guestRating ? `${h.guestRating.toFixed(1)} guest rating` : undefined,
          h.freeCancellation ? "Free cancellation" : undefined,
          ...(h.amenities ?? []).slice(0, 2),
        ].filter(Boolean) as string[],
        url: h.url,
        source: h.provider || hostOf(h.url),
        image: safeImage(h.image, h.url),
      });
    }
    cards = markBest(cards.slice(0, max));
    return {
      cards,
      summary: cards.length ? `${cards.length} stays compared` : "No stays found",
    };
  }

  if (category === "real-estate") {
    for (const p of r.listings ?? []) {
      if (!p.url) continue;
      const period =
        p.pricePeriod === "week" ? "/wk" : p.pricePeriod === "month" ? "/mo" : "";
      cards.push({
        kind: "property",
        title: clip(p.address || p.title, 70) ?? "Listing",
        subtitle: [p.propertyType, p.agency].filter(Boolean).join(" · ") || undefined,
        price: p.price
          ? `${money(p.price, p.currency || "USD")}${period}`
          : priceText(p.priceText),
        priceValue: p.price,
        meta: [
          p.bedrooms != null ? `${p.bedrooms} bed` : undefined,
          p.bathrooms != null ? `${p.bathrooms} bath` : undefined,
          p.parking != null ? `${p.parking} car` : undefined,
        ].filter(Boolean) as string[],
        url: p.url,
        source: p.portal || hostOf(p.url),
        image: safeImage(p.image, p.url),
      });
    }
    // Listings with a photo first (stable), so the hero card has one when any exist.
    cards = cards
      .map((c, i) => ({ c, i }))
      .sort((a, b) => Number(!a.c.image) - Number(!b.c.image) || a.i - b.i)
      .map((x) => x.c)
      .slice(0, max);
    return {
      cards,
      summary: cards.length ? `${cards.length} listings found` : "No listings found",
    };
  }

  if (category === "business") {
    for (const b of r.businesses ?? []) {
      if (!b.url && !b.website) continue;
      cards.push({
        kind: "business",
        title: clip(b.name, 60) ?? "Business",
        subtitle: human(b.address, 60) ?? human(b.category, 60),
        badge: b.rating ? `★ ${b.rating.toFixed(1)}` : undefined,
        meta: [
          b.reviewCount ? `${b.reviewCount.toLocaleString("en")} reviews` : undefined,
          b.phone,
          Array.isArray(b.openingHours) ? b.openingHours[0] : b.openingHours,
          b.priceRange,
        ]
          .filter(Boolean)
          .map((s) => clip(String(s), 40) as string),
        url: b.website || b.url,
        source: b.sourceDomain || hostOf(b.url),
      });
    }
    cards = cards.slice(0, max);
    return {
      cards,
      summary: cards.length ? `${cards.length} places found` : "No places found",
    };
  }

  if (category === "security") {
    for (const c of r.cves ?? []) {
      const a = c.affected?.find((x) => x.versions || x.fixed) ?? c.affected?.[0];
      const sev = c.severity ? c.severity[0].toUpperCase() + c.severity.slice(1) : undefined;
      cards.push({
        kind: "cve",
        title: c.id,
        subtitle: clip(c.title || c.summary, 160),
        badge:
          c.cvssScore != null
            ? `${c.cvssScore.toFixed(1)}${sev ? ` ${sev}` : ""}`
            : sev,
        priceValue: c.cvssScore,
        meta: [
          a ? clip([a.product, a.versions].filter(Boolean).join(" "), 48) : undefined,
          a?.fixed ? `Fixed in ${clip(a.fixed, 24)}` : undefined,
          c.kev ? "Known exploited (CISA KEV)" : undefined,
          c.published ? `Published ${c.published.slice(0, 10)}` : undefined,
        ].filter((s): s is string => !!s),
        url: c.url,
        source: c.source === "osv" ? "osv.dev" : "nvd.nist.gov",
      });
    }
    if (cards.length) {
      cards = cards.slice(0, max);
      const crit = cards.filter((c) => (c.priceValue ?? 0) >= 9).length;
      return {
        cards,
        summary: `${cards.length} CVE${cards.length === 1 ? "" : "s"} found${crit ? `, ${crit} critical` : ""}`,
      };
    }
  }

  // news / academic / tech / general, or a vertical that came back empty
  for (const d of r.data ?? []) {
    const gn = /(^|\.)news\.google\.com$/.test(hostOf(d.url));
    // Google News: publisher is "[Publisher] <em dash> date <em dash> ..." in the description and " - Publisher" in the title.
    const publisher = gn
      ? d.description?.match(/^\[([^\]]+)\]/)?.[1] ?? d.title.match(/\s-\s([^-]+)$/)?.[1]?.trim()
      : undefined;
    const title = publisher && d.title.endsWith(` - ${publisher}`)
      ? d.title.slice(0, -(publisher.length + 3))
      : d.title;
    const when = d.publishedDate ? new Date(d.publishedDate) : undefined;
    const date = when && !Number.isNaN(when.getTime()) ? when.toISOString().slice(0, 10) : undefined;
    const desc = gn
      ? undefined // Google News descriptions only repeat the title + publisher
      : d.description;
    cards.push({
      kind: "link",
      title: clip(title, 90) ?? d.url,
      subtitle: clip(desc, 160),
      meta: date ? [date] : undefined,
      url: d.url,
      source: publisher ?? hostOf(d.url),
    });
  }
  cards = cards.slice(0, max);
  const srcCount = new Set(cards.map((c) => c.source)).size;
  return {
    cards,
    summary: cards.length
      ? `${cards.length} answers from ${srcCount} source${srcCount > 1 ? "s" : ""}`
      : "No results",
  };
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------
export interface DemoInput {
  mode?: unknown;
  query?: unknown;
  url?: unknown;
  category?: unknown;
  subcategory?: unknown;
  /** Browser IANA timezone; only used when the edge supplied no location. */
  timezone?: unknown;
}

const IANA_TZ = /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+){1,2}$/;

/** Edge geo wins; otherwise fall back to the browser's timezone (e.g. Australia/Sydney). */
export function resolveDemoLocation(
  edge: DemoDeps["location"] | undefined,
  browserTimezone: unknown
): NonNullable<DemoDeps["location"]> {
  const loc = { ...(edge ?? {}) };
  if (!loc.country && !loc.city && !loc.region && !loc.timezone) {
    const tz = typeof browserTimezone === "string" ? browserTimezone.trim() : "";
    if (tz.length <= 64 && IANA_TZ.test(tz)) {
      loc.timezone = tz;
    }
  }
  return loc;
}

export interface DemoDeps {
  search?: typeof searchWeb;
  resolve?: (host: string) => Promise<string[]>;
  location?: { country?: string; region?: string; city?: string; timezone?: string };
}

function normalizeCategory(raw: unknown): DemoCategory {
  const s = String(raw || "general").toLowerCase().trim();
  return (DEMO_CATEGORIES as readonly string[]).includes(s)
    ? (s as DemoCategory)
    : "general";
}

export async function runDemo(
  input: DemoInput,
  deps: DemoDeps = {}
): Promise<DemoResult | DemoError> {
  const start = performance.now();
  const mode: DemoMode =
    input.mode === "scrape" || input.mode === "map" ? input.mode : "search";
  const elapsed = () => Math.round(performance.now() - start);
  const loc = resolveDemoLocation(deps.location, input.timezone);
  const tzCity =
    !loc.city && !loc.country && loc.timezone
      ? loc.timezone.split("/").pop()?.replace(/_/g, " ")
      : undefined;
  const locationLabel = loc.city
    ? decodeURIComponent(loc.city)
    : loc.country || tzCity || undefined;

  if (mode === "search") {
    const query = String(input.query ?? "").trim().slice(0, 200);
    if (!query) return { success: false, status: 400, error: "Type something to search for" };
    const category = normalizeCategory(input.category);
    const subcategory =
      typeof input.subcategory === "string" && input.subcategory
        ? input.subcategory.slice(0, 40)
        : undefined;
    const search = deps.search ?? searchWeb;
    const r = await search({
      query,
      limit: 6,
      category,
      subcategory,
      country: loc.country,
      region: loc.region,
      city: loc.city ? decodeURIComponent(loc.city) : undefined,
      timezone: loc.timezone,
      rankOptions: { useDecisionModel: false },
    } as Parameters<typeof searchWeb>[0]);
    const { cards, summary } = toDemoCards(category, r);
    return {
      success: true,
      mode,
      category,
      query,
      latencyMs: elapsed(),
      summary,
      location: locationLabel,
      cards,
      sources: [...new Set(cards.map((c) => c.source))],
    };
  }

  let target: URL;
  try {
    target = await assertPublicUrl(String(input.url ?? "").trim(), deps.resolve);
  } catch (e) {
    return { success: false, status: 400, error: (e as Error).message };
  }
  const url = target.toString();

  if (mode === "map") {
    const m = await mapWebsiteUrls(url, {
      limit: 50,
      maxCrawlPages: 2,
      maxDepth: 1,
      timeoutMs: 8000,
      stealth: false,
    });
    const links = (m.links ?? []).slice(0, 50);
    return {
      success: true,
      mode,
      url,
      latencyMs: elapsed(),
      summary: `${links.length} pages found`,
      cards: [],
      links,
      sources: [hostOf(url)],
    };
  }

  // scrape: cache first (ignore poisoned empty-markdown cache entries)
  const cached = await getCachedPageAsync(url, "none").catch(() => undefined);
  if (cached?.markdown?.trim() && !isAwsWafChallenge(cached.markdown) && !isAntiBotChallenge(cached.markdown, 200)) {
    return {
      success: true,
      mode,
      url,
      latencyMs: elapsed(),
      summary: "Clean page ready",
      title: cached.title,
      markdown: cached.markdown.slice(0, 12_000),
      links: cached.links.slice(0, 20),
      cards: [],
      sources: [hostOf(url)],
    };
  }
  let html = "";
  let status = 0;
  try {
    const up = await fetchWithTlsImpersonation(url, 10_000);
    html = up.html;
    status = up.status;
  } catch {
    status = 503;
  }

  let title = "";
  let markdown = "";
  let links: string[] = [];

  const isChallenge =
    !html ||
    status >= 400 ||
    isAntiBotChallenge(html, status) ||
    isAwsWafChallenge(html, status);

  if (!isChallenge) {
    const md = fastHtmlToMarkdown(html, url, { retainImages: "none" });
    title = md.title;
    markdown = md.markdown;
    links = md.links;
  }

  // Escalate to stealth / sandbox pipeline when blocked by AWS WAF / Cloudflare or when plain HTML has no readable body
  if (!markdown.trim()) {
    try {
      const escalated = await escalateToSandboxOrBrowser(url, {
        retainImages: "none",
        timeoutMs: 12_000,
        browser: true,
        browserBudgetMs: 12_000,
      });
      if (
        escalated &&
        escalated.markdown?.trim() &&
        !isAwsWafChallenge(escalated.markdown) &&
        !isAntiBotChallenge(escalated.markdown, 200)
      ) {
        title = escalated.title || url;
        markdown = escalated.markdown;
        links = escalated.links ?? [];
        status = 200;
      }
    } catch {
      // fall through to Jina Reader / local stealth fallback below
    }
  }

  // Fast Jina Reader fallback for JS/WAF-challenged pages (e.g. Booking.com AWS WAF HTTP 202 Share links)
  if (!markdown.trim()) {
    try {
      const headers: Record<string, string> = {
        Accept: "text/plain",
        "User-Agent": "webcrawl-demo/1.0",
      };
      if (process.env.JINA_API_KEY) {
        headers.Authorization = `Bearer ${process.env.JINA_API_KEY}`;
      }
      const jinaRes = await fetch(`https://r.jina.ai/${url}`, {
        headers,
        signal: AbortSignal.timeout(12_000),
      });
      if (jinaRes.ok) {
        const raw = await jinaRes.text();
        const titleMatch = raw.match(/^Title:\s*(.+)$/m);
        const marker = "Markdown Content:\n";
        const idx = raw.indexOf(marker);
        const body = (idx >= 0 ? raw.slice(idx + marker.length) : raw)
          .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (
          body.length > 80 &&
          !isAwsWafChallenge(body) &&
          !isAntiBotChallenge(body, 200)
        ) {
          title = titleMatch?.[1]?.trim() || hostOf(url);
          markdown = body;
          status = 200;
        }
      }
    } catch {
      // fall through to honest demo error below
    }
  }

  if (!markdown.trim()) {
    return {
      success: false,
      status: 502,
      error: "That page didn't load in the demo. Sign up to unlock full access on tougher sites.",
    };
  }

  setCachedPage(url, "none", {
    title,
    markdown,
    links,
    statusCode: status,
    contentHash: sha256(markdown),
  });
  return {
    success: true,
    mode,
    url,
    latencyMs: elapsed(),
    summary: "Clean page ready",
    title,
    markdown: markdown.slice(0, 12_000),
    links: links.slice(0, 20),
    cards: [],
    sources: [hostOf(url)],
  };
}
