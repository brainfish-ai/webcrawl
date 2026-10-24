#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebcrawlClient, resolveConfig } from "@webcrawl/client";
import { createServer } from "./server.js";

const cfg = resolveConfig();
if (!cfg.apiKey) {
  // stdout belongs to the protocol; warn on stderr only.
  process.stderr.write("webcrawl-mcp: no API key. Set WEBCRAWL_API_KEY (or run `webcrawl login`). Calls may be rejected.\n");
}
const client = new WebcrawlClient({ apiKey: cfg.apiKey, baseUrl: cfg.baseUrl, userAgent: "webcrawl-mcp/0.1" });
await createServer(client).connect(new StdioServerTransport());
