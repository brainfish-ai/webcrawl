import { gateToolsRequest, json, parseUrlBody, toolsParseUrl } from "../../../../src/tools/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Free PDF / YouTube-style parse preview (public URL). */
export async function POST(req: Request): Promise<Response> {
  const gate = gateToolsRequest(req, "parse");
  if (!gate.ok) return gate.response;

  const parsed = await parseUrlBody(req);
  if ("success" in parsed && parsed.success === false) {
    return json(parsed, parsed.status);
  }
  if (!("url" in parsed)) return json(parsed, 400);

  const result = await toolsParseUrl(parsed.url);
  if (!result.success) return json(result, result.status);
  return json({
    ...result,
    remainingIp: gate.rate.remainingIp,
    remainingFp: gate.rate.remainingFp,
    remainingDaily: gate.rate.remainingDaily,
  });
}
