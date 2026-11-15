/**
 * Hosted structured extraction through the Vercel AI Gateway.
 *
 * Used when /v1/extract (and scrape with prompt/schema) needs a custom shape.
 * The open-source engine only calls api.openai.com when OPENAI_API_KEY is set;
 * production relies on Gateway OIDC / AI_GATEWAY_API_KEY instead.
 */
import { createGateway } from "@ai-sdk/gateway";
import { generateObject, jsonSchema, type JSONSchema7 } from "ai";
import { withAiObservabilityTrace } from "../ai-observability.js";
import { hasCustomExtractRequest, isEmptyExtractResult } from "webcrawl/extract/structured.js";

/** Default: strong structured-output reliability at $0.10 / $0.50 per M tokens. */
export const DEFAULT_EXTRACT_MODEL = "anthropic/claude-haiku-5.5";
/** Gateway fallback when the primary model is unavailable or errors. */
export const DEFAULT_EXTRACT_FALLBACK_MODEL = "openai/gpt-6-luna";

/** Keep prompts bounded; long pages keep the head and a short tail for closing facts. */
export const EXTRACT_MARKDOWN_CHAR_LIMIT = 80_000;
const EXTRACT_MARKDOWN_TAIL = 8_000;

export type ExtractGatewayDeps = {
  generateObject: typeof generateObject;
  createGateway: typeof createGateway;
};

let deps: ExtractGatewayDeps = {
  generateObject,
  createGateway,
};

/** Test-only dependency injection. */
export function setExtractGatewayDepsForTests(next: Partial<ExtractGatewayDeps> | null): void {
  deps = {
    generateObject: next?.generateObject ?? generateObject,
    createGateway: next?.createGateway ?? createGateway,
  };
}

function gatewayKey(): string | undefined {
  return process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || undefined;
}

export function extractGatewayAvailable(): boolean {
  return Boolean(gatewayKey());
}

export function resolveExtractModel(): string {
  return (process.env.WEBCRAWL_EXTRACT_MODEL || DEFAULT_EXTRACT_MODEL).trim() || DEFAULT_EXTRACT_MODEL;
}

export function resolveExtractFallbackModel(primary: string): string | undefined {
  const raw = (process.env.WEBCRAWL_EXTRACT_FALLBACK_MODEL || DEFAULT_EXTRACT_FALLBACK_MODEL).trim();
  if (!raw || raw === primary) return undefined;
  return raw;
}

/** Truncate long Markdown while preserving the start and a short ending. */
export function truncateExtractMarkdown(markdown: string, limit = EXTRACT_MARKDOWN_CHAR_LIMIT): string {
  const text = String(markdown ?? "");
  if (text.length <= limit) return text;
  const tail = Math.min(EXTRACT_MARKDOWN_TAIL, Math.floor(limit / 4));
  const head = Math.max(0, limit - tail - 48);
  return `${text.slice(0, head)}\n\n…[truncated]…\n\n${text.slice(-tail)}`;
}

function asJsonSchema(schema?: Record<string, unknown>): JSONSchema7 {
  if (schema && typeof schema === "object" && !Array.isArray(schema)) {
    return schema as JSONSchema7;
  }
  // Prompt-only: ask for a JSON object the model can fill freely.
  return {
    type: "object",
    additionalProperties: true,
    properties: {},
  };
}

function systemPrompt(prompt?: string, hasSchema?: boolean): string {
  const lines = [
    "Extract structured facts from the web page Markdown.",
    "Only use facts that appear in the page. Do not invent values.",
    "If a field is missing on the page, omit it or use null / an empty array as appropriate.",
  ];
  if (hasSchema) {
    lines.push("Return a JSON object that matches the provided JSON Schema.");
  } else {
    lines.push("Return a concise JSON object that answers the user's request.");
  }
  if (prompt?.trim()) {
    lines.push(`Request: ${prompt.trim()}`);
  }
  return lines.join("\n");
}

export type GatewayExtractInput = {
  url: string;
  title?: string;
  markdown: string;
  prompt?: string;
  schema?: Record<string, unknown>;
  signal?: AbortSignal;
  /** Authenticated user UUID for PostHog AI trace attribution. */
  aiDistinctId?: string;
};

export type GatewayExtractResult = {
  data: Record<string, unknown>;
  model: string;
  empty: boolean;
};

/**
 * Runs generateObject through the AI Gateway.
 * Throws when gateway credentials are missing or the model call fails.
 */
export async function extractStructuredViaGateway(input: GatewayExtractInput): Promise<GatewayExtractResult> {
  if (!hasCustomExtractRequest(input.prompt, input.schema)) {
    return { data: {}, model: resolveExtractModel(), empty: true };
  }
  const key = gatewayKey();
  if (!key) {
    throw new Error("AI Gateway credentials not configured (AI_GATEWAY_API_KEY or VERCEL_OIDC_TOKEN)");
  }

  const modelId = resolveExtractModel();
  const fallback = resolveExtractFallbackModel(modelId);
  const markdown = truncateExtractMarkdown(input.markdown);
  const hasSchema = Boolean(input.schema && Object.keys(input.schema).length > 0);
  const gw = deps.createGateway({ apiKey: key });

  const provider = modelId.split("/", 1)[0] || "gateway";
  const result = await withAiObservabilityTrace(
    { distinctId: input.aiDistinctId, provider },
    () =>
      deps.generateObject({
        model: gw(modelId),
        schema: jsonSchema(asJsonSchema(input.schema)),
        schemaName: "webcrawl_extract",
        schemaDescription: input.prompt?.trim() || "Structured extraction from a web page",
        system: systemPrompt(input.prompt, hasSchema),
        prompt: [
          `URL: ${input.url}`,
          `Title: ${input.title || ""}`,
          "",
          "Page Markdown:",
          markdown,
        ].join("\n"),
        temperature: 0,
        maxRetries: 1,
        abortSignal: input.signal ?? AbortSignal.timeout(45_000),
        telemetry: {
          isEnabled: true,
          functionId: "webcrawl_extract",
          recordInputs: false,
          recordOutputs: false,
        },
        providerOptions: fallback
          ? {
              gateway: {
                models: [fallback],
              },
            }
          : undefined,
      })
  );

  const data =
    result.object && typeof result.object === "object" && !Array.isArray(result.object)
      ? (result.object as Record<string, unknown>)
      : {};
  return {
    data,
    model: modelId,
    empty: isEmptyExtractResult(data),
  };
}
