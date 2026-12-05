import type { IncomingMessage } from "node:http";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createWebcrawlMcpServer } from "@webcrawl/mcp";
import { WebcrawlClient } from "@webcrawl/client";
import { resolveRequestAuth } from "../auth/index.js";
import { runWithRequestAnalyticsContext } from "../request-analytics-context.js";
import { getOrigin, wwwAuthenticate } from "./metadata.js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-session-id, mcp-protocol-version, accept, x-user-timezone",
  "Access-Control-Expose-Headers": "WWW-Authenticate, mcp-session-id",
};

export function withCors(res: Response): Response {
  for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
  return res;
}

function unauthorized(origin: string, message: string): Response {
  return withCors(
    new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32001, message }, id: null }), {
      status: 401,
      headers: { "Content-Type": "application/json", "WWW-Authenticate": wwwAuthenticate(origin) },
    })
  );
}

/**
 * Hosted MCP endpoint (stateless Streamable HTTP). The bearer token (an OAuth
 * `wc_mcp_` token or a `wc_live_` key) is validated here, then forwarded to the
 * regular /v1 API so credits, activity logs and revocation behave identically.
 */
export async function handleMcpRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return withCors(new Response(null, { status: 204 }));
  const origin = getOrigin(req);

  const header = req.headers.get("authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token || !/^wc_(mcp|live)_/.test(token)) {
    return unauthorized(origin, "Authentication required");
  }
  const auth = await resolveRequestAuth({ headers: { authorization: `Bearer ${token}` } } as unknown as IncomingMessage);
  if (!auth.authenticated || !auth.user) {
    return unauthorized(origin, auth.error || "Invalid token");
  }

  const inboundUa = (req.headers.get("user-agent") || "").slice(0, 200);
  const mcpClientName = auth.mcpClientName || undefined;
  // Tag internal /v1 calls so metering attributes them as MCP (matches local
  // `@webcrawl/mcp` which sends user-agent: webcrawl-mcp/0.1).
  const userAgent = `webcrawl-mcp/hosted${inboundUa ? ` (${inboundUa})` : ""}`.slice(
    0,
    300
  );

  return runWithRequestAnalyticsContext(
    {
      path: "/mcp",
      source: "mcp",
      userAgent,
      mcpClientName,
    },
    async () => {
      const apiBase = (process.env.WEBCRAWL_INTERNAL_URL || origin).replace(/\/+$/, "");
      const client = new WebcrawlClient({
        apiKey: token,
        baseUrl: apiBase,
        timezone: req.headers.get("x-user-timezone") || undefined,
        userAgent,
      });
      const server = createWebcrawlMcpServer(client);
      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      await server.connect(transport);
      try {
        return withCors(await transport.handleRequest(req));
      } finally {
        // Stateless: nothing outlives the request.
        void transport.close().catch(() => undefined);
      }
    }
  );
}
