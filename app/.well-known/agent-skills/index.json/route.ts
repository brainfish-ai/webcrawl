import { getOrigin } from "../../../../src/mcp-oauth/metadata.js";
import { agentSkillsIndex } from "../../../../src/agent-skills/index.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const origin = getOrigin(req);
  return Response.json(agentSkillsIndex(origin), {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
