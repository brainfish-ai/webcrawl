import { getOrigin } from "../../../../../src/mcp-oauth/metadata.js";
import { renderWebcrawlSkillMd } from "../../../../../src/agent-skills/index.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const origin = getOrigin(req);
  return new Response(renderWebcrawlSkillMd(origin), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
