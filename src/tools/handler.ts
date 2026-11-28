/**
 * Shared request handling for `/api/tools/*`.
 */

import { assertPublicUrl, runDemo } from "../demo.js";
import { clientIpFrom } from "../image-proxy.js";
import {
  byteLength,
  clipMarkdown,
  createToolsClient,
  toolsSignupPayload,
  type ToolsError,
} from "./house.js";
import {
  checkToolsRateLimit,
  toolsLimitMessage,
  type ToolsRateDecision,
} from "./rate-limit.js";
import { buildSitemapXml, type BrokenLinkEntry, type SitemapChangeFreq } from "./sitemap-xml.js";

export { buildSitemapXml, type BrokenLinkEntry, type SitemapChangeFreq };

export function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

export function readClientIp(req: Request): string {
  return clientIpFrom(req.headers);
}

export function readClientFingerprint(req: Request): string | undefined {
  const raw = req.headers.get("x-webcrawl-fp")?.trim();
  if (!raw) return undefined;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
  return cleaned || undefined;
}

export function gateToolsRequest(req: Request, tool?: string):
  | { ok: true; ip: string; fingerprint?: string; rate: ToolsRateDecision }
  | { ok: false; response: Response } {
  const ip = readClientIp(req);
  const fingerprint = readClientFingerprint(req);
  const toolScope =
    tool?.trim() ||
    (() => {
      try {
        return new URL(req.url).pathname;
      } catch {
        return "global";
      }
    })();
  const rate = checkToolsRateLimit(ip, Date.now(), undefined, fingerprint, toolScope);
  if (!rate.allowed) {
    const reason = rate.reason ?? "ip";
    const body = toolsSignupPayload(toolsLimitMessage(reason), "rate_limited", 429, rate.retryAfterSec);
    return {
      ok: false,
      response: json(body, 429, { "retry-after": String(rate.retryAfterSec) }),
    };
  }
  return { ok: true, ip, fingerprint, rate };
}

export async function parseUrlBody(req: Request): Promise<{ url: string } | ToolsError> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return toolsSignupPayload("Send a JSON body with a url field.", "bad_request", 400);
  }
  const raw = typeof body === "object" && body && "url" in body ? String((body as { url: unknown }).url ?? "") : "";
  const trimmed = raw.trim();
  if (!trimmed) {
    return toolsSignupPayload("Paste a public http(s) URL.", "bad_request", 400);
  }
  try {
    const u = await assertPublicUrl(trimmed);
    return { url: u.toString() };
  } catch (e) {
    return toolsSignupPayload((e as Error).message || "Enter a valid public URL.", "bad_request", 400);
  }
}

export async function toolsScrapeMarkdown(url: string): Promise<
  | {
      success: true;
      url: string;
      title?: string;
      markdown: string;
      markdownBytes: number;
      htmlBytes?: number;
    }
  | ToolsError
> {
  const client = createToolsClient();
  if (!client) {
    const demo = await runDemo({ mode: "scrape", url });
    if (!demo.success) {
      return toolsSignupPayload(
        demo.error || "We could not convert that URL in the free tool. Sign up for full access.",
        "upstream",
        demo.status >= 400 ? demo.status : 502
      );
    }
    const markdown = clipMarkdown(demo.markdown ?? "");
    if (!markdown.trim()) {
      return toolsSignupPayload(
        "We could not extract readable Markdown from that URL in the free preview. Sign up for full access.",
        "upstream",
        502
      );
    }
    return {
      success: true,
      url: demo.url ?? url,
      title: demo.title || undefined,
      markdown,
      markdownBytes: byteLength(markdown),
    };
  }
  try {
    const res = await client.scrape({ url });
    const anyRes = res as {
      success?: boolean;
      markdown?: string;
      title?: string;
      metadata?: { title?: string };
      error?: string;
      data?: { markdown?: string; title?: string; metadata?: { title?: string }; html?: string };
    };
    const markdownRaw =
      anyRes.markdown ??
      anyRes.data?.markdown ??
      "";
    const title =
      anyRes.title ??
      anyRes.metadata?.title ??
      anyRes.data?.title ??
      anyRes.data?.metadata?.title;
    const html = anyRes.data?.html;
    if (!markdownRaw.trim()) {
      return toolsSignupPayload(
        anyRes.error || "We could not convert that URL in the free tool. Sign up for full access.",
        "upstream",
        502
      );
    }
    const markdown = clipMarkdown(markdownRaw);
    return {
      success: true,
      url,
      title: title || undefined,
      markdown,
      markdownBytes: byteLength(markdown),
      htmlBytes: typeof html === "string" ? byteLength(html) : undefined,
    };
  } catch (e) {
    return toolsSignupPayload(
      (e as Error).message || "Upstream scrape failed. Sign up or try again later.",
      "upstream",
      502
    );
  }
}

export async function toolsMapUrls(url: string, limit = 100): Promise<
  | { success: true; url: string; links: string[] }
  | ToolsError
> {
  const client = createToolsClient();
  if (!client) {
    const demo = await runDemo({ mode: "map", url });
    if (!demo.success) {
      return toolsSignupPayload(
        demo.error || "We could not map that URL in the free tool. Sign up for full access.",
        "upstream",
        demo.status >= 400 ? demo.status : 502
      );
    }
    const links = (demo.links ?? []).filter((u) => typeof u === "string").slice(0, limit);
    return { success: true, url: demo.url ?? url, links };
  }
  try {
    const res = await client.map({ url, limit });
    const anyRes = res as { success?: boolean; links?: string[]; data?: { links?: string[] }; error?: string };
    const links = (anyRes.links ?? anyRes.data?.links ?? []).filter((u) => typeof u === "string").slice(0, limit);
    if (anyRes.error && links.length === 0) {
      return toolsSignupPayload(anyRes.error, "upstream", 502);
    }
    return { success: true, url, links };
  } catch (e) {
    return toolsSignupPayload(
      (e as Error).message || "Upstream map failed. Sign up or try again later.",
      "upstream",
      502
    );
  }
}

export async function toolsParseUrl(url: string): Promise<
  | {
      success: true;
      url: string;
      title?: string;
      markdown: string;
      markdownBytes: number;
    }
  | ToolsError
> {
  const client = createToolsClient();
  if (!client) {
    return toolsScrapeMarkdown(url);
  }
  try {
    // Prefer scrape: hosted routes PDF and YouTube URLs through parse automatically.
    const scraped = await toolsScrapeMarkdown(url);
    if (scraped.success) return scraped;

    const res = await client.parse({ url });
    const anyRes = res as {
      markdown?: string;
      title?: string;
      data?: { markdown?: string; title?: string };
      error?: string;
    };
    const markdownRaw = anyRes.markdown ?? anyRes.data?.markdown ?? "";
    if (!markdownRaw.trim()) {
      return toolsSignupPayload(
        anyRes.error || scraped.error || "Parse returned no Markdown.",
        "upstream",
        502
      );
    }
    const markdown = clipMarkdown(markdownRaw);
    return {
      success: true,
      url,
      title: anyRes.title ?? anyRes.data?.title,
      markdown,
      markdownBytes: byteLength(markdown),
    };
  } catch (e) {
    return toolsSignupPayload(
      (e as Error).message || "Upstream parse failed. Sign up or try again later.",
      "upstream",
      502
    );
  }
}

export function buildLlmsTxtFiles(input: {
  siteUrl: string;
  siteHost: string;
  entries: { url: string; title: string; summary?: string }[];
}): { llmsTxt: string; llmsFullTxt: string } {
  const header = `# ${input.siteHost}\n\n> Auto-drafted by Webcrawl's free llms.txt generator for ${input.siteUrl}. Edit before publishing.\n`;
  const links = input.entries
    .map((e) => `- [${e.title}](${e.url})${e.summary ? `: ${e.summary}` : ""}`)
    .join("\n");
  const llmsTxt = `${header}\n## Pages\n\n${links || "- (no pages found)"}\n`;
  const fullEntries = input.entries
    .map((e) => `## ${e.title}\n\nURL: ${e.url}\n\n${e.summary || "Title scraped for llms-full.txt draft."}\n`)
    .join("\n");
  const llmsFullTxt = `${header}\n${fullEntries || "## Pages\n\nNo page bodies were scraped in this free preview.\n"}`;
  return { llmsTxt, llmsFullTxt };
}

async function checkSingleUrl(target: string, timeoutMs = 6000): Promise<BrokenLinkEntry> {
  let safeUrl: URL;
  try {
    safeUrl = await assertPublicUrl(target);
  } catch (e) {
    return {
      url: target,
      status: null,
      ok: false,
      category: "broken",
      error: (e as Error).message || "Blocked URL",
    };
  }

  const runFetch = async (method: "HEAD" | "GET") => {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      return await fetch(safeUrl.toString(), {
        method,
        redirect: "manual",
        signal: ac.signal,
        headers: {
          "user-agent": "Webcrawl-LinkChecker/1.0 (+https://webcrawl.app/tools/broken-link-checker)",
        },
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let res = await runFetch("HEAD");
    if (res.status === 405 || res.status === 501) {
      res = await runFetch("GET");
    }
    const status = res.status;
    if (status >= 300 && status < 400) {
      return {
        url: safeUrl.toString(),
        status,
        ok: true,
        category: "redirect",
        redirectTo: res.headers.get("location") || undefined,
      };
    }
    if (status >= 200 && status < 300) {
      return {
        url: safeUrl.toString(),
        status,
        ok: true,
        category: "ok",
      };
    }
    return {
      url: safeUrl.toString(),
      status,
      ok: false,
      category: "broken",
      error: `HTTP ${status}`,
    };
  } catch (e) {
    const msg = e instanceof Error && e.name === "AbortError" ? "Request timed out" : (e as Error).message || "Request failed";
    return {
      url: safeUrl.toString(),
      status: null,
      ok: false,
      category: "broken",
      error: msg,
    };
  }
}

export async function toolsCheckBrokenLinks(
  url: string,
  limit = 30
): Promise<
  | {
      success: true;
      url: string;
      checked: number;
      discovered: number;
      summary: { total: number; ok: number; redirects: number; broken: number };
      results: BrokenLinkEntry[];
    }
  | ToolsError
> {
  const mapped = await toolsMapUrls(url, Math.max(limit, 50));
  if (!mapped.success) return mapped;

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const candidate of [mapped.url, ...mapped.links]) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    unique.push(candidate);
    if (unique.length >= limit) break;
  }

  const results: BrokenLinkEntry[] = new Array(unique.length);
  const concurrency = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < unique.length) {
      const idx = cursor++;
      results[idx] = await checkSingleUrl(unique[idx]!);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, () => worker()));

  let okCount = 0;
  let redirectCount = 0;
  let brokenCount = 0;
  for (const r of results) {
    if (r.category === "ok") okCount++;
    else if (r.category === "redirect") redirectCount++;
    else brokenCount++;
  }

  return {
    success: true,
    url: mapped.url,
    checked: results.length,
    discovered: mapped.links.length,
    summary: {
      total: results.length,
      ok: okCount,
      redirects: redirectCount,
      broken: brokenCount,
    },
    results,
  };
}
