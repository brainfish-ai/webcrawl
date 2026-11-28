import { gateToolsRequest, json, parseUrlBody, toolsScrapeMarkdown } from "../../../../src/tools/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Free website-to-markdown / generic scrape preview. Uses WEBCRAWL_TOOLS_API_KEY server-side only. */
export async function POST(req: Request): Promise<Response> {
  const gate = gateToolsRequest(req, "scrape");
  if (!gate.ok) return gate.response;

  const parsed = await parseUrlBody(req);
  if ("success" in parsed && parsed.success === false) {
    return json(parsed, parsed.status);
  }
  if (!("url" in parsed)) {
    return json(parsed, 400);
  }

  const result = await toolsScrapeMarkdown(parsed.url);
  if (!result.success) return json(result, result.status);
  return json({
    ...result,
    remainingIp: gate.rate.remainingIp,
    remainingFp: gate.rate.remainingFp,
    remainingDaily: gate.rate.remainingDaily,
  });
}
