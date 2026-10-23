import {
  decodeHtmlEntities,
  fastHtmlToMarkdown,
  fetchWithTlsImpersonation,
  getCachedPage,
  setCachedPage,
  sha256,
} from "./engine.js";

export interface SearchRequest {
  query: string;
  limit?: number;
  tbs?: string;
  lang?: string;
  country?: string;
  includeDomains?: string[];
  excludeDomains?: string[];
  scrapeOptions?: {
    formats?: Array<"markdown" | "links" | "html">;
    retainImages?: "all" | "none";
  };
}

export interface SearchResultItem {
  title: string;
  url: string;
  description: string;
  markdown?: string;
  links?: string[];
}

export interface SearchResponse {
  success: boolean;
  data: SearchResultItem[];
  provider: "brave" | "serper" | "ddg-edge";
  latencyMs: number;
}

const searchCache = new Map<string, { data: SearchResultItem[]; provider: "brave" | "serper" | "ddg-edge"; expiresAt: number }>();
const SEARCH_CACHE_TTL_MS = 3 * 60 * 1000;

/**
 * High-speed Web Search + Parallel Content Scraper (`/v1/search` & `/v2/search`).
 * Beats Firecrawl `/v2/search` latency by running edge SERP discovery + speculative parallel HTML-to-Markdown streaming.
 */
export async function searchWeb(req: SearchRequest): Promise<SearchResponse> {
  const start = performance.now();
  const limit = Math.min(Math.max(req.limit ?? 5, 1), 20);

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

  const cacheKey = JSON.stringify({
    q: effectiveQuery,
    limit,
    tbs: req.tbs,
    scrape: Boolean(req.scrapeOptions?.formats?.length),
  });

  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return {
      success: true,
      data: cached.data,
      provider: cached.provider,
      latencyMs: Math.round(performance.now() - start),
    };
  }

  let results: SearchResultItem[] = [];
  let provider: "brave" | "serper" | "ddg-edge" = "ddg-edge";

  // 1. Serper.dev (Google SERP in ~150ms) if SERPER_API_KEY is configured
  if (process.env.SERPER_API_KEY) {
    try {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "X-API-KEY": process.env.SERPER_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          q: effectiveQuery,
          num: limit,
          ...(req.country ? { gl: req.country } : {}),
          ...(req.lang ? { hl: req.lang } : {}),
          ...(req.tbs ? { tbs: req.tbs } : {}),
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          organic?: Array<{ title?: string; link?: string; snippet?: string }>;
        };
        if (json.organic?.length) {
          provider = "serper";
          results = json.organic.slice(0, limit).map((item) => ({
            title: item.title || "",
            url: item.link || "",
            description: item.snippet || "",
          }));
        }
      }
    } catch {
      // fall through
    }
  }

  // 2. Brave Search API (~180ms) if BRAVE_SEARCH_API_KEY is configured
  if (results.length === 0 && process.env.BRAVE_SEARCH_API_KEY) {
    try {
      const u = new URL("https://api.search.brave.com/res/v1/web/search");
      u.searchParams.set("q", effectiveQuery);
      u.searchParams.set("count", String(limit));
      const res = await fetch(u.toString(), {
        headers: {
          Accept: "application/json",
          "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY,
        },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          web?: { results?: Array<{ title?: string; url?: string; description?: string }> };
        };
        if (json.web?.results?.length) {
          provider = "brave";
          results = json.web.results.slice(0, limit).map((item) => ({
            title: item.title || "",
            url: item.url || "",
            description: item.description || "",
          }));
        }
      }
    } catch {
      // fall through
    }
  }

  // 3. Zero-key fast DuckDuckGo Lite / HTML SERP parser (works out-of-the-box with $0 API keys)
  if (results.length === 0) {
    provider = "ddg-edge";
    results = await fetchDuckDuckGoSerp(effectiveQuery, limit);
  }

  // 4. Optional parallel content scraping (when `scrapeOptions.formats` includes "markdown" or "links")
  const wantsMarkdown = req.scrapeOptions?.formats?.includes("markdown");
  const wantsLinks = req.scrapeOptions?.formats?.includes("links");

  if ((wantsMarkdown || wantsLinks) && results.length > 0) {
    const retainImages = req.scrapeOptions?.retainImages ?? "all";
    await Promise.all(
      results.map(async (item) => {
        if (!item.url) return;
        const cachedPage = getCachedPage(item.url, retainImages);
        if (cachedPage) {
          if (wantsMarkdown) item.markdown = cachedPage.markdown;
          if (wantsLinks) item.links = cachedPage.links;
          return;
        }
        try {
          const res = await fetchWithTlsImpersonation(item.url, 5500);
          if (res.status < 200 || res.status >= 400 || !res.html) return;
          const html = res.html;
          const parsed = fastHtmlToMarkdown(html, item.url, { retainImages });
          setCachedPage(item.url, retainImages, {
            title: parsed.title || item.title,
            markdown: parsed.markdown,
            links: parsed.links,
            statusCode: res.status,
            contentHash: sha256(parsed.markdown),
          });
          if (wantsMarkdown) item.markdown = parsed.markdown;
          if (wantsLinks) item.links = parsed.links;
        } catch {
          // Keep SERP snippet if individual page times out
        }
      })
    );
  }

  searchCache.set(cacheKey, {
    data: results,
    provider,
    expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
  });

  return {
    success: true,
    data: results,
    provider,
    latencyMs: Math.round(performance.now() - start),
  };
}

export async function fetchGoogleNewsSearchRss(
  query: string,
  limit: number
): Promise<SearchResultItem[]> {
  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query
    )}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetchWithTlsImpersonation(rssUrl, 4000);
    if (res.status !== 200 || !res.html.includes("<item>")) {
      return [];
    }
    const items: SearchResultItem[] = [];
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
        });
      }
    }
    return items;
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
      if (uddg) return decodeURIComponent(uddg);
    } catch {
      // ignore
    }
  }
  return cleaned;
}

async function fetchDuckDuckGoSerp(query: string, limit: number): Promise<SearchResultItem[]> {
  const seenUrls = new Set<string>();
  const items: SearchResultItem[] = [];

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
    });
  };

  // Run DuckDuckGo Lite (via Impit Chrome TLS impersonation) + Google News Search RSS in parallel
  const [liteRes, gnewsItems] = await Promise.all([
    fetchWithTlsImpersonation(
      `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`,
      4500
    ).catch(() => null),
    fetchGoogleNewsSearchRss(query, limit),
  ]);

  if (liteRes && liteRes.html) {
    const html: string = liteRes.html;
    // Match DDG Lite `<a ... class='result-link'>` (single or double quotes, any attribute order)
    const linkMatches: RegExpMatchArray[] = Array.from(
      html.matchAll(
        /<a\s+[^>]*href=["']([^"']+)["'][^>]*class=["']result-link["'][^>]*>([\s\S]*?)<\/a>|<a\s+[^>]*class=["']result-link["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
      )
    );
    const snippetMatches: RegExpMatchArray[] = Array.from(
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

  // Fallback to DuckDuckGo HTML endpoint with Impit if Lite returned fewer than limit
  if (items.length === 0) {
    try {
      const params = new URLSearchParams({ q: query });
      const res = await fetchWithTlsImpersonation(
        `https://html.duckduckgo.com/html/?${params.toString()}`,
        4500
      );
      const html: string = res.html;
      const linkMatches: RegExpMatchArray[] = Array.from(
        html.matchAll(
          /<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
        )
      );
      const snippetMatches: RegExpMatchArray[] = Array.from(
        html.matchAll(
          /<a[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi
        )
      );
      for (let i = 0; i < linkMatches.length && items.length < limit; i++) {
        addResult(linkMatches[i][2], linkMatches[i][1], snippetMatches[i]?.[1] || "");
      }
    } catch {
      // ignore
    }
  }

  // Enrich with Google News RSS search results if slots remain
  for (const newsItem of gnewsItems) {
    if (items.length >= limit) break;
    if (!seenUrls.has(newsItem.url)) {
      seenUrls.add(newsItem.url);
      items.push(newsItem);
    }
  }

  if (items.length > 0) {
    return items.slice(0, limit);
  }

  // Fallback for datacenter IPs rate-limited on HTML SERP: parallel HN Algolia + Wikipedia OpenSearch
  try {
    const [hnRes, wikiRes] = await Promise.all([
      fetch(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${limit}`,
        { signal: AbortSignal.timeout(3000) }
      ).catch(() => null),
      fetch(
        `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=${limit}&format=json`,
        { signal: AbortSignal.timeout(3000) }
      ).catch(() => null),
    ]);

    const combined: SearchResultItem[] = [];
    if (hnRes?.ok) {
      const hnJson = (await hnRes.json()) as {
        hits?: Array<{ title?: string; url?: string; story_text?: string }>;
      };
      for (const h of hnJson.hits || []) {
        if (h.url && h.title && combined.length < limit) {
          combined.push({
            title: h.title,
            url: h.url,
            description: h.story_text ? h.story_text.slice(0, 200) : h.title,
          });
        }
      }
    }
    if (wikiRes?.ok && combined.length < limit) {
      const wikiJson = (await wikiRes.json()) as [string, string[], string[], string[]];
      const titles = wikiJson[1] || [];
      const descs = wikiJson[2] || [];
      const urls = wikiJson[3] || [];
      for (let i = 0; i < urls.length && combined.length < limit; i++) {
        if (urls[i]) {
          combined.push({
            title: titles[i] || urls[i],
            url: urls[i],
            description: descs[i] || titles[i] || "",
          });
        }
      }
    }
    return combined;
  } catch {
    return [];
  }
}
