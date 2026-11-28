import { createHash } from "node:crypto";
import { after } from "next/server";
import { fetchAgentReadinessResource } from "../../../../../src/tools/agent-readiness";
import { captureProductEvent, flushPostHogAnalytics } from "../../../../../src/posthog-analytics";

export const runtime = "nodejs";
// Every request must reach us so it can be tracked (upstream bodies are cached in-process).
export const dynamic = "force-dynamic";

const AGENT_UA = /claude|anthropic|openai|gpt|chatgpt|cursor|copilot|codex|gemini|perplexity|windsurf|cline|aider|python-requests|node-fetch|undici|axios|curl|wget|go-http|bot|crawler|spider/i;

function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

function hostOf(raw: string): string {
  try {
    return new URL(raw).hostname;
  } catch {
    return "";
  }
}

/**
 * Serves agent-readiness skill guides and specs from webcrawl.app and records every fetch.
 * Query: `u` (upstream URL, allowlisted), `site` (scanned site), `ref` (report | prompt | resource).
 */
export async function GET(req: Request): Promise<Response> {
  const reqUrl = new URL(req.url);
  const target = reqUrl.searchParams.get("u") || "";
  const site = (reqUrl.searchParams.get("site") || "").slice(0, 300);
  const ref = (reqUrl.searchParams.get("ref") || "direct").slice(0, 40);
  const ua = req.headers.get("user-agent") || "";
  const started = Date.now();

  const result = await fetchAgentReadinessResource(target, { origin: reqUrl.origin, site });

  const event = {
    resource_url: target.slice(0, 500),
    resource_host: hostOf(target),
    site: site || null,
    site_host: site ? hostOf(site) : null,
    ref,
    status: result.ok ? 200 : result.status,
    cached: result.ok ? result.cached : false,
    client: AGENT_UA.test(ua) ? "agent" : "browser",
    user_agent: ua.slice(0, 300),
    referer: (req.headers.get("referer") || "").slice(0, 300) || null,
    duration_ms: Date.now() - started,
  };
  // Hashed IP keeps repeat fetches from one client together without storing the address.
  const distinctId = `ar-resource:${createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 16)}`;
  console.info(JSON.stringify({ msg: "agent_readiness_resource", ...event }));
  after(async () => {
    captureProductEvent(distinctId, "agent_readiness_resource_requested", { ...event, $process_person_profile: false });
    await flushPostHogAnalytics();
  });

  if (!result.ok) {
    return new Response(result.error, {
      status: result.status,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return new Response(result.body, {
    status: 200,
    headers: {
      "content-type": result.contentType,
      // private: browsers may reuse briefly, but shared caches/CDN never serve it, so hits reach us.
      "cache-control": "private, max-age=300",
      "x-robots-tag": "noindex",
      // Proxied HTML must not run upstream scripts on our origin.
      "content-security-policy": "default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https:; sandbox",
    },
  });
}
