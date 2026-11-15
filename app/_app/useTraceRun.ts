"use client";

import posthog from "posthog-js";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RunEvent, Span } from "../../src/interact/spans";
import { foldSpans } from "../../src/interact/spans";
import { api, type Json } from "./types";
import type { RunState } from "./useRun";

export interface TraceState {
  runId?: string;
  spans: Span[];
  /** Client clock (ms) when the run started streaming; drives running bars. */
  startedAt?: number;
  live: boolean;
}

const EMPTY: TraceState = { spans: [], live: false };

/**
 * Runs an interact or crawl request as an async run and follows it:
 * POST { async: true } → stream span events (NDJSON) → fetch the final result.
 * The result panel gets the same RunState as other tools; the trace view gets spans as they land.
 */
export function useTraceRun(after?: () => Promise<void> | void) {
  const [state, setState] = useState<RunState>({ status: "idle" });
  const [trace, setTrace] = useState<TraceState>(EMPTY);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(
    async (endpoint: string, body: Json) => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setState({ status: "busy" });
      setTrace({ spans: [], live: true });
      const t0 = performance.now();
      const elapsed = () => Math.round(performance.now() - t0);

      try {
        const { res, data } = await api(endpoint, { method: "POST", body: { ...body, async: true } });
        if (!res.ok && res.status !== 202) {
          // Rejected before a run started (bad input, no credits, no browser).
          const skipped: Span[] = Array.isArray(data.actionsExecuted)
            ? data.actionsExecuted.map((a: Json, i: number) => ({
                id: `action-${i + 1}`,
                kind: "action" as const,
                label: `${a.type}${a.selector ? ` ${a.selector}` : ""}`,
                status: "skipped" as const,
                startMs: 0,
              }))
            : [];
          setTrace({ spans: skipped, live: false });
          setState({
            status: "error",
            message:
              res.status === 402
                ? "You're out of credits for this month. They reset on your next billing date."
                : data.error || `The request failed (${res.status}).`,
            data,
            ms: elapsed(),
          });
          return;
        }

        const runId = String(data.id);
        setTrace((t) => ({ ...t, runId }));
        const events: RunEvent[] = [];
        let received = 0;

        // Follow the stream; the server ends it after a while, so resume from where we left off.
        for (let attempt = 0; attempt < 20 && !ac.signal.aborted; attempt++) {
          const r = await fetch(`/v1/runs/${encodeURIComponent(runId)}?stream=1&startIndex=${received}`, {
            credentials: "same-origin",
            signal: ac.signal,
          });
          if (!r.ok || !r.body) break;
          const reader = r.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          let finished = false;
          let timedOut = false;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let nl: number;
            while ((nl = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (!line) continue;
              let ev: Json;
              try {
                ev = JSON.parse(line);
              } catch {
                continue;
              }
              if (ev.type === "timeout") {
                timedOut = true;
                continue;
              }
              if (ev.type === "error") {
                finished = true;
                continue;
              }
              received += 1;
              events.push(ev as RunEvent);
              if (ev.type === "run") setTrace((t) => ({ ...t, startedAt: Date.now() }));
              if (ev.type === "span") setTrace((t) => ({ ...t, spans: foldSpans(events) }));
              if (ev.type === "done") finished = true;
            }
          }
          if (finished || !timedOut) break;
        }
        if (ac.signal.aborted) return;

        // Final status + result. The run record can lag the stream by a moment.
        let view: Json = {};
        for (let i = 0; i < 10; i++) {
          ({ data: view } = await api(`/v1/runs/${encodeURIComponent(runId)}`));
          if (view.status !== "running" && view.status !== "pending") break;
          await new Promise((r) => setTimeout(r, 400));
        }
        if (ac.signal.aborted) return;

        const spans: Span[] = Array.isArray(view.spans) && view.spans.length ? view.spans : foldSpans(events);
        setTrace({ runId, spans, live: false });
        const result: Json | undefined = view.result;
        const credits = typeof result?.credits?.charged === "number" ? result.credits.charged : undefined;
        if (view.status === "completed" && result?.success !== false) {
          setState({ status: "done", data: view, ms: elapsed(), credits, cached: false });
          posthog.capture("async_tool_run_completed", {
            tool_endpoint: endpoint,
            ...(typeof credits === "number" ? { credits_charged: credits } : {}),
          });
        } else {
          setState({
            status: "error",
            message:
              result?.error ||
              view.error ||
              (view.status === "running" ? "The run is still going. Check back on it from the API with its id." : "The run failed."),
            data: view,
            ms: elapsed(),
          });
        }
      } catch (err) {
        if (ac.signal.aborted) return;
        setTrace((t) => ({ ...t, live: false }));
        setState({
          status: "error",
          message: `Couldn't reach Webcrawl. Check your connection and try again. (${err instanceof Error ? err.message : String(err)})`,
        });
      } finally {
        if (!ac.signal.aborted) await after?.();
      }
    },
    [after],
  );

  return { state, trace, run };
}
