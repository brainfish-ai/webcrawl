import { gateToolsRequest, json, parseUrlBody, toolsCheckBrokenLinks } from "../../../../src/tools/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Free broken link checker via /v1/map + SSRF-safe HTTP status checks. */
export async function POST(req: Request): Promise<Response> {
  const gate = gateToolsRequest(req, "broken-links");
  if (!gate.ok) return gate.response;

  const parsed = await parseUrlBody(req);
  if ("success" in parsed && parsed.success === false) {
    return json(parsed, parsed.status);
  }
  if (!("url" in parsed)) return json(parsed, 400);

  const result = await toolsCheckBrokenLinks(parsed.url, 30);
  if (!result.success) return json(result, result.status);
  return json({
    ...result,
    remainingIp: gate.rate.remainingIp,
    remainingFp: gate.rate.remainingFp,
    remainingDaily: gate.rate.remainingDaily,
  });
}
