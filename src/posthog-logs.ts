import { SeverityNumber } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

export const posthogLoggerProvider =
  token && host
    ? new LoggerProvider({
        resource: resourceFromAttributes({
          "service.name": "webcrawl-api",
        }),
        processors: [
          new BatchLogRecordProcessor({
            exporter: new OTLPLogExporter({
              url: `${host.replace(/\/+$/, "")}/i/v1/logs`,
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              timeoutMillis: 2_000,
            }),
          }),
        ],
      })
    : null;

if (!posthogLoggerProvider && process.env.NODE_ENV !== "production") {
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

// Keep this isolated from existing application loggers so only records added here leave the app.
const posthogLogger = posthogLoggerProvider?.getLogger("webcrawl.posthog") ?? null;

type ApiRequestCompletion = {
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
};

export function logApiRequestCompletion(record: ApiRequestCompletion): void {
  posthogLogger?.emit({
    body: "api request completed",
    severityNumber: record.statusCode >= 500 ? SeverityNumber.ERROR : SeverityNumber.INFO,
    attributes: {
      event: "api_request_completed",
      method: record.method,
      route: record.route,
      status_code: record.statusCode,
      duration_ms: record.durationMs,
      outcome: record.statusCode >= 500 ? "error" : "success",
    },
  });
}

export async function flushPostHogLogs(): Promise<void> {
  await posthogLoggerProvider?.forceFlush().catch(() => undefined);
}

