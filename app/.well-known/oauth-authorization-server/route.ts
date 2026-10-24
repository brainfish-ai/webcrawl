import { authorizationServerMetadata, getOrigin } from "../../../src/mcp-oauth/metadata.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  return Response.json(authorizationServerMetadata(getOrigin(req)), {
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" },
  });
}
