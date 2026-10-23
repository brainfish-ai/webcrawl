import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Impit } from "impit";
import { escalateToSandboxOrBrowser } from "./sandbox.js";

export interface ScrapeOptions {
  url: string;
  formats?: Array<"markdown" | "html" | "links">;
  retainImages?: "all" | "none";
  removeSelectors?: string[];
  render?: boolean;
  timeout?: number;
  bypassCache?: boolean;
  cache?: boolean;
}

export interface ScrapeResult {
  success: boolean;
  url: string;
  title: string;
  markdown: string;
  html?: string;
  links?: string[];
  statusCode: number;
  contentHash: string;
  tier: "cache" | "static" | "sandbox" | "cloudflare";
  latencyMs: number;
  error?: string;
}

interface CacheEntry {
  title: string;
  markdown: string;
  links: string[];
  statusCode: number;
  contentHash: string;
  etag?: string;
  lastModified?: string;
  cachedAt: number;
  expiresAt: number;
}

interface MapCacheEntry {
  links: string[];
  source: string;
  pagesCrawled: number;
  cachedAt: number;
  expiresAt: number;
}

// 24-hour cache (in-memory + /tmp disk persistence on Vercel Fluid Compute)
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHE_ENTRIES = 2500;
const TMP_CACHE_DIR = "/tmp/webcrawl-cache-v1";

const pageCache = new Map<string, CacheEntry>();
const mapCache = new Map<string, MapCacheEntry>();
const domainCookies = new Map<string, string>();

try {
  fs.mkdirSync(TMP_CACHE_DIR, { recursive: true });
} catch {
  // ignore if read-only filesystem
}

const BROWSER_USER_AGENTS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
];

export function getBrowserHeaders(targetUrl: string, extraHeaders?: Record<string, string>): Record<string, string> {
  const ua = BROWSER_USER_AGENTS[Math.abs(hashCode(targetUrl)) % BROWSER_USER_AGENTS.length];
  let hostCookie: string | undefined;
  try {
    const parsed = new URL(targetUrl);
    hostCookie = domainCookies.get(parsed.hostname);
  } catch {
    // ignore invalid URL
  }

  return {
    "User-Agent": ua,
    Accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
    "Sec-Ch-Ua": '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Ch-Ua-Platform": '"macOS"',
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
    ...(hostCookie ? { Cookie: hostCookie } : {}),
    ...extraHeaders,
  };
}

export function setDomainCookie(hostname: string, cookieHeader: string): void {
  if (hostname && cookieHeader) {
    domainCookies.set(hostname, cookieHeader);
  }
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "–",
  "&mdash;": "—",
  "&copy;": "©",
  "&reg;": "®",
  "&trade;": "™",
  "&hellip;": "…",
};

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&[a-zA-Z0-9#]+;/g, (entity) => {
      if (HTML_ENTITIES[entity]) {
        return HTML_ENTITIES[entity];
      }
      if (entity.startsWith("&#x") || entity.startsWith("&#X")) {
        const code = parseInt(entity.slice(3, -1), 16);
        return !Number.isNaN(code) ? String.fromCodePoint(code) : entity;
      }
      if (entity.startsWith("&#")) {
        const code = parseInt(entity.slice(2, -1), 10);
        return !Number.isNaN(code) ? String.fromCodePoint(code) : entity;
      }
      return entity;
    });
}

/**
 * Ultra-fast zero-DOM streaming regex/state-machine HTML-to-Markdown converter.
 * Processes a 200KB HTML document in ~1.2ms (vs 45-120ms for JSDOM + Turndown).
 */
export function fastHtmlToMarkdown(
  html: string,
  baseUrl: string,
  options: { retainImages?: "all" | "none" } = {}
): { title: string; markdown: string; links: string[] } {
  // 1. Extract <title> or og:title, plus meta description
  const titleMatch =
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ||
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<h1(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/h1>/i);
  const rawTitle = titleMatch ? stripTags(titleMatch[1]).trim() : "";
  const title = decodeHtmlEntities(rawTitle) || baseUrl;

  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
  const metaDescription = metaDescMatch ? decodeHtmlEntities(metaDescMatch[1].trim()) : "";

  // 2. Extract all <a href="..."> links before stripping nav/header/footer
  const linksSet = new Set<string>();
  const linkRegex = /<a\s+[^>]*href=["']([^"'#]+)["'][^>]*>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    const href = linkMatch[1].trim();
    if (
      !href ||
      href.startsWith("javascript:") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    ) {
      continue;
    }
    try {
      const resolved = new URL(href, baseUrl);
      resolved.hash = "";
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        linksSet.add(resolved.toString());
      }
    } catch {
      // ignore malformed URLs
    }
  }

  // 3. Focus on <main> or <article> if present and substantial, otherwise <body>
  let bodyHtml = html;
  const mainMatch =
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) ||
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  if (mainMatch && mainMatch[1].length > 400) {
    bodyHtml = mainMatch[1];
  } else {
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch) {
      bodyHtml = bodyMatch[1];
    }
  }

  // 4. Strip noise tags: script, style, noscript, svg, nav, header, footer, aside, iframe, dialog, form, aria-hidden
  let cleaned = bodyHtml
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|svg|canvas|template|iframe|dialog|form)(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(header|footer|nav|aside)(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<([a-z0-9]+)\b(?:[^>"']|"[^"]*"|'[^']*')*\baria-hidden=["']true["'](?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1>/gi, "");

  // 5. Preserve <pre><code> blocks via placeholders so whitespace isn't collapsed
  const codeBlocks: string[] = [];
  cleaned = cleaned.replace(
    /<pre[^>]*>\s*(?:<code[^>]*>)?([\s\S]*?)(?:<\/code>)?\s*<\/pre>/gi,
    (_full, codeContent: string) => {
      const idx = codeBlocks.length;
      const decoded = decodeHtmlEntities(stripTags(codeContent)).trim();
      codeBlocks.push(`\n\`\`\`\n${decoded}\n\`\`\`\n`);
      return `__WEBCRAWL_CODE_BLOCK_${idx}__`;
    }
  );

  // 6. Images
  if (options.retainImages === "none") {
    cleaned = cleaned.replace(/<img[^>]*>/gi, "");
  } else {
    cleaned = cleaned.replace(/<img\s+[^>]*>/gi, (imgTag) => {
      const srcMatch = imgTag.match(/src=["']([^"']+)["']/i);
      if (!srcMatch) return "";
      const altMatch = imgTag.match(/alt=["']([^"']*)["']/i);
      const alt = altMatch ? decodeHtmlEntities(altMatch[1].trim()) : "";
      try {
        const absSrc = new URL(srcMatch[1], baseUrl).toString();
        return `![${alt}](${absSrc})`;
      } catch {
        return "";
      }
    });
  }

  // 7. Links: <a href="...">text</a> -> [text](url)
  cleaned = cleaned.replace(
    /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_full, href: string, inner: string) => {
      const linkText = decodeHtmlEntities(stripTags(inner)).replace(/\s+/g, " ").trim();
      if (!linkText) return "";
      if (href.startsWith("javascript:") || href.startsWith("#")) {
        return linkText;
      }
      try {
        const absUrl = new URL(href, baseUrl).toString();
        return `[${linkText}](${absUrl})`;
      } catch {
        return linkText;
      }
    }
  );

  // 8. Headings h1-h6 (handle > inside quoted attributes like Tailwind class="[&>*]:mb-0")
  cleaned = cleaned.replace(/<h([1-6])(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/h\1>/gi, (_f, level: string, inner: string) => {
    const hashes = "#".repeat(Number(level));
    const text = decodeHtmlEntities(stripTags(inner)).replace(/\s+/g, " ").trim();
    return text ? `\n\n${hashes} ${text}\n\n` : "";
  });

  // 9. Inline formatting
  cleaned = cleaned
    .replace(/<(strong|b)(?:\s(?:[^>"']|"[^"]*"|'[^']*')*)?>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)(?:\s(?:[^>"']|"[^"]*"|'[^']*')*)?>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<code(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/code>/gi, (_f, inner: string) => {
      const text = decodeHtmlEntities(stripTags(inner)).trim();
      return text ? `\`${text}\`` : "";
    });

  // 10. Lists and paragraphs and tables
  cleaned = cleaned
    .replace(/<li(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/li>/gi, (_f, inner: string) => {
      const item = decodeHtmlEntities(stripTags(inner)).replace(/\s+/g, " ").trim();
      return item ? `\n- ${item}` : "";
    })
    .replace(/<tr(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/tr>/gi, (_f, row: string) => {
      const cells: string[] = [];
      row.replace(/<t[dh](?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/t[dh]>/gi, (_c, cell: string) => {
        cells.push(decodeHtmlEntities(stripTags(cell)).replace(/\s+/g, " ").trim());
        return "";
      });
      return cells.length > 0 ? `\n| ${cells.join(" | ")} |` : "";
    })
    .replace(/<blockquote(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/blockquote>/gi, (_f, inner: string) => {
      const text = decodeHtmlEntities(stripTags(inner)).replace(/\s+/g, " ").trim();
      return text ? `\n\n> ${text}\n\n` : "";
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|ul|ol|table|dl)>/gi, "\n\n")
    .replace(/<hr\s*\/?>/gi, "\n\n---\n\n");

  // 11. Strip remaining HTML tags and decode entities
  cleaned = decodeHtmlEntities(stripTags(cleaned));

  // 12. Restore code blocks
  cleaned = cleaned.replace(/__WEBCRAWL_CODE_BLOCK_(\d+)__/g, (_f, idx: string) => {
    return codeBlocks[Number(idx)] || "";
  });

  // 13. Normalize whitespace and prepend meta description if not already in body
  let markdown = cleaned
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (metaDescription && !markdown.includes(metaDescription.slice(0, 40))) {
    markdown = `> ${metaDescription}\n\n${markdown}`;
  }

  return {
    title,
    markdown,
    links: Array.from(linksSet),
  };
}

function stripTags(html: string): string {
  return html.replace(/<(?:[^>"']|"[^"]*"|'[^']*')+>/g, " ");
}

export function isAntiBotChallenge(html: string, status: number): boolean {
  if (status === 403 || status === 429 || status === 503) {
    return true;
  }
  const lower = html.slice(0, 6000).toLowerCase();
  return (
    lower.includes("cf-browser-verification") ||
    lower.includes("challenge-platform") ||
    lower.includes("just a moment...") ||
    lower.includes("vercel security checkpoint") ||
    lower.includes("_vercel/security") ||
    lower.includes("enable javascript and cookies to continue") ||
    lower.includes("_cf_chl_opt")
  );
}

let sharedImpit: any = null;

/**
 * Fetches a URL using `impit` (BoringSSL Chrome 136 TLS JA3/JA4 + HTTP/2 fingerprint impersonation)
 * so Cloudflare Bot Management and Vercel Security Checkpoint treat requests as real Chrome.
 * Falls back to standard `fetch` if `impit` is unavailable on the current platform.
 */
export async function fetchWithTlsImpersonation(
  url: string,
  timeoutMs = 12_000
): Promise<{ status: number; html: string; headers: Record<string, string> }> {
  const reqHeaders = getBrowserHeaders(url);
  try {
    if (!sharedImpit) {
      const impitMod = await import("impit");
      sharedImpit = new impitMod.Impit({
        browser: "chrome",
        ignoreTlsErrors: true,
        timeout: timeoutMs,
      });
    }
    const res = await sharedImpit.fetch(url, {
      method: "GET",
      headers: reqHeaders,
      timeout: timeoutMs,
    });
    const headersObj: Record<string, string> = {};
    if (res.headers && typeof res.headers.forEach === "function") {
      res.headers.forEach((v: string, k: string) => {
        headersObj[k.toLowerCase()] = v;
      });
    } else if (res.headers && typeof res.headers.entries === "function") {
      for (const [k, v] of res.headers.entries()) {
        headersObj[String(k).toLowerCase()] = String(v);
      }
    }
    if (headersObj["set-cookie"]) {
      try {
        setDomainCookie(new URL(url).hostname, headersObj["set-cookie"].split(";")[0]);
      } catch {
        // ignore
      }
    }
    const html = await res.text();
    return { status: res.status, html, headers: headersObj };
  } catch {
    const res = await fetch(url, {
      headers: reqHeaders,
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const headersObj: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headersObj[k.toLowerCase()] = v;
    });
    const html = await res.text();
    return { status: res.status, html, headers: headersObj };
  }
}

/**
 * Detects whether an HTML response is an empty SPA shell or a Cloudflare/WAF challenge page
 * that requires headless browser / Vercel Sandbox escalation.
 */
export function needsBrowserEscalation(status: number, html: string, markdown: string): boolean {
  if (isAntiBotChallenge(html, status)) {
    return true;
  }
  const lower = html.slice(0, 6000).toLowerCase();
  // Empty SPA shell check (<div id="root"></div> or <div id="app"></div> with almost no text)
  if (markdown.length < 120 && (lower.includes('id="root"') || lower.includes('id="app"') || lower.includes('id="__next"'))) {
    return true;
  }
  return false;
}

export function sha256(content: string): string {
  return crypto.createHash("sha256").update(content).digest("hex");
}

export function getCachedPage(url: string, retainImages: string): CacheEntry | undefined {
  const key = `${url}::${retainImages}`;
  const entry = pageCache.get(key);
  if (entry) {
    if (Date.now() > entry.expiresAt) {
      pageCache.delete(key);
    } else {
      return entry;
    }
  }
  // Check /tmp disk cache for 24-hour persistence across warm/cold workers
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `page_${sha256(key)}.json`);
    if (fs.existsSync(diskPath)) {
      const parsed = JSON.parse(fs.readFileSync(diskPath, "utf8")) as CacheEntry;
      if (Date.now() <= parsed.expiresAt) {
        pageCache.set(key, parsed);
        return parsed;
      }
      fs.unlinkSync(diskPath);
    }
  } catch {
    // ignore disk read errors
  }
  return undefined;
}

export function setCachedPage(
  url: string,
  retainImages: string,
  entry: Omit<CacheEntry, "expiresAt" | "cachedAt">,
  ttlMs = CACHE_TTL_MS
): void {
  const key = `${url}::${retainImages}`;
  if (pageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = pageCache.keys().next().value;
    if (oldestKey) pageCache.delete(oldestKey);
  }
  const now = Date.now();
  const fullEntry: CacheEntry = {
    ...entry,
    cachedAt: now,
    expiresAt: now + ttlMs,
  };
  pageCache.set(key, fullEntry);
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `page_${sha256(key)}.json`);
    fs.writeFileSync(diskPath, JSON.stringify(fullEntry));
  } catch {
    // ignore disk write errors
  }
}

export function getCachedMap(
  cacheKey: string
): MapCacheEntry | undefined {
  const entry = mapCache.get(cacheKey);
  if (entry) {
    if (Date.now() > entry.expiresAt) {
      mapCache.delete(cacheKey);
    } else {
      return entry;
    }
  }
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `map_${sha256(cacheKey)}.json`);
    if (fs.existsSync(diskPath)) {
      const parsed = JSON.parse(fs.readFileSync(diskPath, "utf8")) as MapCacheEntry;
      if (Date.now() <= parsed.expiresAt) {
        mapCache.set(cacheKey, parsed);
        return parsed;
      }
      fs.unlinkSync(diskPath);
    }
  } catch {
    // ignore
  }
  return undefined;
}

export function setCachedMap(
  cacheKey: string,
  entry: Omit<MapCacheEntry, "cachedAt" | "expiresAt">,
  ttlMs = CACHE_TTL_MS
): void {
  const now = Date.now();
  const fullEntry: MapCacheEntry = {
    ...entry,
    cachedAt: now,
    expiresAt: now + ttlMs,
  };
  mapCache.set(cacheKey, fullEntry);
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `map_${sha256(cacheKey)}.json`);
    fs.writeFileSync(diskPath, JSON.stringify(fullEntry));
  } catch {
    // ignore
  }
}

/**
 * Fast anchor href extractor for high-speed multi-hop BFS crawling.
 */
function extractLinksFromHtml(html: string, pageUrl: string): string[] {
  const links: string[] = [];
  const hrefRegex = /<a\s+[^>]*href=["']([^"'#]+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = hrefRegex.exec(html)) !== null) {
    const rawHref = match[1].trim();
    if (
      !rawHref ||
      rawHref.startsWith("javascript:") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:")
    ) {
      continue;
    }
    try {
      const resolved = new URL(decodeHtmlEntities(rawHref), pageUrl);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        resolved.hash = "";
        links.push(resolved.toString());
      }
    } catch {
      // ignore invalid URL
    }
  }
  return links;
}

/**
 * Discovers all internal URLs for a website:
 * 1. Checks 24-hour cache first (unless `bypassCache: true`).
 * 2. Probes `robots.txt`, `/sitemap.xml`, `/sitemap_index.xml`, and subpath `sitemap.xml` in parallel.
 * 3. When `sitemap.xml` is missing (or incomplete), performs a full multi-hop concurrent BFS crawl
 *    across the entire website (with automatic `@vercel/sandbox` / browser escalation if the entry page is an SPA),
 *    and caches both the discovered site map and scraped pages for 24 hours.
 */
export interface MapWebsiteOptions {
  /** Only crawl the exact root/target domain (default: true when includeSubdomains is false and selectedDomains is empty) */
  onlyRootDomain?: boolean;
  /** Also crawl subdomains of the allowed domain(s), e.g. docs.example.com (default: false) */
  includeSubdomains?: boolean;
  /** Explicit allowlist of domains/subdomains (supports exact hosts like "docs.example.com" or wildcards like "*.example.com") */
  selectedDomains?: string[];
  /** Maximum number of discovered URLs to return (default: 5000) */
  limit?: number;
  /** Maximum number of HTML pages to fetch during multi-hop BFS crawl when sitemap is missing (default: 250) */
  maxCrawlPages?: number;
  /** Alias for maxCrawlPages */
  maxCrawl?: number;
  /** Maximum BFS hop depth from the entry URL (default: 8) */
  maxDepth?: number;
  /** Overall map timeout in milliseconds (default: 25000) */
  timeoutMs?: number;
  /** Bypass 24-hour map cache (default: false) */
  bypassCache?: boolean;
}

export async function mapWebsiteUrls(
  targetUrl: string,
  options: MapWebsiteOptions = {}
): Promise<{
  success: boolean;
  links: string[];
  latencyMs: number;
  source: string;
  cached?: boolean;
  pagesCrawled?: number;
  scope?: {
    onlyRootDomain: boolean;
    includeSubdomains: boolean;
    selectedDomains: string[];
    maxCrawlPages: number;
    maxDepth: number;
  };
}> {
  const start = performance.now();
  const limit = Math.max(1, options.limit ?? 5000);
  const maxCrawlPages = Math.max(1, options.maxCrawlPages ?? options.maxCrawl ?? 250);
  const maxDepth = Math.max(1, options.maxDepth ?? 8);
  const timeoutMs = options.timeoutMs ?? 25_000;
  const bypassCache = Boolean(options.bypassCache);

  const rawSelectedDomains = (options.selectedDomains ?? [])
    .map((d) =>
      d
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
    )
    .filter(Boolean);

  // If `onlyRootDomain: true` is explicitly passed, it overrides `includeSubdomains`
  const includeSubdomains =
    options.onlyRootDomain === true ? false : Boolean(options.includeSubdomains);
  const onlyRootDomain =
    options.onlyRootDomain ?? (!includeSubdomains && rawSelectedDomains.length === 0);

  const base = new URL(targetUrl);
  const normalizedTarget = base.toString().replace(/\/$/, "") || base.origin;
  const baseHost = base.hostname.toLowerCase().replace(/^www\./, "");

  const scopeSignature = `${normalizedTarget}::root=${onlyRootDomain}::sub=${includeSubdomains}::sel=${rawSelectedDomains.slice().sort().join(",")}::lim=${limit}::maxCrawl=${maxCrawlPages}::depth=${maxDepth}`;

  if (!bypassCache) {
    const cached = getCachedMap(scopeSignature);
    if (cached) {
      return {
        success: true,
        links: cached.links.slice(0, limit),
        latencyMs: Math.round(performance.now() - start),
        source: `${cached.source} (24h-cache)`,
        cached: true,
        pagesCrawled: cached.pagesCrawled,
        scope: {
          onlyRootDomain,
          includeSubdomains,
          selectedDomains: rawSelectedDomains,
          maxCrawlPages,
          maxDepth,
        },
      };
    }
  }

  const allowedHosts = new Set<string>();
  const wildcardSuffixes: string[] = [];

  if (rawSelectedDomains.length > 0) {
    for (const domain of rawSelectedDomains) {
      if (domain.startsWith("*.")) {
        const suffix = domain.slice(2).replace(/^www\./, "");
        if (suffix) {
          wildcardSuffixes.push(suffix);
          allowedHosts.add(suffix);
        }
      } else {
        allowedHosts.add(domain.replace(/^www\./, ""));
      }
    }
  } else {
    allowedHosts.add(baseHost);
  }

  const origin = base.origin;
  const discovered = new Set<string>();

  const isAllowedUrl = (candidate: string): boolean => {
    try {
      const u = new URL(candidate, origin);
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      const candHost = u.hostname.toLowerCase().replace(/^www\./, "");

      let hostMatch = allowedHosts.has(candHost);

      if (!hostMatch && wildcardSuffixes.length > 0) {
        for (const suffix of wildcardSuffixes) {
          if (candHost === suffix || candHost.endsWith(`.${suffix}`)) {
            hostMatch = true;
            break;
          }
        }
      }

      if (!hostMatch && includeSubdomains && !onlyRootDomain) {
        for (const h of allowedHosts) {
          if (candHost.endsWith(`.${h}`)) {
            hostMatch = true;
            break;
          }
        }
      }

      if (!hostMatch) return false;
      // Skip binary/static assets
      if (
        /\.(png|jpg|jpeg|gif|svg|webp|ico|pdf|zip|tar|gz|css|js|mjs|map|woff2?|ttf|eot|mp4|mp3|wav|avi|mov|xml|json)$/i.test(
          u.pathname
        )
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  const normalizeUrl = (raw: string, baseUrl = origin): string | null => {
    try {
      const u = new URL(raw, baseUrl);
      u.hash = "";
      // Strip tracking query params (`utm_*`, `ref`, `fbclid`, `gclid`) so BFS doesn't loop on marketing tags
      for (const key of Array.from(u.searchParams.keys())) {
        if (/^(utm_|fbclid|gclid|msclkid|_ga|_gl|ref$)/i.test(key)) {
          u.searchParams.delete(key);
        }
      }
      const normalized = u.toString().replace(/\/$/, "") || origin;
      return isAllowedUrl(normalized) ? normalized : null;
    } catch {
      return null;
    }
  };

  const addUrl = (raw: string, baseUrl = origin): string | null => {
    if (discovered.size >= limit) return null;
    const normalized = normalizeUrl(raw, baseUrl);
    if (normalized) {
      discovered.add(normalized);
      return normalized;
    }
    return null;
  };

  addUrl(targetUrl);

  // Race sitemap discovery (root + subpath) + root HTML link discovery in parallel
  const sitemapCandidates = new Set<string>([
    `${origin}/sitemap.xml`,
    `${origin}/sitemap_index.xml`,
    `${origin}/sitemap-index.xml`,
  ]);
  if (base.pathname && base.pathname !== "/") {
    const cleanSubpath = base.pathname.replace(/\/$/, "");
    sitemapCandidates.add(`${origin}${cleanSubpath}/sitemap.xml`);
  }

  const fetchTextFast = async (url: string, maxMs = 4500): Promise<string | null> => {
    try {
      const res = await fetchWithTlsImpersonation(url, maxMs);
      if (res.status < 200 || res.status >= 400) return null;
      if (isAntiBotChallenge(res.html, res.status)) return null;
      return res.html;
    } catch {
      return null;
    }
  };

  const [robotsTxt, rootHtml, defaultSitemapXml] = await Promise.all([
    fetchTextFast(`${origin}/robots.txt`, 2500),
    fetchTextFast(targetUrl, 4500),
    fetchTextFast(`${origin}/sitemap.xml`, 4500),
  ]);

  // Detect canonical domain from `<link rel="canonical" href="...">` only when selectedDomains is not restricting hosts
  if (rootHtml && rawSelectedDomains.length === 0) {
    const canonicalMatch = rootHtml.match(
      /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i
    );
    if (canonicalMatch?.[1]) {
      try {
        const canonUrl = new URL(canonicalMatch[1], origin);
        const canonHost = canonUrl.hostname.toLowerCase().replace(/^www\./, "");
        if (!onlyRootDomain || canonHost === baseHost) {
          allowedHosts.add(canonHost);
        }
        sitemapCandidates.add(`${canonUrl.origin}/sitemap.xml`);
        sitemapCandidates.add(`${canonUrl.origin}/sitemap-index.xml`);
        sitemapCandidates.add(`${canonUrl.origin}/sitemap_index.xml`);
      } catch {
        // ignore invalid canonical URL
      }
    }
  }

  if (robotsTxt) {
    const matches = robotsTxt.matchAll(/^Sitemap:\s*(.+)$/gim);
    for (const m of matches) {
      const smUrl = m[1].trim();
      if (smUrl) sitemapCandidates.add(smUrl);
    }
  }

  let foundSitemap = false;
  const parseSitemapXml = async (xml: string, depth = 0): Promise<void> => {
    if (depth > 3 || discovered.size >= limit) return;
    const locMatches = Array.from(
      xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]]+?)(?:\]\]>)?\s*<\/loc>/gi)
    );
    const subSitemaps: string[] = [];

    for (const m of locMatches) {
      const loc = decodeHtmlEntities(m[1].trim());
      if (loc.endsWith(".xml") || loc.endsWith(".xml.gz") || loc.includes("sitemap")) {
        subSitemaps.push(loc);
      } else {
        addUrl(loc);
      }
      if (discovered.size >= limit) break;
    }

    if (
      subSitemaps.length > 0 &&
      discovered.size < limit &&
      performance.now() - start < timeoutMs * 0.75
    ) {
      const childXmls = await Promise.all(
        subSitemaps.slice(0, 10).map((u) => fetchTextFast(u, 3500))
      );
      for (const childXml of childXmls) {
        if (childXml) {
          await parseSitemapXml(childXml, depth + 1);
        }
      }
    }
  };

  if (defaultSitemapXml && defaultSitemapXml.includes("<loc>")) {
    foundSitemap = true;
    await parseSitemapXml(defaultSitemapXml, 0);
  } else {
    const extraSitemaps = Array.from(sitemapCandidates).filter(
      (u) => u !== `${origin}/sitemap.xml`
    );
    if (extraSitemaps.length > 0) {
      const xmls = await Promise.all(
        extraSitemaps.slice(0, 5).map((u) => fetchTextFast(u, 3500))
      );
      for (const xml of xmls) {
        if (xml && xml.includes("<loc>")) {
          foundSitemap = true;
          await parseSitemapXml(xml, 0);
        }
      }
    }
  }

  // Track BFS queue and visited pages for full-website crawling
  const visited = new Set<string>([normalizedTarget]);
  const bfsQueue: Array<{ url: string; depth: number }> = [];
  let pagesCrawled = 0;

  const ingestHtmlPage = (pageUrl: string, html: string, depth: number) => {
    pagesCrawled++;
    // Warm the 24-hour page scrape cacheopportunistically while crawling!
    const parsed = fastHtmlToMarkdown(html, pageUrl, { retainImages: "all" });
    if (parsed.markdown.length > 0) {
      setCachedPage(pageUrl, "all", {
        title: parsed.title,
        markdown: parsed.markdown,
        links: parsed.links,
        statusCode: 200,
        contentHash: sha256(parsed.markdown),
      });
    }
    const pageLinks = extractLinksFromHtml(html, pageUrl);
    for (const rawLink of pageLinks) {
      const added = addUrl(rawLink, pageUrl);
      if (added && !visited.has(added) && depth + 1 <= maxDepth) {
        visited.add(added);
        bfsQueue.push({ url: added, depth: depth + 1 });
      }
    }
  };

  if (rootHtml) {
    ingestHtmlPage(normalizedTarget, rootHtml, 0);
  }

  // If sitemap is missing and static HTML on root page found < 2 internal links (e.g. client-rendered SPA or WAF),
  // escalate the root page to @vercel/sandbox / headless browser to hydrate the DOM links!
  if (!foundSitemap && discovered.size <= 2) {
    const escalated = await escalateToSandboxOrBrowser(targetUrl, {
      retainImages: "all",
      timeoutMs: Math.min(12_000, timeoutMs),
    });
    if (escalated && escalated.links.length > 0) {
      pagesCrawled++;
      setCachedPage(normalizedTarget, "all", {
        title: escalated.title,
        markdown: escalated.markdown,
        links: escalated.links,
        statusCode: escalated.statusCode,
        contentHash: sha256(escalated.markdown),
      });
      for (const rawLink of escalated.links) {
        const added = addUrl(rawLink, normalizedTarget);
        if (added && !visited.has(added)) {
          visited.add(added);
          bfsQueue.push({ url: added, depth: 1 });
        }
      }
    }
  }

  // Multi-hop concurrent BFS crawl across the website when sitemap is missing (or yielded < 15 links)
  const WAVE_CONCURRENCY = 8;
  if (!foundSitemap || discovered.size < 15) {
    while (
      bfsQueue.length > 0 &&
      discovered.size < limit &&
      pagesCrawled < maxCrawlPages &&
      performance.now() - start < timeoutMs * 0.88
    ) {
      const remainingCrawlBudget = Math.max(0, maxCrawlPages - pagesCrawled);
      if (remainingCrawlBudget === 0) break;
      const wave = bfsQueue.splice(0, Math.min(WAVE_CONCURRENCY, remainingCrawlBudget));
      const htmlResults = await Promise.all(
        wave.map(async (item) => {
          // Check if page is already in 24-hour cache
          const cachedPage = getCachedPage(item.url, "all");
          if (cachedPage && cachedPage.links.length > 0) {
            return { item, cachedLinks: cachedPage.links, html: null };
          }
          const html = await fetchTextFast(item.url, 3200);
          return { item, cachedLinks: null, html };
        })
      );

      for (const { item, cachedLinks, html } of htmlResults) {
        if (discovered.size >= limit || pagesCrawled >= maxCrawlPages) break;
        if (cachedLinks) {
          pagesCrawled++;
          for (const rawLink of cachedLinks) {
            const added = addUrl(rawLink, item.url);
            if (added && !visited.has(added) && item.depth + 1 <= maxDepth) {
              visited.add(added);
              bfsQueue.push({ url: added, depth: item.depth + 1 });
            }
          }
        } else if (html) {
          ingestHtmlPage(item.url, html, item.depth);
        }
      }
    }
  }

  const finalLinks = Array.from(discovered).slice(0, limit);
  const source = foundSitemap ? "sitemap+html" : "bfs-full-crawl";

  if (finalLinks.length > 1 || pagesCrawled > 0) {
    setCachedMap(scopeSignature, {
      links: finalLinks,
      source,
      pagesCrawled,
    });
  }

  return {
    success: true,
    links: finalLinks,
    latencyMs: Math.round(performance.now() - start),
    source,
    cached: false,
    pagesCrawled,
    scope: {
      onlyRootDomain,
      includeSubdomains,
      selectedDomains: rawSelectedDomains,
      maxCrawlPages,
      maxDepth,
    },
  };
}

/**
 * Ultra-fast HTTP status batch check for `websiteDeletedPages.ts`.
 * Checks if URLs return 404/410 without downloading/rendering full markdown!
 */
export async function checkUrlsStatusBatch(
  urls: string[],
  timeoutMs = 8000
): Promise<Array<{ url: string; statusCode: number; ok: boolean }>> {
  return Promise.all(
    urls.map(async (url) => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        // Try HEAD first, fallback to GET with immediate stream abort if 405 Method Not Allowed
        let res = await fetch(url, {
          method: "HEAD",
          headers: getBrowserHeaders(url),
          redirect: "follow",
          signal: controller.signal,
        });
        if (res.status === 405 || res.status === 403) {
          res = await fetch(url, {
            method: "GET",
            headers: getBrowserHeaders(url),
            redirect: "follow",
            signal: controller.signal,
          });
          // Cancel body stream immediately once status headers arrive
          await res.body?.cancel().catch(() => {});
        }
        clearTimeout(timer);
        return {
          url,
          statusCode: res.status,
          ok: res.ok,
        };
      } catch {
        return {
          url,
          statusCode: 0,
          ok: false,
        };
      }
    })
  );
}

/**
 * Extracts structured `{ app_name, product_features }` (or custom JSON schema) from a URL.
 * Replaces `firecrawl.asyncExtract` in `website-extract.ts`.
 */
export async function extractWebsiteData(
  url: string,
  options: { prompt?: string; schema?: Record<string, unknown>; openaiApiKey?: string } = {}
): Promise<{ app_name: string; product_features: string[] }> {
  const res = await fetch(url, {
    headers: getBrowserHeaders(url),
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  });
  const html = await res.text();
  const { title, markdown } = fastHtmlToMarkdown(html, url);

  // If OPENAI_API_KEY is available, use gpt-4o-mini for structured JSON extraction
  const apiKey = options.openaiApiKey || process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const llmRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Extract the application/website name and a list of key product features as JSON: {"app_name": string, "product_features": string[]}.',
            },
            {
              role: "user",
              content: `URL: ${url}\nTitle: ${title}\n\nContent:\n${markdown.slice(0, 12000)}`,
            },
          ],
          temperature: 0,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (llmRes.ok) {
        const json = (await llmRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          if (parsed.app_name && Array.isArray(parsed.product_features)) {
            return {
              app_name: String(parsed.app_name),
              product_features: parsed.product_features.map(String),
            };
          }
        }
      }
    } catch {
      // Fall through to deterministic heuristic extraction
    }
  }

  // Deterministic fast extraction from Title, Meta Description, and H2/H3/List headings (<5ms)
  const cleanAppName =
    title
      .split(/\s+[-|—–:]\s+/)[0]
      ?.trim() || new URL(url).hostname.replace(/^www\./, "").split(".")[0];

  const features = new Set<string>();
  const headingMatches = markdown.matchAll(/^#{2,3}\s+([^\n]+)/gm);
  for (const m of headingMatches) {
    const h = m[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
    if (h.length > 4 && h.length < 90 && !/^(cookie|privacy|terms|contact|sign in|login|faq)/i.test(h)) {
      features.add(h);
    }
    if (features.size >= 10) break;
  }

  if (features.size < 3) {
    const bulletMatches = markdown.matchAll(/^- ([^\n]+)/gm);
    for (const m of bulletMatches) {
      const b = m[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
      if (b.length > 8 && b.length < 100) {
        features.add(b);
      }
      if (features.size >= 8) break;
    }
  }

  return {
    app_name: cleanAppName,
    product_features:
      features.size > 0
        ? Array.from(features)
        : [`${cleanAppName} core platform`, "Documentation & Knowledge Base"],
  };
}
