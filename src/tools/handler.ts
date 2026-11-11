/**
 * Shared request handling for `/api/tools/*`.
 */

import { assertPublicUrl } from "../demo.js";
import { clientIpFrom } from "../image-proxy.js";
import {
  byteLength,
  clipMarkdown,
  createToolsClient,
  toolsApiKeyConfigured,
  toolsSignupPayload,
  type ToolsError,
} from "./house.js";
import {
  checkToolsRateLimit,
  toolsLimitMessage,
  type ToolsRateDecision,
} from "./rate-limit.js";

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

export function gateToolsRequest(req: Request):
  | { ok: true; ip: string; rate: ToolsRateDecision }
  | { ok: false; response: Response } {
  if (!toolsApiKeyConfigured()) {
    return {
      ok: false,
      response: json(toolsSignupPayload(toolsLimitMessage("unconfigured"), "unconfigured", 503), 503),
    };
  }
  const ip = readClientIp(req);
  const rate = checkToolsRateLimit(ip);
  if (!rate.allowed) {
    const reason = rate.reason ?? "ip";
    const body = toolsSignupPayload(toolsLimitMessage(reason), "rate_limited", 429, rate.retryAfterSec);
    return {
      ok: false,
      response: json(body, 429, { "retry-after": String(rate.retryAfterSec) }),
    };
  }
  return { ok: true, ip, rate };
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
    return toolsSignupPayload(toolsLimitMessage("unconfigured"), "unconfigured", 503);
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
    return toolsSignupPayload(toolsLimitMessage("unconfigured"), "unconfigured", 503);
  }
  try {
    const res = await client.map({ url, limit });
    const anyRes = res as { links?: string[]; data?: { links?: string[] }; error?: string };
    const links = (anyRes.links ?? anyRes.data?.links ?? []).filter((u) => typeof u === "string").slice(0, limit);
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
    return toolsSignupPayload(toolsLimitMessage("unconfigured"), "unconfigured", 503);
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
