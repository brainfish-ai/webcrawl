import { getOrigin } from "../../../src/mcp-oauth/metadata.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function agentCard(origin: string) {
  return {
    name: "Webcrawl",
    version: "1.2.8",
    description:
      "Open-source web access engine for AI agents. Scrape, crawl, map, search, and extract clean Markdown and structured data from any public URL or document.",
    url: `${origin}/mcp`,
    provider: {
      organization: "Brainfish",
      url: origin,
    },
    documentationUrl: `${origin}/docs`,
    supportedInterfaces: [
      {
        url: `${origin}/mcp`,
        protocolBinding: "HTTP+JSON",
        protocolVersion: "1.0",
      },
      {
        url: `${origin}/v1`,
        protocolBinding: "HTTP+JSON",
        protocolVersion: "1.0",
      },
    ],
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json", "text/markdown"],
    skills: [
      {
        id: "scrape",
        name: "Scrape Web Page",
        description: "Fetch any public URL and return clean, LLM-ready Markdown, HTML, or metadata.",
        tags: ["scrape", "markdown", "web"],
      },
      {
        id: "crawl",
        name: "Crawl Website",
        description: "Discover and extract Markdown across multiple pages of a domain.",
        tags: ["crawl", "spider", "site"],
      },
      {
        id: "map",
        name: "Map Site URLs",
        description: "Enumerate URLs on a domain from sitemaps, robots.txt, and link graphs.",
        tags: ["map", "sitemap", "urls"],
      },
      {
        id: "search",
        name: "Web Search",
        description: "Search the live web and return structured results with optional page content.",
        tags: ["search", "web"],
      },
      {
        id: "extract",
        name: "Structured Extraction",
        description: "Extract typed JSON fields from web pages using a JSON schema or prompt.",
        tags: ["extract", "json", "schema"],
      },
      {
        id: "parse",
        name: "Parse Documents",
        description: "Parse PDFs, DOCX, spreadsheets, and images into Markdown.",
        tags: ["parse", "pdf", "documents"],
      },
    ],
  };
}

export function GET(req: Request): Response {
  const origin = getOrigin(req);
  return Response.json(agentCard(origin), {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
