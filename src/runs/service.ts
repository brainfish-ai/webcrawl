/**
 * Starts, waits on and reads durable interact / crawl workflow runs.
 *
 * Ownership: every run is started with an `owner` attribute derived from the
 * caller's auth. Reads compare it to the reader's owner key and answer 404 on
 * a mismatch, so run ids can't be used to peek at other accounts' runs.
 */
import type { RunEvent, Span } from "../interact/spans.js";
import { foldSpans } from "../interact/spans.js";
// Static imports on purpose: the workflow builder discovers workflows by
// tracing imports from route entrypoints and does not follow dynamic import().
import { start, getRun } from "workflow/api";
import { getWorld } from "workflow/runtime";
import { interactWorkflow, type InteractRunInput, type InteractRunResult } from "../../workflows/interact.js";
import { crawlWorkflow, type CrawlRunInput, type CrawlRunResult } from "../../workflows/crawl.js";
import { parseWorkflow, type ParseRunInput, type ParseRunResult } from "../../workflows/parse.js";

export type RunKind = "interact" | "crawl" | "parse";
export type RunStatus = "pending" | "running" | "completed" | "failed" | "cancelled";

/** Sync requests wait this long before handing back a run id (route maxDuration is 60s). */
export const SYNC_WAIT_MS = 55_000;
/** Longest a single NDJSON stream response stays open; clients resume with `startIndex`. */
export const STREAM_MAX_MS = 55_000;

export const CRAWL_SYNC_MAX_PAGES = 25;
export const CRAWL_ASYNC_DEFAULT_PAGES = 100;
export const CRAWL_ASYNC_MAX_PAGES = 1000;

/** Page budget for a crawl request: sync stays small enough to finish in one response. */
export function resolveCrawlPages(requested: unknown, asyncMode: boolean): number {
  const n = Math.floor(Number(requested));
  if (!Number.isFinite(n) || n < 1) return asyncMode ? CRAWL_ASYNC_DEFAULT_PAGES : 5;
  return Math.min(asyncMode ? CRAWL_ASYNC_MAX_PAGES : CRAWL_SYNC_MAX_PAGES, n);
}

export function ownerKey(auth: { user?: { id: string } | null; isSystemKey?: boolean }): string {
  if (auth.user?.id) return `user:${auth.user.id}`;
  return auth.isSystemKey ? "system" : "anonymous";
}

export function kindFromWorkflowName(name: string): RunKind | undefined {
  if (/interact/i.test(name)) return "interact";
  if (/crawl/i.test(name)) return "crawl";
  if (/parse/i.test(name)) return "parse";
  return undefined;
}

type AnyRun = import("workflow/api").Run<unknown>;

export async function startInteractRun(input: InteractRunInput, owner: string): Promise<AnyRun> {
  return (await start(interactWorkflow, [input], { attributes: { owner, kind: "interact" } })) as AnyRun;
}

export async function startCrawlRun(input: CrawlRunInput, owner: string): Promise<AnyRun> {
  return (await start(crawlWorkflow, [input], { attributes: { owner, kind: "crawl" } })) as AnyRun;
}

export async function startParseRun(input: ParseRunInput, owner: string): Promise<AnyRun> {
  return (await start(parseWorkflow, [input], { attributes: { owner, kind: "parse" } })) as AnyRun;
}

export type WaitResult<T> =
  | { state: "completed"; value: T }
  | { state: "failed"; error: string }
  | { state: "running" };

/** Waits for a run's return value, giving up (not failing) after `ms`. */
export async function waitForRun<T>(run: AnyRun, ms = SYNC_WAIT_MS): Promise<WaitResult<T>> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<WaitResult<T>>((resolve) => {
    timer = setTimeout(() => resolve({ state: "running" }), ms);
  });
  const done = (run.returnValue as Promise<T>).then(
    (value): WaitResult<T> => ({ state: "completed", value }),
    (err: unknown): WaitResult<T> => ({ state: "failed", error: errorMessage(err) })
  );
  try {
    return await Promise.race([done, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reads the run's events until the stream closes, a `done` event arrives, or
 * `deadlineMs` passes (a running run's stream stays open, so never read it
 * unbounded on a request path).
 */
export async function collectEvents(run: AnyRun, deadlineMs: number, startIndex = 0): Promise<RunEvent[]> {
  const reader = run.getReadable<RunEvent>({ startIndex }).getReader();
  const events: RunEvent[] = [];
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), deadlineMs);
  });
  try {
    for (;;) {
      const r = await Promise.race([reader.read(), timeout]);
      if (r === "timeout" || r.done) break;
      events.push(r.value);
      if (r.value.type === "done") break;
    }
  } catch {
    // A missing/expired stream just means no spans to show.
  } finally {
    clearTimeout(timer);
    reader.cancel().catch(() => {});
  }
  return events;
}

export interface RunLookup {
  run: AnyRun;
  kind?: RunKind;
  status: RunStatus;
  createdAt?: Date;
  completedAt?: Date;
}

/** Loads a run the caller owns. Returns undefined when it doesn't exist or belongs to someone else. */
export async function getOwnedRun(id: string, owner: string): Promise<RunLookup | undefined> {
  if (!/^[A-Za-z0-9_-]{6,128}$/.test(id)) return undefined;
  let record: { attributes?: Record<string, string>; workflowName?: string; status?: string; createdAt?: Date; completedAt?: Date };
  try {
    const world = await getWorld();
    record = (await world.runs.get(id, { resolveData: "none" })) as typeof record;
  } catch {
    return undefined;
  }
  if (!record || record.attributes?.owner !== owner) return undefined;
  return {
    run: getRun(id) as AnyRun,
    kind: (record.attributes?.kind as RunKind | undefined) ?? kindFromWorkflowName(record.workflowName ?? ""),
    status: (record.status as RunStatus) ?? "pending",
    createdAt: record.createdAt,
    completedAt: record.completedAt,
  };
}

export interface RunView {
  success: boolean;
  id: string;
  kind?: RunKind;
  status: RunStatus;
  createdAt?: string;
  completedAt?: string;
  spans: Span[];
  result?: InteractRunResult | CrawlRunResult | ParseRunResult;
  error?: string;
}

/** Status + folded spans + result (when finished) for `GET /v1/runs/:id`. */
export async function describeRun(id: string, lookup: RunLookup): Promise<RunView> {
  const terminal = lookup.status === "completed" || lookup.status === "failed" || lookup.status === "cancelled";
  // Finished runs have a closed stream, so a longer deadline only matters if it was never closed.
  const events = await collectEvents(lookup.run, terminal ? 3_000 : 1_500);
  const doneEvent = events.find((e): e is Extract<RunEvent, { type: "done" }> => e.type === "done");
  let result: RunView["result"];
  let error = doneEvent?.error;
  if (lookup.status === "completed") {
    const r = await waitForRun<InteractRunResult | CrawlRunResult>(lookup.run, 5_000);
    if (r.state === "completed") result = r.value;
  } else if (lookup.status === "failed" && !error) {
    const r = await waitForRun(lookup.run, 2_000);
    if (r.state === "failed") error = r.error;
  }
  return {
    success: lookup.status !== "failed" && lookup.status !== "cancelled" && result?.success !== false,
    id,
    kind: lookup.kind,
    status: lookup.status,
    ...(lookup.createdAt ? { createdAt: new Date(lookup.createdAt).toISOString() } : {}),
    ...(lookup.completedAt ? { completedAt: new Date(lookup.completedAt).toISOString() } : {}),
    spans: foldSpans(events),
    ...(result ? { result } : {}),
    ...(error ? { error } : {}),
  };
}

/**
 * The run's events as NDJSON (one RunEvent per line). Ends when the run
 * finishes or after STREAM_MAX_MS; a client that is cut off resumes with
 * `?startIndex=<events received>`.
 */
export function runEventsAsNdjson(run: AnyRun, startIndex = 0): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let reader: ReadableStreamDefaultReader<RunEvent> | undefined;
  let timer: NodeJS.Timeout | undefined;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      reader = run.getReadable<RunEvent>({ startIndex }).getReader();
      timer = setTimeout(() => {
        controller.enqueue(encoder.encode(`${JSON.stringify({ type: "timeout" })}\n`));
        reader?.cancel().catch(() => {});
        controller.close();
      }, STREAM_MAX_MS);
    },
    async pull(controller) {
      try {
        const r = await reader!.read();
        if (r.done) {
          clearTimeout(timer);
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(`${JSON.stringify(r.value)}\n`));
        if (r.value.type === "done") {
          clearTimeout(timer);
          reader!.cancel().catch(() => {});
          controller.close();
        }
      } catch (err) {
        clearTimeout(timer);
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify({ type: "error", error: errorMessage(err) })}\n`));
          controller.close();
        } catch {
          // already closed by the timeout
        }
      }
    },
    cancel() {
      clearTimeout(timer);
      reader?.cancel().catch(() => {});
    },
  });
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    // WorkflowRunFailedError wraps the step's error; prefer the root message.
    const cause = (err as { cause?: unknown }).cause;
    if (cause instanceof Error && cause.message) return cause.message;
    return err.message;
  }
  return String(err);
}
