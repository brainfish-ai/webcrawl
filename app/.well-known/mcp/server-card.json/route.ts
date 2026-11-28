import { getOrigin } from "../../../../src/mcp-oauth/metadata.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function mcpServerCard(origin: string) {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    protocolVersion: "2025-06-18",
    serverInfo: {
      name: "webcrawl",
      title: "Webcrawl MCP Server",
      version: "1.2.8",
      description:
        "Hosted MCP server for live web scraping, crawling, site mapping, web search, document parsing, and structured extraction.",
      homepage: origin,
      documentationUrl: `${origin}/docs/mcp`,
    },
    transport: {
      type: "streamable-http",
      endpoint: `${origin}/mcp`,
    },
    capabilities: {
      tools: { listChanged: false },
      resources: { subscribe: false, listChanged: false },
      prompts: { listChanged: false },
    },
    authentication: {
      type: "oauth2",
      authorizationServers: [origin],
      resourceMetadataUrl: `${origin}/.well-known/oauth-protected-resource/mcp`,
    },
    tools: [
      { name: "web_read", description: "Fetch any public URL and return clean Markdown or HTML." },
      { name: "web_search", description: "Search the live web and return structured results." },
      { name: "web_map", description: "Enumerate URLs on a domain from sitemaps and links." },
      { name: "web_crawl", description: "Crawl multiple pages across a website." },
      { name: "web_extract", description: "Extract structured JSON fields from web pages." },
      { name: "web_rerank", description: "Rerank search or document chunks by relevance." },
      { name: "web_parse", description: "Parse PDFs, DOCX, spreadsheets, and images to Markdown." },
      { name: "web_parse_status", description: "Check status of an async document parse job." },
      { name: "web_monitor", description: "Create or inspect page change monitors." },
      { name: "search_categories", description: "List supported structured search categories." },
    ],
  };
}

export function GET(req: Request): Response {
  const origin = getOrigin(req);
  return Response.json(mcpServerCard(origin), {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
