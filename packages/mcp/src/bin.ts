#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebcrawlClient, resolveConfig } from "@webcrawl/client";
import { loadLocalEngineClient } from "./load-local-engine.js";
import { createServer, resolveSchemaProfile, type WebcrawlLikeClient } from "./server.js";

/** Suggest Node 24 when OpenSSL is below 3.5. stderr only (stdio MCP); never throws. */
function maybeNoticePostQuantumTls(): void {
  try {
    const raw = process.versions.openssl;
    if (!raw) return;
    const match = /^(\d+)\.(\d+)/.exec(raw);
    if (!match) return;
    const major = Number(match[1]);
    const minor = Number(match[2]);
    if (major > 3 || (major === 3 && minor >= 5)) return;
    process.stderr.write(
      "webcrawl-mcp: We recommend Node 24 LTS for post-quantum TLS (OpenSSL 3.5+).\n"
    );
  } catch {
    // ignore
  }
}

maybeNoticePostQuantumTls();

const cfg = resolveConfig();
let client: WebcrawlLikeClient;

if (cfg.effectiveMode === "local") {
  try {
    client = await loadLocalEngineClient();
    process.stderr.write(
      "webcrawl-mcp: running in zero-key LOCAL engine mode. Set WEBCRAWL_API_KEY (or run `webcrawl login`) to upgrade to webcrawl.app cloud.\n"
    );
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  }
} else {
  client = new WebcrawlClient({ apiKey: cfg.apiKey, baseUrl: cfg.baseUrl, userAgent: "webcrawl-mcp/0.1" });
}

await createServer(client, { schemaProfile: resolveSchemaProfile() }).connect(new StdioServerTransport());
