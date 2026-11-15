import crypto from "node:crypto";
import { OpenTelemetry } from "@ai-sdk/otel";
import { trace } from "@opentelemetry/api";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { PostHogSpanProcessor } from "@posthog/ai/otel";
import { registerTelemetry } from "ai";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

export const posthogSpanProcessor =
  token && host
    ? new PostHogSpanProcessor({
        projectToken: token,
        host,
        privacyMode: true,
      })
    : null;

if (posthogSpanProcessor) {
  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      "service.name": "webcrawl-api",
    }),
    spanProcessors: [posthogSpanProcessor],
  });
  sdk.start();
  registerTelemetry(new OpenTelemetry());
} else if (process.env.NODE_ENV !== "production") {
  if (!token) {
    console.warn(
      "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured"
    );
  }
  if (!host) {
    console.warn(
      "NEXT_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_HOST is configured"
    );
  }
}

const tracer = trace.getTracer("webcrawl.ai-observability");
const processAiSessionId = crypto.randomUUID();
const FLUSH_TIMEOUT_MS = 2_000;

async function flushAiObservability(): Promise<void> {
  if (!posthogSpanProcessor) return;

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      posthogSpanProcessor.forceFlush(),
      new Promise<void>((_, reject) => {
        timeout = setTimeout(() => reject(new Error("PostHog AI trace flush timed out")), FLUSH_TIMEOUT_MS);
      }),
    ]);
  } catch {
    // Observability delivery must not affect a successful extraction.
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export function withAiObservabilityTrace<T>(
  input: { distinctId?: string; provider: string },
  callback: () => Promise<T>
): Promise<T> {
  if (!posthogSpanProcessor) return callback();

  return tracer.startActiveSpan(
    "gen_ai.extract",
    {
      attributes: {
        "gen_ai.operation.name": "generate_object",
        "$ai_session_id": processAiSessionId,
        "$ai_trace_name": "webcrawl_extract",
        "$ai_provider": input.provider,
        ...(input.distinctId ? { "posthog.distinct_id": input.distinctId } : {}),
      },
    },
    async (span) => {
      try {
        return await callback();
      } finally {
        span.end();
        await flushAiObservability();
      }
    }
  );
}
