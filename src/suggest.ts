/**
 * Query autocomplete for the landing composer.
 *
 * DuckDuckGo `/ac` first (no key, fast), Google `suggestqueries` as fallback.
 * Short timeout, small in-memory cache, per-IP rate limit. Suggestions are plain
 * strings; the client highlights the typed prefix.
 */
import { checkDemoRateLimit } from "./demo.js";

export const SUGGEST_LIMITS = {
  rate: { max: 60, windowMs: 60_000 },
  timeoutMs: 1200,
  maxQueryLength: 100,
  maxItems: 8,
  cacheTtlMs: 10 * 60_000,
  cacheMax: 2000,
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SuggestDeps {
  fetchImpl?: FetchLike;
  now?: number;
}

const cache = new Map<string, { at: number; items: string[] }>();

export function resetSuggestCache(): void {
  cache.clear();
}

const clean = (q: string) => q.replace(/\s+/g, " ").trim();

function tidy(list: unknown, q: string): string[] {
  if (!Array.isArray(list)) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const s = typeof raw === "string" ? clean(raw) : "";
    const k = s.toLowerCase();
    // Drop the echo of what was typed and anything absurd.
    if (!s || s.length > 120 || seen.has(k) || k === q.toLowerCase()) {
      continue;
    }
    seen.add(k);
    out.push(s);
    if (out.length >= SUGGEST_LIMITS.maxItems) {
      break;
    }
  }
  return out;
}

async function getJson(fetchImpl: FetchLike, url: string): Promise<unknown> {
  const res = await fetchImpl(url, {
    signal: AbortSignal.timeout(SUGGEST_LIMITS.timeoutMs),
    headers: { accept: "application/json", "user-agent": "Mozilla/5.0 webcrawl-suggest" },
  });
  if (!res.ok) {
    throw new Error(`suggest upstream ${res.status}`);
  }
  return res.json();
}

/** `["q", ["s1", "s2", …], …]` is the shape both providers return. */
const second = (j: unknown) => (Array.isArray(j) ? j[1] : undefined);

export async function fetchSuggestions(
  rawQuery: string,
  opts: { lang?: string; country?: string } = {},
  deps: SuggestDeps = {}
): Promise<string[]> {
  const q = clean(rawQuery).slice(0, SUGGEST_LIMITS.maxQueryLength);
  if (q.length < 2) {
    return [];
  }
  const fetchImpl = deps.fetchImpl ?? (fetch as FetchLike);
  const now = deps.now ?? Date.now();
  const hl = (opts.lang || "en").slice(0, 5).toLowerCase();
  const gl = (opts.country || "").slice(0, 2).toLowerCase();
  const key = `${hl}|${gl}|${q.toLowerCase()}`;

  const hit = cache.get(key);
  if (hit && now - hit.at < SUGGEST_LIMITS.cacheTtlMs) {
    return hit.items;
  }

  const enc = encodeURIComponent(q);
  const providers = [
    `https://duckduckgo.com/ac/?q=${enc}&type=list${gl ? `&kl=${gl}-${hl}` : ""}`,
    `https://suggestqueries.google.com/complete/search?client=firefox&q=${enc}&hl=${hl}${gl ? `&gl=${gl}` : ""}`,
  ];

  let items: string[] = [];
  for (const url of providers) {
    try {
      items = tidy(second(await getJson(fetchImpl, url)), q);
      if (items.length > 0) {
        break;
      }
    } catch {
      // try the next provider
    }
  }

  if (cache.size >= SUGGEST_LIMITS.cacheMax) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  cache.set(key, { at: now, items });
  return items;
}

/** HTTP handler body for `GET /suggest?q=…`. */
export async function handleSuggest(
  params: URLSearchParams,
  clientIp: string,
  deps: SuggestDeps = {}
): Promise<Response> {
  const rl = checkDemoRateLimit(`ac:${clientIp}`, deps.now, SUGGEST_LIMITS.rate);
  if (!rl.allowed) {
    return Response.json(
      { suggestions: [] },
      { status: 429, headers: { "retry-after": String(rl.retryAfterSec) } }
    );
  }
  const suggestions = await fetchSuggestions(
    params.get("q") ?? "",
    { lang: params.get("hl") ?? undefined, country: params.get("gl") ?? undefined },
    deps
  );
  return Response.json(
    { suggestions },
    { headers: { "cache-control": "public, max-age=300, s-maxage=600" } }
  );
}
