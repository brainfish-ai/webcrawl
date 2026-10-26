/**
 * Durable interact run.
 *
 *   startBrowser → open page → one step per action → read page → charge → stop
 *
 * The workflow body only orchestrates (no Node APIs). Each `"use step"`
 * function runs with full Node access and its result is persisted, so a
 * replay never re-clicks a button that already ran.
 *
 * Every step streams `RunEvent`s to the run's writable so the app can draw
 * a live trace. The first failed action stops the run; later actions are
 * reported as skipped, never as completed.
 */
import { FatalError, getWritable, getWorkflowMetadata } from "workflow";
import type { InteractAction } from "../src/interact/validate.js";
import { describeAction } from "../src/interact/validate.js";
import type { RunEvent, Span } from "../src/interact/spans.js";

export interface InteractRunInput {
  url: string;
  actions: InteractAction[];
  userId?: string | null;
  apiKeyId?: string | null;
  userAgent?: string;
  /** Sandbox lifetime cap; billing is per started minute actually used. Default 120. */
  sessionSeconds?: number;
}

export interface InteractActionResult {
  step: number;
  type: string;
  selector?: string;
  status: "ok" | "failed" | "skipped";
  durationMs?: number;
  error?: string;
  value?: unknown;
}

export interface InteractRunResult {
  success: boolean;
  url: string;
  finalUrl?: string;
  title: string;
  markdown: string;
  links: string[];
  statusCode: number | null;
  actions: InteractActionResult[];
  failedStep?: number;
  error?: string;
  credits: { charged: number; remaining?: number; used?: number; limit?: number };
  durationMs: number;
}

type Handle = import("../src/interact/driver.js").BrowserHandle;

/* --------------------------------- steps ---------------------------------- */

async function emit(events: RunEvent[]) {
  "use step";
  const writer = getWritable<RunEvent>().getWriter();
  try {
    for (const e of events) await writer.write(e);
  } finally {
    writer.releaseLock();
  }
}

async function closeStream() {
  "use step";
  await getWritable<RunEvent>().close();
}

async function startBrowserStep(t0: number, userAgent?: string, sessionSeconds = 120): Promise<{ handle?: Handle; span: Span; startedAt?: number }> {
  "use step";
  const { startBrowser } = await import("../src/interact/driver.js");
  const startMs = Date.now() - t0;
  const writer = getWritable<RunEvent>().getWriter();
  await writer.write({ type: "span", span: { id: "setup", kind: "setup", label: "Start browser", status: "running", startMs } });
  try {
    const handle = await startBrowser({ userAgent, timeoutMs: sessionSeconds * 1000 });
    const startedAt = Date.now();
    const span: Span = { id: "setup", kind: "setup", label: "Start browser", status: "ok", startMs, durationMs: startedAt - t0 - startMs };
    await writer.write({ type: "span", span });
    return { handle, span, startedAt };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const span: Span = {
      id: "setup",
      kind: "setup",
      label: "Start browser",
      status: "failed",
      startMs,
      durationMs: Date.now() - t0 - startMs,
      error: msg === "browser_unavailable" ? "No browser is available on this server" : msg,
    };
    await writer.write({ type: "span", span });
    return { span };
  } finally {
    writer.releaseLock();
  }
}
// Starting a sandbox is safe to retry once if the API blips.
startBrowserStep.maxRetries = 1;

interface ActionStepResult {
  ok: boolean;
  span: Span;
  url?: string;
  title?: string;
  status?: number | null;
  value?: unknown;
  html?: string;
}

async function browserAction(
  handle: Handle,
  t0: number,
  span: { id: string; kind: Span["kind"]; label: string; detail?: string },
  action: Record<string, unknown> & { type: string }
): Promise<ActionStepResult> {
  "use step";
  const { runBrowserStep } = await import("../src/interact/driver.js");
  const startMs = Date.now() - t0;
  const writer = getWritable<RunEvent>().getWriter();
  await writer.write({ type: "span", span: { ...span, status: "running", startMs } });
  const r = await runBrowserStep(handle, action);
  const done: Span = {
    ...span,
    status: r.ok ? "ok" : "failed",
    startMs,
    durationMs: Date.now() - t0 - startMs,
    ...(r.ok ? {} : { error: r.error || "Action failed" }),
  };
  await writer.write({ type: "span", span: done });
  writer.releaseLock();
  return { ok: r.ok, span: done, url: r.url, title: r.title, status: r.data?.status, value: r.data?.value, html: r.data?.html };
}
// Clicking twice is not idempotent: never retry a browser action.
browserAction.maxRetries = 0;

async function toMarkdown(html: string, url: string): Promise<{ title: string; markdown: string; links: string[] }> {
  "use step";
  const { fastHtmlToMarkdown } = await import("../src/engine/markdown.js");
  const parsed = fastHtmlToMarkdown(html, url);
  return { title: parsed.title, markdown: parsed.markdown, links: parsed.links };
}

async function chargeStep(input: {
  runId: string;
  userId?: string | null;
  apiKeyId?: string | null;
  url: string;
  latencyMs: number;
  actionsRun: number;
  failed: boolean;
  sessionMs: number;
}): Promise<InteractRunResult["credits"]> {
  "use step";
  if (input.actionsRun === 0) return { charged: 0 };
  const { finalizeMeteredRequest } = await import("../src/billing/index.js");
  const { db } = await import("../src/db/index.js");
  const user = input.userId ? await db.getUserById(input.userId) : null;
  const meter = await finalizeMeteredRequest({
    auth: {
      authenticated: Boolean(user),
      isSystemKey: false,
      isAnonymousAllowed: !user,
      user: user ?? undefined,
      apiKey: input.apiKeyId ? ({ id: input.apiKeyId } as never) : undefined,
    },
    costInput: { endpoint: "/v1/interact", sessionMs: input.sessionMs },
    targetUrlOrQuery: input.url,
    statusCode: input.failed ? 422 : 200,
    cacheHit: false,
    cacheLayer: "miss",
    latencyMs: input.latencyMs,
    requestId: `interact:${input.runId}`,
    metadata: { runId: input.runId, actionsRun: input.actionsRun, failed: input.failed, sessionMs: input.sessionMs },
  });
  return { charged: meter.creditsCharged, remaining: meter.creditsRemaining, used: meter.creditsUsed, limit: meter.creditsLimit };
}
// A charge must never be applied twice.
chargeStep.maxRetries = 0;

async function stopBrowserStep(handle: Handle) {
  "use step";
  const { stopBrowser } = await import("../src/interact/driver.js");
  await stopBrowser(handle);
}

async function now(): Promise<number> {
  "use step";
  return Date.now();
}

/* -------------------------------- workflow -------------------------------- */

export async function interactWorkflow(input: InteractRunInput): Promise<InteractRunResult> {
  "use workflow";
  const { workflowRunId: runId } = getWorkflowMetadata();
  const t0 = await now();

  await emit([{ type: "run", runId, kind: "interact", url: input.url, startedAt: t0 }]);

  const results: InteractActionResult[] = input.actions.map((a, i) => ({
    step: i + 1,
    type: a.type,
    selector: a.selector,
    status: "skipped",
  }));

  const skipAll = async (from: number, reason: string) => {
    const spans: RunEvent[] = [];
    for (let i = from; i < input.actions.length; i++) {
      const a = input.actions[i]!;
      spans.push({
        type: "span",
        span: { id: `action-${i + 1}`, kind: "action", label: describeAction(a), detail: a.selector, status: "skipped", startMs: 0, error: reason },
      });
    }
    spans.push({ type: "span", span: { id: "read", kind: "read", label: "Read page", status: "skipped", startMs: 0 } });
    if (spans.length) await emit(spans);
  };

  const setup = await startBrowserStep(t0, input.userAgent, input.sessionSeconds ?? 120);
  if (!setup.handle) {
    await emit([{ type: "span", span: { id: "open", kind: "open", label: "Open page", detail: input.url, status: "skipped", startMs: 0 } }]);
    await skipAll(0, "Browser did not start");
    const error = setup.span.error || "Browser did not start";
    await emit([{ type: "done", status: "failed", error }]);
    await closeStream();
    // No browser ran, so nothing is charged. Surface as a hard failure.
    throw new FatalError(error);
  }
  const handle = setup.handle;

  let failedStep: number | undefined;
  let error: string | undefined;
  let finalUrl: string | undefined;
  let title = "";
  let markdown = "";
  let links: string[] = [];
  let statusCode: number | null = null;
  let actionsRun = 0;

  try {
    const open = await browserAction(handle, t0, { id: "open", kind: "open", label: "Open page", detail: input.url }, { type: "goto", url: input.url });
    statusCode = open.status ?? null;
    if (!open.ok) {
      error = `Could not open page: ${open.span.error}`;
      await skipAll(0, "Page did not open");
    } else {
      for (let i = 0; i < input.actions.length; i++) {
        const a = input.actions[i]!;
        const r = await browserAction(
          handle,
          t0,
          { id: `action-${i + 1}`, kind: "action", label: describeAction(a), detail: a.selector },
          { ...a, type: a.type }
        );
        actionsRun += 1;
        const value = r.value !== undefined ? r.value : a.type === "extract" ? r.html : undefined;
        results[i] = {
          ...results[i]!,
          status: r.ok ? "ok" : "failed",
          durationMs: r.span.durationMs,
          ...(r.ok ? {} : { error: r.span.error }),
          ...(value !== undefined ? { value } : {}),
        };
        if (!r.ok) {
          failedStep = i + 1;
          error = `Step ${i + 1} (${a.type}${a.selector ? ` ${a.selector}` : ""}) failed: ${r.span.error}`;
          await skipAll(i + 1, `Stopped after step ${i + 1} failed`);
          break;
        }
      }

      if (failedStep === undefined) {
        const read = await browserAction(handle, t0, { id: "read", kind: "read", label: "Read page" }, { type: "snapshot" });
        finalUrl = read.url;
        if (read.ok && read.html) {
          const parsed = await toMarkdown(read.html, read.url || input.url);
          title = parsed.title || read.title || "";
          markdown = parsed.markdown;
          links = parsed.links;
        } else if (!read.ok) {
          error = `Could not read page: ${read.span.error}`;
        }
      }
    }
  } finally {
    await stopBrowserStep(handle);
  }

  const stoppedAt = await now();
  const latencyMs = stoppedAt - t0;
  // Bill the time the sandbox was actually alive (start → stop), capped at the session limit.
  const sessionMs = Math.min(
    Math.max(0, stoppedAt - (setup.startedAt ?? t0)),
    (input.sessionSeconds ?? 120) * 1000
  );
  const chargeStart = latencyMs;
  const credits = await chargeStep({
    runId,
    userId: input.userId,
    apiKeyId: input.apiKeyId,
    url: input.url,
    latencyMs,
    actionsRun,
    failed: Boolean(error),
    sessionMs,
  });
  const durationMs = (await now()) - t0;
  await emit([
    {
      type: "span",
      span: {
        id: "charge",
        kind: "charge",
        label: credits.charged ? `Charge ${credits.charged} credits` : "No charge",
        status: "ok",
        startMs: chargeStart,
        durationMs: durationMs - chargeStart,
      },
    },
    { type: "done", status: error ? "failed" : "completed", ...(error ? { error } : {}) },
  ]);
  await closeStream();

  return {
    success: !error,
    url: input.url,
    finalUrl,
    title,
    markdown,
    links,
    statusCode,
    actions: results,
    failedStep,
    error,
    credits,
    durationMs,
  };
}
