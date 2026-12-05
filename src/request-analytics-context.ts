import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Per-request analytics hints (user-agent, path, MCP client) so metered
 * billing can attribute PostHog events without threading headers through
 * every finalizeMeteredRequest call site.
 */
export type RequestAnalyticsContext = {
  path?: string;
  userAgent?: string;
  /** Explicit override when the caller already knows the channel. */
  source?: "api" | "mcp";
  mcpClientName?: string;
};

export const requestAnalyticsContext =
  new AsyncLocalStorage<RequestAnalyticsContext>();

export function getRequestAnalyticsContext(): RequestAnalyticsContext {
  return requestAnalyticsContext.getStore() ?? {};
}

export function runWithRequestAnalyticsContext<T>(
  ctx: RequestAnalyticsContext,
  fn: () => T
): T {
  return requestAnalyticsContext.run(ctx, fn);
}

const MCP_UA = /webcrawl-mcp/i;
const MCP_PATH = /^\/(api\/)?mcp(\/|$)/i;

/** Infer api vs mcp from explicit source, path, or MCP package user-agent. */
export function resolveUsageSource(input?: {
  source?: "api" | "mcp";
  path?: string;
  userAgent?: string;
}): "api" | "mcp" {
  const ctx = getRequestAnalyticsContext();
  const source = input?.source ?? ctx.source;
  if (source === "api" || source === "mcp") return source;
  const path = input?.path ?? ctx.path ?? "";
  if (MCP_PATH.test(path)) return "mcp";
  const ua = input?.userAgent ?? ctx.userAgent ?? "";
  if (MCP_UA.test(ua)) return "mcp";
  return "api";
}

/** Hostname only — never query strings or credentials. */
export function targetHostname(targetUrlOrQuery: string): string | null {
  const raw = targetUrlOrQuery.trim();
  if (!raw) return null;
  try {
    if (/^https?:\/\//i.test(raw)) {
      return new URL(raw).hostname || null;
    }
  } catch {
    // not a URL
  }
  return null;
}
