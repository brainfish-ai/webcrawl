/**
 * Hosted extract path: scrape Markdown with the shared engine, then shape
 * custom prompt/schema results through the AI Gateway when credentials exist.
 */
import {
  extractWebsiteData,
  getCachedPageAsync,
  setCachedPage,
  sha256,
  fetchWithTlsImpersonation,
} from "../engine.js";
import { fastHtmlToMarkdown } from "../engine/markdown.js";
import {
  hasCustomExtractRequest,
  isEmptyExtractResult,
} from "webcrawl/extract/structured.js";
import {
  extractGatewayAvailable,
  extractStructuredViaGateway,
} from "./gateway.js";

export type HostedExtractOptions = {
  prompt?: string;
  schema?: Record<string, unknown>;
  bypassCache?: boolean;
  markdown?: string;
  html?: string;
  title?: string;
  /** Authenticated user UUID, forwarded only to PostHog AI trace attribution. */
  aiDistinctId?: string;
};

export type HostedExtractResult = Record<string, unknown> & {
  cached?: boolean;
  cacheLayer?: "memory" | "disk" | "postgres" | "miss";
  /** Present when Gateway (or a failure) produced the structured object. */
  extractModel?: string;
  /** True when prompt/schema was requested but no usable fields came back. */
  extractEmpty?: boolean;
  /** Non-fatal extract error message (empty data still returned). */
  extractError?: string;
};

async function loadPageMarkdown(
  url: string,
  options: HostedExtractOptions
): Promise<{
  title: string;
  markdown: string;
  html: string;
  links: string[];
  cached: boolean;
  cacheLayer: "memory" | "disk" | "postgres" | "miss";
}> {
  if (options.markdown && options.markdown.length > 0) {
    return {
      title: options.title || url.split("/").pop() || url,
      markdown: options.markdown,
      html: options.html || "",
      links: [],
      cached: false,
      cacheLayer: "miss",
    };
  }

  const existing =
    !options.bypassCache ? await getCachedPageAsync(url, "all") : undefined;
  if (existing && existing.markdown.length > 0) {
    return {
      title: existing.title,
      markdown: existing.markdown,
      html: options.html || "",
      links: existing.links,
      cached: true,
      cacheLayer: existing.cacheLayer || "postgres",
    };
  }

  if (options.html && options.html.length > 0) {
    const parsed = fastHtmlToMarkdown(options.html, url);
    return {
      title: parsed.title,
      markdown: parsed.markdown,
      html: options.html,
      links: parsed.links,
      cached: false,
      cacheLayer: "miss",
    };
  }

  let html = "";
  try {
    const fetched = await fetchWithTlsImpersonation(url, 15_000);
    html = fetched.html;
  } catch {
    const res = await fetch(url, {
      headers: { "user-agent": "webcrawl/hosted-extract" },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    html = await res.text();
  }

  const parsed = fastHtmlToMarkdown(html, url);
  return {
    title: parsed.title,
    markdown: parsed.markdown,
    html,
    links: parsed.links,
    cached: false,
    cacheLayer: "miss",
  };
}

/**
 * Extract structured data for the hosted API.
 * Custom prompt/schema goes through AI Gateway; otherwise the engine heuristic runs.
 */
export async function hostedExtractWebsiteData(
  url: string,
  options: HostedExtractOptions = {}
): Promise<HostedExtractResult> {
  const custom = hasCustomExtractRequest(options.prompt, options.schema);
  if (!custom) {
    return extractWebsiteData(url, options);
  }

  const page = await loadPageMarkdown(url, options);
  const cacheMeta = {
    cached: page.cached,
    cacheLayer: page.cacheLayer,
  } as const;

  // Reuse a prior non-empty structured payload on the same cached page.
  if (!options.bypassCache && page.cached) {
    const cachedPage = await getCachedPageAsync(url, "all");
    const prior = cachedPage?.structuredData;
    if (prior && !isEmptyExtractResult(prior as Record<string, unknown>)) {
      // Avoid returning the engine's default {app_name, product_features} for custom requests.
      const keys = Object.keys(prior).filter((k) => k !== "cached" && k !== "cacheLayer");
      const onlyDefault =
        keys.length > 0 &&
        keys.every((k) => k === "app_name" || k === "product_features");
      if (!onlyDefault) {
        return {
          ...(prior as Record<string, unknown>),
          ...cacheMeta,
          extractEmpty: false,
        };
      }
    }
  }

  if (!page.markdown.trim()) {
    return {
      ...cacheMeta,
      extractEmpty: true,
      extractError: "Page returned no readable Markdown to extract from",
    };
  }

  if (!extractGatewayAvailable()) {
    // Last resort: engine deterministic shaper (often empty without OPENAI_API_KEY).
    const fallback = await extractWebsiteData(url, {
      ...options,
      markdown: page.markdown,
      html: page.html,
      bypassCache: true,
    });
    const { cached: _c, cacheLayer: _l, ...extracted } = fallback;
    const empty = isEmptyExtractResult(extracted);
    return {
      ...extracted,
      ...cacheMeta,
      extractEmpty: empty,
      extractError: empty
        ? "AI Gateway credentials not configured; structured extraction unavailable"
        : undefined,
    };
  }

  try {
    const { data, model, empty } = await extractStructuredViaGateway({
      url,
      title: page.title,
      markdown: page.markdown,
      prompt: options.prompt,
      schema: options.schema,
      aiDistinctId: options.aiDistinctId,
    });

    if (!empty) {
      setCachedPage(url, "all", {
        title: page.title,
        markdown: page.markdown,
        links: page.links,
        structuredData: data,
        statusCode: 200,
        contentHash: sha256(page.markdown),
      });
    }

    return {
      ...data,
      ...cacheMeta,
      extractModel: model,
      extractEmpty: empty,
      extractError: empty
        ? "Extraction produced no data matching the prompt/schema"
        : undefined,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ...cacheMeta,
      extractEmpty: true,
      extractError: message,
    };
  }
}

/** Strip internal extract telemetry before returning API `data`. */
export function publicExtractData(result: HostedExtractResult): Record<string, unknown> {
  const {
    extractModel: _m,
    extractEmpty: _e,
    extractError: _err,
    ...rest
  } = result;
  return rest;
}

export function extractSucceeded(result: HostedExtractResult): boolean {
  if (result.extractEmpty) return false;
  const data = publicExtractData(result);
  const { cached: _c, cacheLayer: _l, ...fields } = data;
  return !isEmptyExtractResult(fields);
}
