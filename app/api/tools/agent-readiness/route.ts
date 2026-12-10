import type { IncomingMessage } from "node:http";
import { resolveRequestAuth } from "../../../../src/auth/index";
import { toolsScanAgentReadiness } from "../../../../src/tools/agent-readiness";
import { gateToolsRequest, json, parseUrlBody } from "../../../../src/tools/handler";
import {
  extractTurnstileToken,
  isTurnstileConfigured,
  verifyTurnstile,
} from "../../../../src/auth/turnstile";
import { captureProductEvent } from "../../../../src/posthog-analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Agent Readiness Checker: free widget usage or API key access.
 * - Requests WITH a valid Webcrawl API key: full access, no Turnstile, no rate limit
 * - Requests WITHOUT an API key: must pass Turnstile (when configured) + per-IP/fingerprint rate limits
 */

async function hasValidApiKey(req: Request): Promise<boolean> {
  const auth = req.headers.get("authorization") || req.headers.get("x-api-key");
  if (!auth) return false;
  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headers[key] = value;
  });
  const ctx = await resolveRequestAuth({ headers } as unknown as IncomingMessage);
  return ctx.authenticated;
}

function extractDomain(urlString: string): string {
  try {
    const parsed = new URL(urlString);
    return parsed.hostname;
  } catch {
    return "";
  }
}

/** Agent Readiness Checker proxy to isitagentready.com/api/scan. */
export async function POST(req: Request): Promise<Response> {
  const keyed = await hasValidApiKey(req);
  
  // Apply rate limiting for all unkeyed requests (IP + fingerprint based)
  const gate = gateToolsRequest(req, "agent-readiness");
  if (!keyed && !gate.ok) return gate.response;
  const rate = gate.ok ? gate.rate : null;

  const parsed = await parseUrlBody(req);
  if ("success" in parsed && parsed.success === false) {
    return json(parsed, parsed.status);
  }
  if (!("url" in parsed)) return json(parsed, 400);

  // Verify Turnstile for ALL unkeyed requests when configured
  // Only requests with valid API keys bypass Turnstile
  if (!keyed && isTurnstileConfigured()) {
    const headers: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      headers[key] = value;
    });
    const body = typeof parsed === "object" && parsed !== null ? parsed : {};
    const token = extractTurnstileToken(body, headers);
    const verification = await verifyTurnstile({
      token,
      expectedAction: "signup",
    });
    if (!verification.ok) {
      return json(
        {
          success: false,
          code: "turnstile_failed",
          error: "Bot verification failed. Please refresh the page and try again.",
        },
        403,
      );
    }
  }

  const url = parsed.url;
  const domain = extractDomain(url);
  const distinctId = String((rate && "fp" in rate ? rate.fp : null) || "anonymous");

  // Capture server-side submission event
  captureProductEvent(distinctId, "agent_readiness_check_submitted_server", {
    url,
    domain,
    source: keyed ? "api_key" : "browser",
  });

  const result = await toolsScanAgentReadiness(url, fetch, new URL(req.url).origin);
  
  if (!result.success) {
    // Capture failure event
    captureProductEvent(distinctId, "agent_readiness_check_failed_server", {
      url,
      domain,
      error: result.error || "unknown",
    });
    return json(result, result.status);
  }

  // Capture server-side completion event with score and failed checks
  const failedChecks = Object.entries(result.checks || {})
    .flatMap(([category, checks]) =>
      Object.entries(checks || {})
        .filter(([, check]) => check?.status === "fail")
        .map(([checkName]) => `${category}:${checkName}`)
    );

  captureProductEvent(distinctId, "agent_readiness_check_completed_server", {
    url,
    domain,
    score: result.score,
    failed_checks_count: failedChecks.length,
    level: result.level,
    level_name: result.levelName,
  });

  return json({
    ...result,
    ...(keyed || !rate
      ? {}
      : {
          remainingIp: rate.remainingIp,
          remainingFp: rate.remainingFp,
          remainingDaily: rate.remainingDaily,
        }),
  });
}
