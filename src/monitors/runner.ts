import type { DbMonitorTargetSnapshot, DbWebMonitor } from "../db/schema.js";
import {
  fetchWithTlsImpersonation,
  getCachedPageAsync,
  mapWebsiteUrls,
  setCachedPage,
  sha256,
} from "../engine.js";
import { fastHtmlToMarkdown } from "../engine/markdown.js";
import { assertSafeUrl } from "../engine/safe-url.js";
import {
  computeLineDiff,
  evaluateMonitorCondition,
  extractPrimaryPrice,
  formatMonitorConditionJev,
  parseMonitorCondition,
  type MonitorCondition,
  type MonitorConditionEvalResult,
} from "./conditions.js";

export type MonitorScopeMode = "page" | "urls" | "site";

export interface MonitorCheckInput {
  mode: MonitorScopeMode;
  url: string;
  urls?: string[];
  maxPages?: number;
  watchFor?: string | null;
  condition?: MonitorCondition | null;
  bypassCache?: boolean;
  isInitialBaseline?: boolean;
  previousContentHash?: string | null;
  previousSnapshot?: string | null;
  previousTitle?: string | null;
  previousTargetSnapshots?: DbMonitorTargetSnapshot[];
}

export interface MonitorCheckResult {
  mode: MonitorScopeMode;
  primaryUrl: string;
  trackedUrls: string[];
  pagesChecked: number;
  contentHash: string;
  title: string;
  snapshot: string;
  changed: boolean;
  triggered: boolean;
  conditionMet: boolean | null;
  conditionResult: MonitorConditionEvalResult | null;
  diffSummary: string;
  changedUrls: string[];
  addedUrls: string[];
  removedUrls: string[];
  targetSnapshots: DbMonitorTargetSnapshot[];
  cacheHit: boolean;
  cacheLayer: "memory" | "disk" | "postgres" | "miss";
  checkedAt: string;
}

/**
 * Normalizes and validates target URLs for a monitor scope.
 */
export async function normalizeAndValidateMonitorUrls(input: {
  mode?: unknown;
  url?: unknown;
  urls?: unknown;
  maxPages?: unknown;
}): Promise<{
  mode: MonitorScopeMode;
  primaryUrl: string;
  urls: string[];
  maxPages: number;
}> {
  const rawMode = typeof input.mode === "string" ? input.mode.trim().toLowerCase() : "page";
  const mode: MonitorScopeMode =
    rawMode === "urls" || rawMode === "site" ? rawMode : "page";

  const rawList: string[] = [];
  if (Array.isArray(input.urls)) {
    for (const item of input.urls) {
      if (typeof item === "string" && item.trim()) rawList.push(item.trim());
    }
  } else if (typeof input.urls === "string" && input.urls.trim()) {
    for (const line of input.urls.split(/[\r\n,]+/)) {
      if (line.trim()) rawList.push(line.trim());
    }
  }

  const singleUrl = typeof input.url === "string" ? input.url.trim() : "";
  if (singleUrl && !rawList.includes(singleUrl)) {
    rawList.unshift(singleUrl);
  }

  const deduped = Array.from(new Set(rawList)).slice(0, 25);
  if (deduped.length === 0) {
    throw new Error("Missing `url` (or `urls`) to monitor");
  }

  for (const u of deduped) {
    await assertSafeUrl(u);
  }

  const maxPages = Math.min(25, Math.max(1, Number(input.maxPages) || 5));
  return {
    mode,
    primaryUrl: deduped[0],
    urls: mode === "page" ? [deduped[0]] : deduped,
    maxPages,
  };
}

async function fetchSingleTargetSnapshot(
  targetUrl: string,
  bypassCache: boolean,
): Promise<{
  url: string;
  title: string;
  markdown: string;
  contentHash: string;
  statusCode: number;
  linksCount: number;
  structuredData: unknown;
  price: number | null;
  cacheHit: boolean;
  cacheLayer: "memory" | "disk" | "postgres" | "miss";
}> {
  if (!bypassCache) {
    const cached = await getCachedPageAsync(targetUrl, "all");
    if (cached && cached.markdown) {
      const price = extractPrimaryPrice(cached.markdown);
      return {
        url: targetUrl,
        title: cached.title || targetUrl,
        markdown: cached.markdown,
        contentHash: cached.contentHash || sha256(cached.markdown),
        statusCode: cached.statusCode || 200,
        linksCount: Array.isArray(cached.links) ? cached.links.length : 0,
        structuredData: null,
        price,
        cacheHit: true,
        cacheLayer: cached.cacheLayer || "postgres",
      };
    }
  }

  try {
    const fetched = await fetchWithTlsImpersonation(targetUrl, 10_000);
    const parsed = fastHtmlToMarkdown(fetched.html, targetUrl);
    const structuredData: unknown = null;
    const contentHash = sha256(parsed.markdown || fetched.html || targetUrl);
    const price = extractPrimaryPrice(parsed.markdown, structuredData);

    if (parsed.markdown.length > 0) {
      setCachedPage(targetUrl, "all", {
        title: parsed.title,
        markdown: parsed.markdown,
        links: parsed.links,
        statusCode: fetched.status,
        contentHash,
      });
    }

    return {
      url: targetUrl,
      title: parsed.title || targetUrl,
      markdown: parsed.markdown,
      contentHash,
      statusCode: fetched.status || 200,
      linksCount: Array.isArray(parsed.links) ? parsed.links.length : 0,
      structuredData,
      price,
      cacheHit: false,
      cacheLayer: "miss",
    };
  } catch {
    const fallbackHash = sha256(targetUrl);
    return {
      url: targetUrl,
      title: targetUrl,
      markdown: "",
      contentHash: fallbackHash,
      statusCode: 0,
      linksCount: 0,
      structuredData: null,
      price: null,
      cacheHit: false,
      cacheLayer: "miss",
    };
  }
}

/**
 * Executes a live or cached check across a single page, a list of URLs, or a mapped website section.
 */
export async function runMonitorCheck(input: MonitorCheckInput): Promise<MonitorCheckResult> {
  const checkedAt = new Date().toISOString();
  const bypassCache = input.bypassCache ?? !input.isInitialBaseline;
  const maxPages = Math.min(25, Math.max(1, input.maxPages ?? 5));

  const prevByUrl = new Map<string, DbMonitorTargetSnapshot>();
  for (const snap of input.previousTargetSnapshots || []) {
    if (snap && snap.url) prevByUrl.set(snap.url, snap);
  }
  if (
    prevByUrl.size === 0 &&
    input.url &&
    (input.previousSnapshot || input.previousContentHash)
  ) {
    prevByUrl.set(input.url, {
      url: input.url,
      title: input.previousTitle || input.url,
      contentHash: input.previousContentHash || "",
      excerpt: input.previousSnapshot || "",
      checkedAt,
    });
  }

  let targetUrls: string[] =
    input.mode === "urls" && input.urls && input.urls.length > 0
      ? input.urls.slice(0, 25)
      : [input.url];
  let addedUrls: string[] = [];
  let removedUrls: string[] = [];

  if (input.mode === "site") {
    try {
      const mapped = await mapWebsiteUrls(input.url, { limit: Math.max(maxPages * 3, 15), bypassCache: true });
      const discovered = Array.from(
        new Set([input.url, ...(mapped.links || [])]),
      ).filter(Boolean);

      const safeDiscovered: string[] = [];
      for (const u of discovered) {
        try {
          await assertSafeUrl(u);
          safeDiscovered.push(u);
        } catch {
          // skip unsafe URLs
        }
      }

      const previousKnownUrls =
        input.urls && input.urls.length > 0
          ? input.urls
          : Array.from(prevByUrl.keys());

      if (!input.isInitialBaseline && previousKnownUrls.length > 0) {
        const prevSet = new Set(previousKnownUrls);
        const currSet = new Set(safeDiscovered);
        addedUrls = safeDiscovered.filter((u) => !prevSet.has(u));
        removedUrls = previousKnownUrls.filter((u) => !currSet.has(u));
      }

      targetUrls = safeDiscovered.slice(0, maxPages);
    } catch {
      targetUrls = [input.url];
    }
  }

  const fetchedTargets = await Promise.all(
    targetUrls.map((u) => fetchSingleTargetSnapshot(u, bypassCache)),
  );

  const targetSnapshots: DbMonitorTargetSnapshot[] = [];
  const changedUrls: string[] = [];
  const perTargetConditionResults: MonitorConditionEvalResult[] = [];
  const diffSummaries: string[] = [];

  for (const item of fetchedTargets) {
    const prevSnap = prevByUrl.get(item.url);
    const isAddedUrl = addedUrls.includes(item.url);
    const lineDiff = computeLineDiff(
      prevSnap ? prevSnap.excerpt : input.isInitialBaseline ? null : null,
      item.markdown,
      input.watchFor,
    );

    const hashChanged = Boolean(
      prevSnap && prevSnap.contentHash && prevSnap.contentHash !== item.contentHash,
    );
    const targetChanged = !input.isInitialBaseline && (isAddedUrl || lineDiff.changed || hashChanged);
    if (targetChanged) {
      changedUrls.push(item.url);
    }

    let condEval: MonitorConditionEvalResult | null = null;
    if (input.condition) {
      condEval = evaluateMonitorCondition(input.condition, {
        content: item.markdown,
        previousContent: prevSnap?.excerpt ?? null,
        title: item.title,
        previousTitle: prevSnap?.title ?? null,
        status: item.statusCode,
        price: item.price,
        previousPrice: prevSnap?.price ?? null,
        diffAdded: lineDiff.addedText,
        diffRemoved: lineDiff.removedText,
        urlsAdded: addedUrls.length,
        urlsRemoved: removedUrls.length,
        linksCount: item.linksCount,
        json: item.structuredData,
      });
      perTargetConditionResults.push(condEval);
    }

    const excerpt = (lineDiff.focusedCurrent || item.markdown || "").slice(0, 1200);
    const targetDiffSummary = isAddedUrl
      ? "Newly discovered page on site."
      : targetChanged
        ? lineDiff.summary
        : input.isInitialBaseline
          ? "Initial baseline snapshot captured."
          : "No relevant content changes.";

    if (targetChanged) {
      diffSummaries.push(
        fetchedTargets.length > 1 ? `${item.url}: ${targetDiffSummary}` : targetDiffSummary,
      );
    }

    targetSnapshots.push({
      url: item.url,
      title: item.title,
      contentHash: item.contentHash,
      excerpt,
      price: item.price,
      statusCode: item.statusCode,
      changed: targetChanged,
      added: isAddedUrl,
      removed: false,
      diffSummary: targetDiffSummary,
      conditionMatched: condEval ? condEval.matched : undefined,
      conditionSummary: condEval ? condEval.summary : undefined,
      checkedAt,
    });
  }

  for (const remUrl of removedUrls.slice(0, 10)) {
    const prevSnap = prevByUrl.get(remUrl);
    targetSnapshots.push({
      url: remUrl,
      title: prevSnap?.title || remUrl,
      contentHash: prevSnap?.contentHash || "",
      excerpt: prevSnap?.excerpt || "",
      changed: true,
      added: false,
      removed: true,
      diffSummary: "Page removed from site.",
      checkedAt,
    });
  }

  const combinedHash = sha256(
    targetSnapshots
      .filter((t) => !t.removed)
      .map((t) => `${t.url}:${t.contentHash}`)
      .join("|") || input.url,
  );

  const primarySnap = targetSnapshots[0];
  const overallTitle =
    primarySnap?.title || input.previousTitle || input.url;
  const overallSnapshot =
    targetSnapshots.length === 1
      ? primarySnap?.excerpt || ""
      : targetSnapshots
          .filter((t) => !t.removed)
          .map((t) => `### ${t.title} (${t.url})\n${(t.excerpt || "").slice(0, 400)}`)
          .join("\n\n")
          .slice(0, 2400);

  const anyChanged =
    !input.isInitialBaseline &&
    (changedUrls.length > 0 || addedUrls.length > 0 || removedUrls.length > 0);

  let conditionResult: MonitorConditionEvalResult | null = null;
  let conditionMet: boolean | null = null;
  if (input.condition && perTargetConditionResults.length > 0) {
    const matchedTarget = perTargetConditionResults.find((r) => r.matched);
    conditionResult = matchedTarget || perTargetConditionResults[0];
    conditionMet = Boolean(matchedTarget);
  }

  // Trigger semantics:
  // - If an explicit condition is configured, trigger when `conditionMet === true`.
  // - Otherwise, trigger when `anyChanged === true` (on subsequent checks after initial baseline).
  const triggered = input.condition ? Boolean(conditionMet) : anyChanged;

  const summaryParts: string[] = [];
  if (conditionResult) {
    summaryParts.push(conditionResult.summary);
  }
  if (addedUrls.length > 0) {
    summaryParts.push(`${addedUrls.length} new site URL(s) discovered`);
  }
  if (removedUrls.length > 0) {
    summaryParts.push(`${removedUrls.length} site URL(s) removed`);
  }
  if (diffSummaries.length > 0) {
    summaryParts.push(diffSummaries.slice(0, 3).join(" | "));
  } else if (!conditionResult) {
    summaryParts.push(
      input.isInitialBaseline
        ? `Baseline captured across ${fetchedTargets.length} page(s).`
        : "No relevant changes detected.",
    );
  }

  return {
    mode: input.mode,
    primaryUrl: input.url,
    trackedUrls:
      input.mode === "site"
        ? Array.from(new Set([...targetUrls, ...addedUrls]))
        : targetUrls,
    pagesChecked: Math.max(1, fetchedTargets.length + (input.mode === "site" ? 1 : 0)),
    contentHash: combinedHash,
    title: overallTitle,
    snapshot: overallSnapshot,
    changed: anyChanged,
    triggered,
    conditionMet,
    conditionResult,
    diffSummary: summaryParts.join(" · "),
    changedUrls,
    addedUrls,
    removedUrls,
    targetSnapshots,
    cacheHit: fetchedTargets.every((t) => t.cacheHit),
    cacheLayer: fetchedTargets[0]?.cacheLayer || "miss",
    checkedAt,
  };
}

export function buildMonitorSummaryForExisting(monitor: DbWebMonitor) {
  let conditionJev: string | null = null;
  if (monitor.condition) {
    try {
      const parsed = parseMonitorCondition(monitor.condition);
      if (parsed) conditionJev = formatMonitorConditionJev(parsed);
    } catch {
      conditionJev = null;
    }
  }
  return {
    ...monitor,
    conditionJev,
  };
}
