import crypto from "node:crypto";

export const AGENT_SKILLS_SCHEMA = "https://schemas.agentskills.io/discovery/0.2.0/schema.json";

export function renderWebcrawlSkillMd(origin: string): string {
  return `---
name: webcrawl
description: Scrape, crawl, map, search, and extract structured data from any public URL or document using the Webcrawl API and hosted MCP server.
---

# Webcrawl

Turn any website, document, or web search into clean, LLM-ready Markdown and structured JSON via ${origin}.

## Capabilities

- **Scrape (\`POST ${origin}/v1/scrape\`):** Fetch a single URL and return clean Markdown, HTML, links, or metadata.
- **Crawl (\`POST ${origin}/v1/crawl\`):** Discover and extract Markdown across multiple pages of a domain.
- **Map (\`POST ${origin}/v1/map\`):** Enumerate URLs on a domain from sitemaps, \`robots.txt\`, and link graphs.
- **Search (\`POST ${origin}/v1/search\`):** Search the live web and return structured results with optional page content.
- **Extract (\`POST ${origin}/v1/extract\`):** Extract typed JSON fields from web pages using a JSON schema or prompt.
- **Parse (\`POST ${origin}/v1/parse\`):** Convert PDFs, DOCX, spreadsheets, and images into Markdown.

## Authentication

Send an API key or OAuth Bearer token:

- \`Authorization: Bearer <token>\`
- \`X-API-Key: <key>\`

See ${origin}/auth.md for agent registration and OAuth 2.1 / PKCE discovery, ${origin}/openapi.yml for the OpenAPI 3.1 specification, and ${origin}/mcp for the hosted MCP server.
`;
}

export function sha256Digest(content: string): string {
  return `sha256:${crypto.createHash("sha256").update(content, "utf8").digest("hex")}`;
}

export function agentSkillsIndex(origin: string) {
  const skillMd = renderWebcrawlSkillMd(origin);
  return {
    $schema: AGENT_SKILLS_SCHEMA,
    skills: [
      {
        name: "webcrawl",
        type: "skill-md",
        description:
          "Scrape, crawl, map, search, and extract clean Markdown and structured data from any public URL or document.",
        url: `${origin}/.well-known/agent-skills/webcrawl/SKILL.md`,
        digest: sha256Digest(skillMd),
      },
    ],
  };
}
