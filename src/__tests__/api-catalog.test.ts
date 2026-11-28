import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import nextConfig from "../../next.config.mjs";
import { GET } from "../../app/.well-known/api-catalog/route.js";
import { GET as getAgentCard } from "../../app/.well-known/agent-card.json/route.js";
import { GET as getAgentSkillsIndex } from "../../app/.well-known/agent-skills/index.json/route.js";
import { GET as getWebcrawlSkillMd } from "../../app/.well-known/agent-skills/webcrawl/SKILL.md/route.js";
import { GET as getMcpServerCard } from "../../app/.well-known/mcp/server-card.json/route.js";
import { GET as getBotAuthDirectory } from "../../app/.well-known/http-message-signatures-directory/route.js";
import { GET as getAuthMd } from "../../app/auth.md/route.js";
import { AGENT_SKILLS_SCHEMA, agentSkillsIndex } from "../agent-skills/index.js";
import {
  computeJwkThumbprint,
  signBotRequestHeaders,
  verifyEd25519SignatureBase,
  type Ed25519Jwk,
} from "../web-bot-auth.js";
import { buildWebMcpTools, registerWebMcpTools, type WebMcpTool } from "../webmcp.js";
import { middleware } from "../../middleware.js";
import { NextRequest } from "next/server.js";

describe("/.well-known/api-catalog", () => {
  it("returns RFC 9727 linkset+json with service-desc, service-doc, and status", async () => {
    const req = new Request("https://webcrawl.app/.well-known/api-catalog", {
      headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
    });
    const res = GET(req);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^application\/linkset\+json/);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");

    const body = (await res.json()) as {
      linkset: Array<{
        anchor: string;
        "service-desc": Array<{ href: string; type: string }>;
        "service-doc": Array<{ href: string; type: string }>;
        status: Array<{ href: string; type: string }>;
      }>;
    };
    assert.ok(Array.isArray(body.linkset));
    assert.equal(body.linkset.length, 1);

    const entry = body.linkset[0];
    assert.equal(entry.anchor, "https://webcrawl.app/v1");
    assert.deepEqual(entry["service-desc"], [
      { href: "https://webcrawl.app/openapi.yml", type: "application/yaml" },
    ]);
    assert.deepEqual(entry["service-doc"], [
      { href: "https://webcrawl.app/docs", type: "text/html" },
    ]);
    assert.deepEqual(entry.status, [
      { href: "https://webcrawl.app/health", type: "application/json" },
    ]);
  });

  it("respects forwarded host and proto headers", async () => {
    const req = new Request("http://localhost:3000/.well-known/api-catalog", {
      headers: {
        "x-forwarded-host": "preview.webcrawl.app",
        "x-forwarded-proto": "https",
      },
    });
    const res = GET(req);
    const body = (await res.json()) as {
      linkset: Array<{
        anchor: string;
        "service-desc": Array<{ href: string; type: string }>;
      }>;
    };
    assert.equal(body.linkset[0].anchor, "https://preview.webcrawl.app/v1");
    assert.equal(
      body.linkset[0]["service-desc"][0].href,
      "https://preview.webcrawl.app/openapi.yml"
    );
  });
});

describe("homepage Link response headers", () => {
  it("exposes RFC 8288 / RFC 9727 Link relations on /", async () => {
    const resolved =
      typeof nextConfig === "function"
        ? await nextConfig("phase-production-build", { defaultConfig: {} })
        : nextConfig;
    const rules = await resolved.headers?.();
    assert.ok(Array.isArray(rules));
    const rootRule = rules.find((r) => r.source === "/");
    assert.ok(rootRule, "expected headers rule for /");
    const linkHeader = rootRule.headers.find((h) => h.key.toLowerCase() === "link");
    assert.ok(linkHeader, "expected Link header on /");
    assert.match(linkHeader.value, /<\/\.well-known\/api-catalog>;\s*rel="api-catalog"/);
    assert.match(linkHeader.value, /<\/openapi\.yml>;\s*rel="service-desc"/);
    assert.match(linkHeader.value, /<\/docs>;\s*rel="service-doc"/);
    assert.match(linkHeader.value, /<\/llms\.txt>;\s*rel="describedby"/);
  });
});

describe("/auth.md", () => {
  it("serves Markdown with an H1 containing auth.md and registration details", async () => {
    const req = new Request("https://webcrawl.app/auth.md", {
      headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
    });
    const res = getAuthMd(req);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^text\/markdown/);
    const body = await res.text();
    assert.match(body, /^# .*auth\.md/m);
    assert.match(body, /https:\/\/webcrawl\.app\/oauth\/register/);
    assert.match(body, /https:\/\/webcrawl\.app\/\.well-known\/oauth-authorization-server/);
  });

  it("is exempted from the md-mirror rewrite middleware", () => {
    const res = middleware(new NextRequest("https://webcrawl.app/auth.md"));
    assert.equal(res.headers.get("x-middleware-rewrite"), null);
  });
});

describe("/.well-known/agent-card.json", () => {
  it("returns A2A Agent Card JSON with supportedInterfaces, capabilities, and skills", async () => {
    const req = new Request("https://webcrawl.app/.well-known/agent-card.json", {
      headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
    });
    const res = getAgentCard(req);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json/);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");

    const body = (await res.json()) as {
      name: string;
      version: string;
      description: string;
      supportedInterfaces: Array<{ url: string; protocolBinding: string }>;
      capabilities: Record<string, unknown>;
      skills: Array<{ id: string; name: string; description: string }>;
    };
    assert.equal(body.name, "Webcrawl");
    assert.ok(body.version);
    assert.ok(body.description);
    assert.ok(Array.isArray(body.supportedInterfaces) && body.supportedInterfaces.length > 0);
    assert.equal(body.supportedInterfaces[0].url, "https://webcrawl.app/mcp");
    assert.ok(body.supportedInterfaces[0].protocolBinding);
    assert.ok(body.capabilities);
    assert.ok(Array.isArray(body.skills) && body.skills.length > 0);
    for (const skill of body.skills) {
      assert.ok(skill.id);
      assert.ok(skill.name);
      assert.ok(skill.description);
    }
  });
});

describe("/.well-known/agent-skills/index.json", () => {
  it("returns v0.2.0 discovery index with matching sha256 digest for SKILL.md", async () => {
    const indexReq = new Request("https://webcrawl.app/.well-known/agent-skills/index.json", {
      headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
    });
    const indexRes = getAgentSkillsIndex(indexReq);
    assert.equal(indexRes.status, 200);
    assert.match(indexRes.headers.get("content-type") ?? "", /^application\/json/);

    const indexBody = (await indexRes.json()) as ReturnType<typeof agentSkillsIndex>;
    assert.equal(indexBody.$schema, AGENT_SKILLS_SCHEMA);
    assert.ok(Array.isArray(indexBody.skills) && indexBody.skills.length > 0);

    const entry = indexBody.skills[0];
    assert.match(entry.name, /^[a-z0-9-]+$/);
    assert.equal(entry.type, "skill-md");
    assert.ok(entry.description);
    assert.equal(entry.url, "https://webcrawl.app/.well-known/agent-skills/webcrawl/SKILL.md");

    const skillRes = getWebcrawlSkillMd(
      new Request(entry.url, { headers: { host: "webcrawl.app", "x-forwarded-proto": "https" } })
    );
    assert.equal(skillRes.status, 200);
    assert.match(skillRes.headers.get("content-type") ?? "", /^text\/markdown/);
    const skillText = await skillRes.text();
    const expectedDigest = `sha256:${crypto.createHash("sha256").update(skillText, "utf8").digest("hex")}`;
    assert.equal(entry.digest, expectedDigest);
  });

  it("exempts /.well-known/*.md from the md-mirror rewrite middleware", () => {
    const res = middleware(
      new NextRequest("https://webcrawl.app/.well-known/agent-skills/webcrawl/SKILL.md")
    );
    assert.equal(res.headers.get("x-middleware-rewrite"), null);
  });
});

describe("/.well-known/mcp/server-card.json", () => {
  it("returns SEP-1649 MCP Server Card with serverInfo, transport, and capabilities", async () => {
    const req = new Request("https://webcrawl.app/.well-known/mcp/server-card.json", {
      headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
    });
    const res = getMcpServerCard(req);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json/);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");

    const body = (await res.json()) as {
      serverInfo: { name: string; version: string };
      transport: { type: string; endpoint: string };
      capabilities: { tools: unknown; resources: unknown; prompts: unknown };
    };
    assert.equal(body.serverInfo.name, "webcrawl");
    assert.ok(body.serverInfo.version);
    assert.equal(body.transport.type, "streamable-http");
    assert.equal(body.transport.endpoint, "https://webcrawl.app/mcp");
    assert.ok(body.capabilities.tools);
    assert.ok(body.capabilities.resources);
    assert.ok(body.capabilities.prompts);
  });
});

describe("/.well-known/http-message-signatures-directory and Web Bot Auth", () => {
  it("publishes Ed25519 JWKS with valid RFC 9421 directory signature", async () => {
    const req = new Request("https://webcrawl.app/.well-known/http-message-signatures-directory", {
      headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
    });
    const res = getBotAuthDirectory(req);
    assert.equal(res.status, 200);
    assert.equal(
      res.headers.get("content-type"),
      "application/http-message-signatures-directory+json"
    );

    const sigInput = res.headers.get("signature-input") ?? "";
    const sig = res.headers.get("signature") ?? "";
    assert.match(sigInput, /^sig1=\("@authority";req\);alg="ed25519";/);
    assert.match(sigInput, /tag="http-message-signatures-directory"/);

    const body = (await res.json()) as { keys: Ed25519Jwk[] };
    assert.ok(Array.isArray(body.keys) && body.keys.length >= 1);
    const jwk = body.keys[0];
    assert.equal(jwk.kty, "OKP");
    assert.equal(jwk.crv, "Ed25519");
    assert.ok(jwk.x);
    assert.equal(jwk.kid, computeJwkThumbprint(jwk.x));

    const sigParams = sigInput.replace(/^sig1=/, "");
    const base = `"@authority";req: webcrawl.app\n"@signature-params": ${sigParams}`;
    assert.equal(verifyEd25519SignatureBase(base, sig, jwk), true);
  });

  it("signs outbound bot requests with Signature-Agent, Signature-Input, and Signature", async () => {
    const dirRes = getBotAuthDirectory(
      new Request("https://webcrawl.app/.well-known/http-message-signatures-directory", {
        headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
      })
    );
    const { keys } = (await dirRes.json()) as { keys: Ed25519Jwk[] };
    const headers = signBotRequestHeaders({
      url: "https://example.com/docs",
      signatureAgent: "https://webcrawl.app",
      nowSeconds: 1750105829,
      nonce: "test-nonce",
    });

    assert.equal(headers["Signature-Agent"], '"https://webcrawl.app"');
    assert.match(
      headers["Signature-Input"],
      /^sig1=\("@authority" "signature-agent"\);alg="ed25519";/
    );
    assert.match(headers["Signature-Input"], /tag="web-bot-auth"/);

    const sigParams = headers["Signature-Input"].replace(/^sig1=/, "");
    const base = `"@authority": example.com\n"signature-agent": "https://webcrawl.app"\n"@signature-params": ${sigParams}`;
    assert.equal(verifyEd25519SignatureBase(base, headers.Signature, keys[0]), true);
  });
});

describe("WebMCP client registration", () => {
  it("registers site tools on navigator.modelContext with AbortController signal and cleans up on abort", async () => {
    const registered: Array<{ tool: WebMcpTool; signal?: AbortSignal }> = [];
    const cleanup = registerWebMcpTools({
      modelContext: {
        registerTool(tool, options) {
          registered.push({ tool, signal: options?.signal });
        },
      },
    });

    assert.ok(registered.length >= 3);
    for (const entry of registered) {
      assert.ok(entry.tool.name);
      assert.ok(entry.tool.description);
      assert.equal(entry.tool.inputSchema.type, "object");
      assert.equal(typeof entry.tool.execute, "function");
      assert.ok(entry.signal instanceof AbortSignal);
      assert.equal(entry.signal.aborted, false);
    }

    cleanup();
    for (const entry of registered) {
      assert.equal(entry.signal?.aborted, true);
    }
  });

  it("executes navigate and search tools cleanly", async () => {
    const navigated: string[] = [];
    const tools = buildWebMcpTools({
      navigate: (path) => navigated.push(path),
    });

    const navTool = tools.find((t) => t.name === "webcrawl_navigate");
    assert.ok(navTool);
    const navRes = await navTool.execute({ page: "docs" });
    assert.deepEqual(navedOr(navigated), ["/docs"]);
    assert.match(navRes.content[0].text, /\/docs/);

    const searchTool = tools.find((t) => t.name === "webcrawl_search_tools_and_docs");
    assert.ok(searchTool);
    const searchRes = await searchTool.execute({ query: "mcp" });
    assert.match(searchRes.content[0].text, /server-card\.json/);
  });
});

function navedOr(paths: string[]): string[] {
  return paths;
}
