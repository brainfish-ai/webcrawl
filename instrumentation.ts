export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./src/ai-observability.js");
    await import("./src/posthog-logs.js");
  }
}
