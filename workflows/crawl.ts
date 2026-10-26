/**
 * Durable crawl run.
 *
 *   map → page batches (parallel steps) → charge
 *
 * Each page is its own step, so a function timeout or crash resumes from the
 * last finished page instead of starting over. Pages stream span events so
 * the app can draw a live trace.
 */
import { getWritable, getWorkflowMetadata } from "workflow";
import type { CrawledPage } from "../src/engine/crawler.js";
import type { RunEvent, Span } from "../src/interact/spans.js";

export interface CrawlRunInput {
  url: string;
  maxPages: number;
  includeSubdomains?: boolean;
  onlyRootDomain?: boolean;
  includePaths?: string[];
  excludePaths?: string[];
  /** Sitemaps to read first when finding pages. */
  sitemapUrls?: string[];
  restrictToSubpath?: boolean;
  bypassCache?: boolean;
  extractStructured?: boolean;
  timeoutMs?: number;
  /** Retry bot-checked pages and sitemap discovery through a real browser (default: true). */
  stealth?: boolean;
  userId?: string | null;
  apiKeyId?: string | null;
}

export interface CrawlRunResult {
  success: boolean;
  rootUrl: string;
  pagesCount: number;
  failedPagesCount: number;
  cachedPagesCount: number;
  postgresHits: number;
  latencyMs: number;
  pages: CrawledPage[];
  error?: string;
  credits: { charged: number; baseCredits?: number; structuredDataCredits?: number; used?: number; remaining?: number; limit?: number };
}

/** Pages fetched in parallel per batch. */
const BATCH_SIZE = 5;
/** Hard ceiling; the API clamps sync calls to 25 and async calls to this. */
const MAX_CRAWL_PAGES = 1000;
/** Pages per stealth browser session, so one step stays inside its time limit. */
const STEALTH_CHUNK = 25;
/** Share of the first batch that must hit a bot check before the rest go straight to stealth. */
const BLOCKED_SHARE = 0.6;

/* --------------------------------- steps ---------------------------------- */

async function now(): Promise<number> {
  "use step";
  return Date.now();
}

async function emit(events: RunEvent[]) {
  "use step";
  const writer = getWritable<RunEvent>().getWriter();
  try {
    for (const e of events) await writer.write(e);
  } finally {
    writer.releaseLock();
  }
}

async function closeStream() {
  "use step";
  await getWritable<RunEvent>().close();
}

async function mapStep(input: CrawlRunInput, t0: number): Promise<{ links: string[]; span: Span; blocked: boolean }> {
  "use step";
  const { mapWebsiteUrls } = await import("../src/engine/crawler.js");
  const startMs = Date.now() - t0;
  const writer = getWritable<RunEvent>().getWriter();
  await writer.write({ type: "span", span: { id: "map", kind: "map", label: "Find pages", detail: input.url, status: "running", startMs } });
  let links: string[] = [];
  let error: string | undefined;
  let viaStealth = false;
  let blockedSite = false;
  try {
    const res = await mapWebsiteUrls(input.url, {
      limit: Math.max(input.maxPages * 3, 25),
      maxCrawlPages: input.maxPages,
      includeSubdomains: input.includeSubdomains,
      onlyRootDomain: input.onlyRootDomain,
      includePaths: input.includePaths,
      excludePaths: input.excludePaths,
      sitemapUrls: input.sitemapUrls,
      restrictToSubpath: input.restrictToSubpath,
      bypassCache: input.bypassCache,
      timeoutMs: Math.min(12_000, input.timeoutMs ?? 20_000),
      stealth: input.stealth !== false,
    });
    links = res.links.slice(0, input.maxPages);
    viaStealth = Boolean(res.stealth);
    blockedSite = Boolean(res.blocked);
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  // Fall back to the start URL so a crawl always reads at least one page.
  if (links.length === 0) links = [input.url];
  const span: Span = {
    id: "map",
    kind: "map",
    label: viaStealth ? "Find pages (stealth)" : "Find pages",
    detail: `${links.length} page${links.length === 1 ? "" : "s"}${blockedSite && !viaStealth ? " · site has a bot check" : ""}`,
    status: error ? "failed" : "ok",
    startMs,
    durationMs: Date.now() - t0 - startMs,
    ...(error ? { error } : {}),
  };
  await writer.write({ type: "span", span });
  writer.releaseLock();
  return { links, span, blocked: blockedSite };
}
mapStep.maxRetries = 2;

async function pageStep(
  url: string,
  index: number,
  t0: number,
  opts: { bypassCache?: boolean; extractStructured?: boolean }
): Promise<CrawledPage> {
  "use step";
  const { crawlPage } = await import("../src/engine/crawler.js");
  const id = `page-${index + 1}`;
  const startMs = Date.now() - t0;
  const writer = getWritable<RunEvent>().getWriter();
  await writer.write({ type: "span", span: { id, kind: "page", label: "Read page", detail: url, status: "running", startMs } });
  const page = await crawlPage(url, opts);
  const failed = page.markdown.length === 0;
  await writer.write({
    type: "span",
    span: {
      id,
      kind: "page",
      label: page.cached ? "Read page (saved copy)" : "Read page",
      detail: url,
      status: failed ? "failed" : "ok",
      startMs,
      durationMs: Date.now() - t0 - startMs,
      ...(failed ? { error: page.error || "No content" } : {}),
    },
  });
  writer.releaseLock();
  return page;
}
// Fetching a page is idempotent, so a crashed attempt can retry.
pageStep.maxRetries = 1;

async function chargeStep(input: {
  runId: string;
  userId?: string | null;
  apiKeyId?: string | null;
  url: string;
  pagesCount: number;
  extractStructured?: boolean;
  cacheHit: boolean;
  cacheLayer: "memory" | "postgres" | "miss";
  latencyMs: number;
  metadata: Record<string, unknown>;
}): Promise<CrawlRunResult["credits"]> {
  "use step";
  if (input.pagesCount === 0) return { charged: 0 };
  const { finalizeMeteredRequest } = await import("../src/billing/index.js");
  const { db } = await import("../src/db/index.js");
  const user = input.userId ? await db.getUserById(input.userId) : null;
  const meter = await finalizeMeteredRequest({
    auth: {
      authenticated: Boolean(user),
      isSystemKey: false,
      isAnonymousAllowed: !user,
      user: user ?? undefined,
      apiKey: input.apiKeyId ? ({ id: input.apiKeyId } as never) : undefined,
    },
    costInput: { endpoint: "/v1/crawl", pagesCount: input.pagesCount, hasStructuredData: input.extractStructured },
    targetUrlOrQuery: input.url,
    cacheHit: input.cacheHit,
    cacheLayer: input.cacheLayer,
    latencyMs: input.latencyMs,
    requestId: `crawl:${input.runId}`,
    metadata: { runId: input.runId, ...input.metadata },
  });
  return {
    charged: meter.creditsCharged,
    baseCredits: meter.baseCredits,
    structuredDataCredits: meter.structuredDataCredits,
    used: meter.creditsUsed,
    remaining: meter.creditsRemaining,
    limit: meter.creditsLimit,
  };
}
chargeStep.maxRetries = 0;

/** Re-reads pages the site's bot check refused, through one real browser session. */
async function stealthStep(
  entryUrl: string,
  retry: Array<{ url: string; index: number }>,
  t0: number,
  opts: { extractStructured?: boolean; spanId?: string; label?: string }
): Promise<CrawledPage[]> {
  "use step";
  const { stealthAvailable } = await import("../src/engine/stealth.js");
  const { crawlPagesStealth } = await import("../src/engine/crawler.js");
  const startMs = Date.now() - t0;
  const writer = getWritable<RunEvent>().getWriter();
  const spanId = opts.spanId ?? "stealth";
  const label = opts.label ?? `Retry ${retry.length} blocked page${retry.length === 1 ? "" : "s"} in stealth mode`;
  if (!(await stealthAvailable())) {
    await writer.write({ type: "span", span: { id: spanId, kind: "fetch", label, detail: "Stealth browser not configured", status: "failed", startMs, durationMs: 0, error: "Stealth browser not configured" } });
    writer.releaseLock();
    return [];
  }
  await writer.write({ type: "span", span: { id: spanId, kind: "fetch", label, detail: entryUrl, status: "running", startMs } });
  const res = await crawlPagesStealth(entryUrl, retry.map((r) => r.url), { extractStructured: opts.extractStructured });
  const ok = res.pages.filter((p) => p.markdown.length > 0).length;
  await writer.write({
    type: "span",
    span: {
      id: spanId,
      kind: "fetch",
      label,
      detail: `${ok}/${retry.length} read`,
      status: ok > 0 ? "ok" : "failed",
      startMs,
      durationMs: Date.now() - t0 - startMs,
      ...(ok === 0 ? { error: res.error || "Still blocked by the site's bot check" } : {}),
    },
  });
  // Update each page's row so the trace shows the final outcome.
  for (let k = 0; k < res.pages.length; k++) {
    const page = res.pages[k];
    const failed = page.markdown.length === 0;
    await writer.write({
      type: "span",
      span: {
        id: `page-${retry[k].index + 1}`,
        kind: "page",
        label: failed ? "Read page (blocked)" : "Read page (stealth)",
        detail: page.url,
        status: failed ? "failed" : "ok",
        startMs,
        durationMs: Date.now() - t0 - startMs,
        ...(failed ? { error: page.error || "No content" } : {}),
      },
    });
  }
  writer.releaseLock();
  return res.pages;
}
// A browser session costs real time; do not repeat it on failure.
stealthStep.maxRetries = 0;

/* -------------------------------- workflow -------------------------------- */

export async function crawlWorkflow(raw: CrawlRunInput): Promise<CrawlRunResult> {
  "use workflow";
  const input: CrawlRunInput = { ...raw, maxPages: Math.min(MAX_CRAWL_PAGES, Math.max(1, Math.floor(raw.maxPages || 5))) };
  const { workflowRunId: runId } = getWorkflowMetadata();
  const t0 = await now();
  await emit([{ type: "run", runId, kind: "crawl", url: input.url, startedAt: t0 }]);

  const { links, blocked: siteBlocked } = await mapStep(input, t0);
  const stealthOn = input.stealth !== false;

  const pages: CrawledPage[] = new Array(links.length);
  const pageOpts = { bypassCache: input.bypassCache, extractStructured: input.extractStructured };
  // A site that bot-checked the map goes straight to the browser: plain fetches would all fail.
  let stealthFrom = stealthOn && siteBlocked && links.length > 1 ? 0 : links.length;

  for (let i = 0; i < stealthFrom; i += BATCH_SIZE) {
    const batch = links.slice(i, Math.min(i + BATCH_SIZE, stealthFrom));
    const done = await Promise.all(batch.map((url, j) => pageStep(url, i + j, t0, pageOpts)));
    done.forEach((p, j) => (pages[i + j] = p));
    // First batch mostly bot-checked: the rest will be too, so stop trying plain fetches.
    if (i === 0 && stealthOn && links.length > batch.length) {
      const hit = done.filter((p) => p.blocked).length;
      if (hit > 0 && hit / done.length >= BLOCKED_SHARE) stealthFrom = batch.length;
    }
  }

  // Everything after `stealthFrom`, plus earlier pages that hit a bot check, goes through the browser in chunks.
  const queue = links
    .map((url, index) => ({ url, index }))
    .filter(({ index }) => index >= stealthFrom || pages[index]?.blocked);
  if (stealthOn && queue.length > 0) {
    const direct = stealthFrom < links.length;
    for (let c = 0; c < queue.length; c += STEALTH_CHUNK) {
      const chunk = queue.slice(c, c + STEALTH_CHUNK);
      const n = Math.floor(c / STEALTH_CHUNK) + 1;
      const label = direct
        ? `Read ${chunk.length} page${chunk.length === 1 ? "" : "s"} in stealth mode (site has a bot check)`
        : `Retry ${chunk.length} blocked page${chunk.length === 1 ? "" : "s"} in stealth mode`;
      const read = await stealthStep(input.url, chunk, t0, { ...pageOpts, spanId: `stealth-${n}`, label });
      chunk.forEach((item, k) => {
        if (read[k]) pages[item.index] = read[k];
      });
    }
  }
  // Without a stealth browser, pages never fetched still need a row in the result.
  links.forEach((url, index) => {
    pages[index] ??= { url, title: url, markdown: "", linksCount: 0, cached: false, cacheLayer: "miss", structuredData: null, blocked: true, error: "Blocked by the site's bot check" };
  });

  const okPages = pages.filter((p) => p.markdown.length > 0);
  const cachedPagesCount = okPages.filter((p) => p.cached).length;
  const postgresHits = okPages.filter((p) => p.cached && p.cacheLayer === "postgres").length;
  const latencyMs = (await now()) - t0;

  // Only pages that returned content are billed.
  const credits = await chargeStep({
    runId,
    userId: input.userId,
    apiKeyId: input.apiKeyId,
    url: input.url,
    pagesCount: okPages.length,
    extractStructured: input.extractStructured,
    cacheHit: cachedPagesCount > 0,
    cacheLayer: postgresHits > 0 ? "postgres" : cachedPagesCount > 0 ? "memory" : "miss",
    latencyMs,
    metadata: { pagesCount: okPages.length, failedPagesCount: pages.length - okPages.length, cachedPagesCount, postgresHits },
  });

  const end = (await now()) - t0;
  const error = okPages.length === 0 ? "No pages returned content" : undefined;
  await emit([
    {
      type: "span",
      span: {
        id: "charge",
        kind: "charge",
        label: credits.charged ? `Charge ${credits.charged} credit${credits.charged === 1 ? "" : "s"}` : "No charge",
        status: "ok",
        startMs: latencyMs,
        durationMs: end - latencyMs,
      },
    },
    { type: "done", status: error ? "failed" : "completed", ...(error ? { error } : {}) },
  ]);
  await closeStream();

  return {
    success: !error,
    rootUrl: input.url,
    pagesCount: okPages.length,
    failedPagesCount: pages.length - okPages.length,
    cachedPagesCount,
    postgresHits,
    latencyMs: end,
    pages,
    ...(error ? { error } : {}),
    credits,
  };
}
