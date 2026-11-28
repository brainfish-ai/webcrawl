import { getOrigin } from "../../src/mcp-oauth/metadata.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function renderAuthMd(origin: string): string {
  return `# Webcrawl auth.md

Authentication and registration guide for AI agents connecting to Webcrawl (${origin}).

## Audience

This document is for autonomous AI agents, MCP clients, and automated workflows authenticating with the Webcrawl API and hosted MCP server.

## Discovery Metadata

- **OAuth Protected Resource Metadata:** ${origin}/.well-known/oauth-protected-resource
- **MCP Protected Resource Metadata:** ${origin}/.well-known/oauth-protected-resource/mcp
- **OAuth Authorization Server Metadata:** ${origin}/.well-known/oauth-authorization-server
- **API Catalog:** ${origin}/.well-known/api-catalog
- **OpenAPI Specification:** ${origin}/openapi.yml

## Registration & Authentication Methods

### 1. OAuth 2.1 Dynamic Client Registration (MCP & Agents)

Webcrawl supports RFC 7591 dynamic client registration with Authorization Code + PKCE (S256):

- **Registration Endpoint:** \`POST ${origin}/oauth/register\`
- **Authorization Endpoint:** \`GET ${origin}/oauth/authorize\`
- **Token Endpoint:** \`POST ${origin}/oauth/token\`
- **Revocation Endpoint:** \`POST ${origin}/oauth/revoke\`
- **Grant Types:** \`authorization_code\`, \`refresh_token\`
- **Code Challenge Method:** \`S256\`
- **Scopes:** \`search\`, \`scrape\`, \`crawl\`, \`extract\`

Register a client by posting \`redirect_uris\` (https, loopback http, or an app scheme) and optional \`client_name\` as JSON to \`${origin}/oauth/register\`, then complete the PKCE authorization flow to obtain a Bearer token.

### 2. Verified Email OTP + API Key Provisioning

Agents or users can also sign in with a verified email one-time code and provision API keys:

- **Send OTP:** \`POST ${origin}/v1/auth/otp/send\` with \`{"email": "user@example.com"}\`
- **Verify OTP:** \`POST ${origin}/v1/auth/otp/verify\` with \`{"email": "user@example.com", "code": "..."}\`
- **Create API Key:** \`POST ${origin}/v1/account/keys\` (using the session or existing key)

## Credential Usage

Send the issued OAuth access token or API key (\`wc_live_...\`) on requests:

- **HTTP REST API (\`${origin}/v1/*\`):** \`Authorization: Bearer <token>\` or \`X-API-Key: <key>\`
- **Hosted MCP Server (\`${origin}/mcp\`):** \`Authorization: Bearer <token>\`
`;
}

export function GET(req: Request): Response {
  const origin = getOrigin(req);
  return new Response(renderAuthMd(origin), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
