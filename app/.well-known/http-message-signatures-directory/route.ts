import { getOrigin } from "../../../src/mcp-oauth/metadata.js";
import { getWebBotAuthJwks, signDirectoryResponse } from "../../../src/web-bot-auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const origin = getOrigin(req);
  const authority = new URL(origin).host;
  const jwks = getWebBotAuthJwks();
  const sigHeaders = signDirectoryResponse(authority);

  return new Response(JSON.stringify(jwks), {
    status: 200,
    headers: {
      "Content-Type": "application/http-message-signatures-directory+json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
      ...sigHeaders,
    },
  });
}
