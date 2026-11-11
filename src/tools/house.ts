/**
 * Server-side house-key client for anonymous free tools.
 * Never import this into client components; the key must stay on the server.
 */

import { WebcrawlClient } from "@webcrawl/client";
import { SITE_URL } from "../seo/site";

/** Env var that holds the capped API key used by `/api/tools/*`. */
export const TOOLS_API_KEY_ENV = "WEBCRAWL_TOOLS_API_KEY";

export function toolsApiKeyConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env[TOOLS_API_KEY_ENV]?.trim());
}

export function toolsBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.WEBCRAWL_TOOLS_BASE_URL?.trim() || env.WEBCRAWL_URL?.trim() || SITE_URL;
  return raw.replace(/\/$/, "");
}

export function createToolsClient(env: NodeJS.ProcessEnv = process.env): WebcrawlClient | null {
  const apiKey = env[TOOLS_API_KEY_ENV]?.trim();
  if (!apiKey) return null;
  return new WebcrawlClient({
    apiKey,
    baseUrl: toolsBaseUrl(env),
    timeoutMs: 45_000,
    userAgent: "webcrawl-free-tools/1.0",
  });
}

export type ToolsScrapeResult = {
  success: true;
  url: string;
  title?: string;
  markdown: string;
  htmlBytes?: number;
  markdownBytes: number;
};

export type ToolsMapResult = {
  success: true;
  url: string;
  links: string[];
};

export type ToolsError = {
  success: false;
  status: number;
  error: string;
  code?: "unconfigured" | "rate_limited" | "bad_request" | "upstream";
  retryAfterSec?: number;
  signupUrl?: string;
};

export function toolsSignupPayload(error: string, code: ToolsError["code"], status = 503, retryAfterSec?: number): ToolsError {
  return {
    success: false,
    status,
    error,
    code,
    retryAfterSec,
    signupUrl: "/signup",
  };
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function clipMarkdown(md: string, maxChars = 80_000): string {
  if (md.length <= maxChars) return md;
  return `${md.slice(0, maxChars)}\n\n… truncated for the free tool preview. Sign up to scrape without this cap.`;
}
