"use client";

import posthog from "posthog-js";
import { useCallback, useState } from "react";
import { api, type Json } from "./types";

export type RunState =
  | { status: "idle" }
  | { status: "busy" }
  | { status: "done"; data: Json; ms: number; credits?: number; cached: boolean }
  | { status: "error"; message: string; data?: Json; ms?: number };

/** Run one POST request for a tool view and keep its outcome for the result panel. */
export function useRun(after?: () => Promise<void> | void) {
  const [state, setState] = useState<RunState>({ status: "idle" });

  const run = useCallback(
    async (endpoint: string, body: Json) => {
      setState({ status: "busy" });
      const t0 = performance.now();
      try {
        const { res, data } = await api(endpoint, { method: "POST", body });
        const ms = Math.round(performance.now() - t0);
        if (!res.ok || data.success === false) {
          const message =
            res.status === 402
              ? "You're out of credits for this month. They reset on your next billing date."
              : data.error || `The request failed (${res.status}).`;
          setState({ status: "error", message, data, ms });
        } else {
          const layer = res.headers.get("X-Cache-Layer") || data?.data?.cacheLayer || data?.cacheLayer;
          const header = res.headers.get("X-Credits-Charged");
          const credits = header !== null ? Number(header) : typeof data.creditsCharged === "number" ? data.creditsCharged : undefined;
          const cached = Boolean(layer && layer !== "miss");
          setState({ status: "done", data, ms, credits, cached });
          posthog.capture("tool_run_completed", {
            tool_endpoint: endpoint,
            cache_hit: cached,
            ...(typeof credits === "number" ? { credits_charged: credits } : {}),
          });
        }
      } catch (err) {
        setState({
          status: "error",
          message: `Couldn't reach Webcrawl. Check your connection and try again. (${err instanceof Error ? err.message : String(err)})`,
        });
      } finally {
        await after?.();
      }
    },
    [after],
  );

  return { state, run };
}
