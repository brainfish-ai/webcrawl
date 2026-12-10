/**
 * Client-side PostHog analytics helper for tools.
 * Loads PostHog lazily when env vars are set.
 */

let posthog: any = null;
let posthogLoaded = false;

function getPostHogConfig() {
  if (typeof window === "undefined") return null;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  if (!token || !host) return null;
  return { token, host };
}

async function loadPostHog() {
  if (posthogLoaded) return posthog;
  posthogLoaded = true;
  
  const config = getPostHogConfig();
  if (!config) return null;
  
  try {
    const ph = await import("posthog-js");
    posthog = ph.default;
    posthog.init(config.token, {
      api_host: config.host,
      capture_pageview: false, // We handle pageviews separately
      capture_pageleave: false,
      autocapture: false,
    });
    return posthog;
  } catch {
    return null;
  }
}

export function captureClientEvent(
  event: string,
  properties?: Record<string, string | number | boolean | null | undefined>
): void {
  void loadPostHog().then((ph) => {
    if (!ph) return;
    try {
      ph.capture(event, properties);
    } catch {
      // Analytics must never break the tool.
    }
  });
}
