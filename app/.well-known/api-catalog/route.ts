import { getOrigin } from "../../../src/mcp-oauth/metadata.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function apiCatalog(origin: string) {
  return {
    linkset: [
      {
        anchor: `${origin}/v1`,
        "service-desc": [
          {
            href: `${origin}/openapi.yml`,
            type: "application/yaml",
          },
        ],
        "service-doc": [
          {
            href: `${origin}/docs`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${origin}/health`,
            type: "application/json",
          },
        ],
      },
    ],
  };
}

export function GET(req: Request): Response {
  const origin = getOrigin(req);
  return new Response(JSON.stringify(apiCatalog(origin)), {
    status: 200,
    headers: {
      "Content-Type": "application/linkset+json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
