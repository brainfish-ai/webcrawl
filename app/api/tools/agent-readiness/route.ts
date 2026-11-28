import type { IncomingMessage } from "node:http";
import { resolveRequestAuth } from "../../../../src/auth/index";
import { toolsScanAgentReadiness } from "../../../../src/tools/agent-readiness";
import { gateToolsRequest, json, parseUrlBody } from "../../../../src/tools/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * The free widget on webcrawl.app calls this from the browser (same-origin fetch
 * with the tools fingerprint header). Everything else (curl, scripts, agents)
 * must send a Webcrawl API key.
 */
function isFirstPartyBrowserCall(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  const fp = req.headers.get("x-webcrawl-fp");
  return site === "same-origin" && !!fp;
}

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

/** Agent Readiness Checker proxy to isitagentready.com/api/scan. */
export async function POST(req: Request): Promise<Response> {
  const keyed = await hasValidApiKey(req);
  if (!keyed && !isFirstPartyBrowserCall(req)) {
    return json(
      {
        success: false,
        code: "unauthorized",
        error:
          "An API key is required. Send Authorization: Bearer <WEBCRAWL_API_KEY>. Get a free key at https://webcrawl.app/signup.",
        signupUrl: "https://webcrawl.app/signup?utm_source=agent-readiness-api",
      },
      401,
      { "www-authenticate": 'Bearer realm="webcrawl"' },
    );
  }

  const gate = gateToolsRequest(req, "agent-readiness");
  if (!keyed && !gate.ok) return gate.response;
  const rate = gate.ok ? gate.rate : null;

  const parsed = await parseUrlBody(req);
  if ("success" in parsed && parsed.success === false) {
    return json(parsed, parsed.status);
  }
  if (!("url" in parsed)) return json(parsed, 400);

  const result = await toolsScanAgentReadiness(parsed.url, fetch, new URL(req.url).origin);
  if (!result.success) return json(result, result.status);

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
