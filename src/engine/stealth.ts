/**
 * Stealth mode: read pages a bot check refuses to plain HTTP clients.
 *
 * One real Chromium session (the interact browser: Vercel Sandbox in prod,
 * local Playwright in dev) opens the entry page, waits until the check clears,
 * then reads every requested URL with that cleared session. Raw documents
 * (robots.txt, sitemaps) are read with fetch() from inside the page so they
 * carry the same cookies, IP and TLS fingerprint as the browser.
 *
 * Never fabricates content: a page still showing a check comes back `blocked`.
 */
import { isAntiBotChallenge } from "./fetcher.js";

export interface StealthDoc {
  url: string;
  ok: boolean;
  status?: number | null;
  contentType?: string;
  body?: string;
  finalUrl?: string;
  title?: string;
  blocked?: boolean;
  error?: string;
}

export interface StealthResult {
  /** True when the entry page passed the bot check. */
  solved: boolean;
  entry: StealthDoc | null;
  docs: StealthDoc[];
  durationMs: number;
  error?: string;
}

export interface StealthItem {
  url: string;
  /** Read as a raw document (robots.txt, sitemap XML) instead of rendering it. */
  raw?: boolean;
}

/** True when a real browser can run here (sandbox in prod, local Playwright in dev). */
export async function stealthAvailable(): Promise<boolean> {
  if (process.env.WEBCRAWL_STEALTH === "false") return false;
  const { interactBrowserAvailable } = await import("../interact/driver.js");
  return interactBrowserAvailable();
}

/** True when this fetched document is a bot check, not the real content. */
export function isBlockedResponse(status: number | null | undefined, body: string): boolean {
  return isAntiBotChallenge(body ?? "", status ?? 200);
}

/**
 * Opens `entryUrl` in a real browser, waits for the bot check to clear, then
 * reads `items` in order through that session. One browser per call.
 */
export async function stealthFetch(
  entryUrl: string,
  items: StealthItem[],
  opts: { budgetMs?: number; solveMs?: number; followSitemaps?: number } = {}
): Promise<StealthResult> {
  const t0 = Date.now();
  if (!(await stealthAvailable())) {
    return { solved: false, entry: null, docs: [], durationMs: 0, error: "Stealth browser not configured" };
  }
  const { startBrowser, runBrowserStep, stopBrowser } = await import("../interact/driver.js");
  let handle: Awaited<ReturnType<typeof startBrowser>> | null = null;
  try {
    const budgetMs = opts.budgetMs ?? 90_000;
    handle = await startBrowser({ timeoutMs: Math.min(5 * 60_000, budgetMs + 90_000) });
    const res = await runBrowserStep(handle, {
      type: "fetchMany",
      entry: entryUrl,
      items: items.slice(0, 40),
      budgetMs,
      solveMs: opts.solveMs ?? 20_000,
      followSitemaps: opts.followSitemaps ?? 0,
    });
    if (!res.ok) {
      return { solved: false, entry: null, docs: [], durationMs: Date.now() - t0, error: res.error || "Stealth browser step failed" };
    }
    const value = (res.data?.value ?? {}) as { entry?: StealthDoc | null; docs?: StealthDoc[]; solved?: boolean };
    return {
      solved: Boolean(value.solved),
      entry: value.entry ?? null,
      docs: Array.isArray(value.docs) ? value.docs : [],
      durationMs: Date.now() - t0,
    };
  } catch (err) {
    return {
      solved: false,
      entry: null,
      docs: [],
      durationMs: Date.now() - t0,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (handle) await stopBrowser(handle).catch(() => {});
  }
}

/** Extracts `<loc>` entries from a sitemap or sitemap index. */
export function parseSitemapLocs(xml: string): { pages: string[]; sitemaps: string[] } {
  const pages: string[] = [];
  const sitemaps: string[] = [];
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  for (const m of xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]]+?)(?:\]\]>)?\s*<\/loc>/gi)) {
    const loc = m[1]
      .trim()
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'");
    if (isIndex || /\.xml(\.gz)?(\?|$)/i.test(loc)) sitemaps.push(loc);
    else pages.push(loc);
  }
  return { pages, sitemaps };
}

/** Sitemap URLs declared in robots.txt. */
export function sitemapsFromRobots(robots: string): string[] {
  return Array.from(robots.matchAll(/^\s*Sitemap:\s*(\S+)/gim)).map((m) => m[1].trim());
}

/**
 * Finds a blocked site's pages through one stealth session: robots.txt and the
 * usual sitemap paths, following robots-declared and child sitemaps in the same
 * session. Also returns the rendered entry page so its links count when there
 * is no sitemap.
 */
export async function stealthDiscover(
  entryUrl: string,
  opts: { budgetMs?: number; sitemapUrls?: string[] } = {}
): Promise<{
  solved: boolean;
  sitemapPages: string[];
  sitemapsRead: string[];
  entry: StealthDoc | null;
  durationMs: number;
  error?: string;
}> {
  const origin = new URL(entryUrl).origin;
  const first = await stealthFetch(
    entryUrl,
    [
      ...(opts.sitemapUrls ?? []).map((url) => ({ url, raw: true })),
      { url: `${origin}/robots.txt`, raw: true },
      { url: `${origin}/sitemap.xml`, raw: true },
      { url: `${origin}/sitemap_index.xml`, raw: true },
      { url: `${origin}/sitemap-index.xml`, raw: true },
    ],
    { budgetMs: opts.budgetMs ?? 75_000, followSitemaps: 12 }
  );
  const { pages, sitemapsRead } = collectSitemapPages(first.docs);
  return {
    solved: first.solved,
    sitemapPages: pages,
    sitemapsRead,
    entry: first.entry,
    durationMs: first.durationMs,
    ...(first.error ? { error: first.error } : {}),
  };
}

/** Page URLs from every readable sitemap among `docs` (robots.txt and blocked docs are skipped). */
export function collectSitemapPages(docs: StealthDoc[]): { pages: string[]; sitemapsRead: string[] } {
  const pages = new Set<string>();
  const sitemapsRead: string[] = [];
  for (const doc of docs) {
    if (!doc.ok || !doc.body || doc.blocked || (doc.status ?? 200) >= 400) continue;
    if (/\/robots\.txt(\?|$)/i.test(doc.url) || !doc.body.includes("<loc>")) continue;
    sitemapsRead.push(doc.url);
    for (const u of parseSitemapLocs(doc.body).pages) pages.add(u);
  }
  return { pages: Array.from(pages), sitemapsRead };
}
