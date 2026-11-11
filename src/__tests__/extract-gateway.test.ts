import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { afterEach, describe, it } from "node:test";
import handler from "../../api/index.js";
import { sendOtpCode, verifyOtpCode } from "../auth/index.js";
import {
  DEFAULT_EXTRACT_FALLBACK_MODEL,
  DEFAULT_EXTRACT_MODEL,
  resolveExtractFallbackModel,
  resolveExtractModel,
  setExtractGatewayDepsForTests,
  truncateExtractMarkdown,
  EXTRACT_MARKDOWN_CHAR_LIMIT,
} from "../extract/gateway.js";
import {
  extractSucceeded,
  hostedExtractWebsiteData,
  publicExtractData,
} from "../extract/hosted.js";
import { setCachedPage, sha256 } from "../engine/cache.js";

async function invokeApi(options: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
}): Promise<{
  status: number;
  headers: Record<string, string>;
  json: Record<string, unknown>;
}> {
  const rawBody = options.body ? JSON.stringify(options.body) : "";
  const stream = Readable.from(rawBody ? [Buffer.from(rawBody, "utf8")] : []);
  const req = Object.assign(stream, {
    method: options.method,
    url: options.url,
    headers: {
      host: "localhost:3000",
      "content-type": "application/json",
      ...(options.headers || {}),
    },
    socket: { remoteAddress: "127.0.0.1" },
  }) as unknown as IncomingMessage;

  let statusCode = 200;
  let responseHeaders: Record<string, string> = {};
  const chunks: Buffer[] = [];

  const res = {
    writeHead(status: number, hdrs?: Record<string, string>) {
      statusCode = status;
      if (hdrs) {
        responseHeaders = Object.fromEntries(
          Object.entries(hdrs).map(([k, v]) => [k.toLowerCase(), String(v)])
        );
      }
      return this;
    },
    end(chunk?: string | Buffer) {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
    },
  } as unknown as ServerResponse;

  await handler(req, res);
  const text = Buffer.concat(chunks).toString("utf8");
  return {
    status: statusCode,
    headers: responseHeaders,
    json: text ? (JSON.parse(text) as Record<string, unknown>) : {},
  };
}

describe("extract gateway helpers", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    setExtractGatewayDepsForTests(null);
  });

  it("defaults to Claude Haiku 5.5 with GPT-6 Luna fallback", () => {
    delete process.env.WEBCRAWL_EXTRACT_MODEL;
    delete process.env.WEBCRAWL_EXTRACT_FALLBACK_MODEL;
    assert.equal(DEFAULT_EXTRACT_MODEL, "anthropic/claude-haiku-5.5");
    assert.equal(DEFAULT_EXTRACT_FALLBACK_MODEL, "openai/gpt-6-luna");
    assert.equal(resolveExtractModel(), DEFAULT_EXTRACT_MODEL);
    assert.equal(resolveExtractFallbackModel(DEFAULT_EXTRACT_MODEL), DEFAULT_EXTRACT_FALLBACK_MODEL);
  });

  it("honours WEBCRAWL_EXTRACT_MODEL override", () => {
    process.env.WEBCRAWL_EXTRACT_MODEL = "openai/gpt-6-luna";
    assert.equal(resolveExtractModel(), "openai/gpt-6-luna");
    assert.equal(resolveExtractFallbackModel("openai/gpt-6-luna"), undefined);
  });

  it("truncates long markdown with head and tail", () => {
    const md = "A".repeat(EXTRACT_MARKDOWN_CHAR_LIMIT + 5_000);
    const out = truncateExtractMarkdown(md);
    assert.ok(out.length <= EXTRACT_MARKDOWN_CHAR_LIMIT);
    assert.ok(out.includes("…[truncated]…"));
    assert.equal(out.startsWith("A"), true);
    assert.equal(out.endsWith("A"), true);
  });

  it("calls generateObject with jsonSchema and gateway fallback models", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    let seenModel: unknown;
    let seenProviderOptions: unknown;
    let seenSchema: unknown;

    setExtractGatewayDepsForTests({
      createGateway: ((() => {
        const gw = (id: string) => ({ modelId: id });
        return gw;
      }) as unknown) as typeof import("@ai-sdk/gateway").createGateway,
      generateObject: (async (opts: Record<string, unknown>) => {
        seenModel = opts.model;
        seenProviderOptions = opts.providerOptions;
        seenSchema = opts.schema;
        return { object: { plans: [{ name: "Pro", monthlyPrice: 20 }] } };
      }) as unknown as typeof import("ai").generateObject,
    });

    const result = await hostedExtractWebsiteData("https://example.com/pricing", {
      prompt: "List each plan with its monthly price.",
      schema: {
        type: "object",
        properties: {
          plans: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                monthlyPrice: { type: "number" },
              },
            },
          },
        },
      },
      markdown: "# Pricing\n\nPro is $20/mo.\n",
      title: "Pricing",
      bypassCache: true,
    });

    assert.equal(extractSucceeded(result), true);
    assert.deepEqual(publicExtractData(result).plans, [{ name: "Pro", monthlyPrice: 20 }]);
    assert.deepEqual(seenModel, { modelId: DEFAULT_EXTRACT_MODEL });
    assert.deepEqual(seenProviderOptions, {
      gateway: { models: [DEFAULT_EXTRACT_FALLBACK_MODEL] },
    });
    assert.ok(seenSchema);
  });

  it("marks empty model output as extractEmpty", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    setExtractGatewayDepsForTests({
      createGateway: ((() => (id: string) => ({ modelId: id })) as unknown) as typeof import("@ai-sdk/gateway").createGateway,
      generateObject: (async () => ({ object: {} })) as unknown as typeof import("ai").generateObject,
    });

    const result = await hostedExtractWebsiteData("https://example.com", {
      prompt: "Extract nothing useful",
      markdown: "# Empty\n",
      bypassCache: true,
    });
    assert.equal(result.extractEmpty, true);
    assert.equal(extractSucceeded(result), false);
  });
});

describe("POST /v1/extract billing", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    setExtractGatewayDepsForTests(null);
  });

  async function apiKey(): Promise<string> {
    const email = `extract.${Date.now()}@brainfish.ai`;
    const otp = await sendOtpCode(email, "127.0.0.1");
    const verified = await verifyOtpCode(email, otp.devCode!, { name: "Extract Tester" });
    assert.ok(verified.apiKey);
    return verified.apiKey!;
  }

  it("charges 0 when extraction returns empty data", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    setExtractGatewayDepsForTests({
      createGateway: ((() => (id: string) => ({ modelId: id })) as unknown) as typeof import("@ai-sdk/gateway").createGateway,
      generateObject: (async () => ({ object: {} })) as unknown as typeof import("ai").generateObject,
    });

    const key = await apiKey();
    const url = `https://example.com/empty-${Date.now()}`;
    setCachedPage(url, "all", {
      title: "Example",
      markdown: "# Example Domain\n\nThis domain is for use in documentation examples.",
      links: [],
      statusCode: 200,
      contentHash: sha256("example"),
    });

    const res = await invokeApi({
      method: "POST",
      url: "/v1/extract",
      headers: { authorization: `Bearer ${key}` },
      body: { url, prompt: "List pricing plans" },
    });

    assert.equal(res.status, 200);
    assert.equal(res.json.success, false);
    assert.equal(res.headers["x-credits-charged"], "0");
    assert.equal((res.json.credits as { charged: number }).charged, 0);
  });

  it("charges 3 on a successful miss and 1 when structured data is reused from cache", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    setExtractGatewayDepsForTests({
      createGateway: ((() => (id: string) => ({ modelId: id })) as unknown) as typeof import("@ai-sdk/gateway").createGateway,
      generateObject: (async () => ({
        object: { title: "Example Domain", summary: "Docs example" },
      })) as unknown as typeof import("ai").generateObject,
    });

    const key = await apiKey();
    const url = `https://extract.test.invalid/ok-${Date.now()}`;
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        "<html><head><title>Example Domain</title></head><body><h1>Example Domain</h1><p>Docs example.</p></body></html>",
        { status: 200, headers: { "content-type": "text/html" } }
      )) as unknown as typeof fetch;

    try {
      const miss = await invokeApi({
        method: "POST",
        url: "/v1/extract",
        headers: { authorization: `Bearer ${key}`, "x-no-cache": "true" },
        body: { url, prompt: "Summarise the page", bypassCache: true },
      });
      assert.equal(miss.status, 200);
      assert.equal(miss.json.success, true);
      assert.equal(miss.headers["x-credits-charged"], "3");

      const hit = await invokeApi({
        method: "POST",
        url: "/v1/extract",
        headers: { authorization: `Bearer ${key}` },
        body: { url, prompt: "Summarise the page" },
      });
      assert.equal(hit.status, 200);
      assert.equal(hit.json.success, true);
      assert.equal(hit.json.cached, true);
      assert.equal(hit.headers["x-credits-charged"], "1");
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe("GET /health version", () => {
  it("reports the installed webcrawl engine version", async () => {
    const { ENGINE_VERSION } = await import("../engine-version.js");
    const res = await invokeApi({ method: "GET", url: "/health" });
    assert.equal(res.status, 200);
    assert.equal(res.json.status, "ok");
    assert.equal(res.json.version, ENGINE_VERSION);
    assert.notEqual(res.json.version, "unknown");
    assert.match(String(res.json.version), /^\d+\.\d+\.\d+/);
  });
});
