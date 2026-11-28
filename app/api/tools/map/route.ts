import { gateToolsRequest, json, parseUrlBody, toolsMapUrls } from "../../../../src/tools/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Free URL extractor via /v1/map with house key. */
export async function POST(req: Request): Promise<Response> {
  const gate = gateToolsRequest(req, "map");
  if (!gate.ok) return gate.response;

  const parsed = await parseUrlBody(req);
  if ("success" in parsed && parsed.success === false) {
    return json(parsed, parsed.status);
  }
  if (!("url" in parsed)) return json(parsed, 400);

  const result = await toolsMapUrls(parsed.url, 100);
  if (!result.success) return json(result, result.status);
  return json({
    ...result,
    remainingIp: gate.rate.remainingIp,
    remainingFp: gate.rate.remainingFp,
    remainingDaily: gate.rate.remainingDaily,
  });
}
