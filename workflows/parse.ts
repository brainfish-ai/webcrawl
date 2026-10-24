/**
 * Durable file parse for big PDFs and long audio/video.
 *
 *   fetch + inspect → page batches (PDF) | transcribe (media) | parse (other) → charge
 *
 * Steps take the file URL, not its bytes, so the event log stays small; each step
 * downloads the file again (CDN-cached in practice). PDF batches go through
 * `parseFile`, so each batch is cached by content hash and a retried run reuses them.
 */
import { getWritable, getWorkflowMetadata } from "workflow";
import type { RunEvent, Span, SpanKind } from "../src/interact/spans.js";
import type { ParseMeta } from "../src/parse/types.js";
import { mergePdfChunks, pdfBatches, type Chunk } from "../src/parse/merge.js";

export interface ParseRunInput {
  url: string;
  ocr?: "auto" | "force" | "off";
  pages?: number[];
  maxOcrPages?: number;
  language?: string;
  captions?: string;
  describeVideo?: boolean;
  bypassCache?: boolean;
  userId?: string | null;
  apiKeyId?: string | null;
}

export interface ParseRunResult {
  success: boolean;
  url: string;
  title: string;
  markdown: string;
  metadata: { parse: ParseMeta & { contentHash: string } };
  latencyMs: number;
  error?: string;
  credits: { charged: number; baseCredits?: number; used?: number; remaining?: number; limit?: number };
}

interface Inspected {
  kind: string;
  mime: string;
  bytes: number;
  contentHash: string;
  fileName?: string;
  pageCount?: number;
  pagesNeedingOcr?: number[];
  title?: string;
}

/* --------------------------------- steps ---------------------------------- */

async function now(): Promise<number> {
  "use step";
  return Date.now();
}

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

async function span(writer: WritableStreamDefaultWriter<RunEvent>, s: Span) {
  await writer.write({ type: "span", span: s });
}

async function download(url: string) {
  const { fetchResource } = await import("../src/engine/fetcher.js");
  const { maxDownloadBytes } = await import("../src/parse/limits.js");
  const res = await fetchResource(url, { timeoutMs: 120_000, maxBytes: maxDownloadBytes() });
  if (res.status >= 400) throw new Error(`File request failed with HTTP ${res.status}`);
  const fileName = new URL(res.url || url).pathname.split("/").pop() || undefined;
  return { ...res, fileName };
}

async function inspectStep(url: string, t0: number): Promise<Inspected> {
  "use step";
  const { detectFileKind } = await import("../src/parse/detect.js");
  const { contentHash, isBinaryKind } = await import("../src/parse/index.js");
  const writer = getWritable<RunEvent>().getWriter();
  const startMs = Date.now() - t0;
  await span(writer, { id: "fetch", kind: "fetch", label: "Download file", detail: url, status: "running", startMs });
  try {
    const res = await download(url);
    const { kind, mime } = detectFileKind({ bytes: res.body, contentType: res.contentType, fileName: res.fileName });
    if (!isBinaryKind(kind)) throw new Error(`Not a supported file (${kind}); use /v1/scrape for web pages`);
    const out: Inspected = {
      kind,
      mime,
      bytes: res.body.byteLength,
      contentHash: contentHash(res.body),
      fileName: res.fileName,
    };
    if (kind === "pdf") {
      const { pdfPageInfo } = await import("../src/parse/pdf.js");
      Object.assign(out, pdfPageInfo(res.body));
    }
    const size = `${(out.bytes / 1e6).toFixed(1)} MB`;
    await span(writer, {
      id: "fetch",
      kind: "fetch",
      label: "Download file",
      detail: out.pageCount ? `${kind.toUpperCase()}, ${out.pageCount} pages, ${size}` : `${kind}, ${size}`,
      status: "ok",
      startMs,
      durationMs: Date.now() - t0 - startMs,
    });
    return out;
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await span(writer, { id: "fetch", kind: "fetch", label: "Download file", detail: url, status: "failed", startMs, durationMs: Date.now() - t0 - startMs, error });
    throw err;
  } finally {
    writer.releaseLock();
  }
}
inspectStep.maxRetries = 2;

/** One parseFile call (a PDF page batch, a transcript, or a whole file), wrapped in a span. */
async function parseStep(
  input: ParseRunInput,
  t0: number,
  s: { id: string; kind: SpanKind; label: string; pages?: number[] }
): Promise<Chunk> {
  "use step";
  const { parseFile } = await import("../src/parse/index.js");
  const writer = getWritable<RunEvent>().getWriter();
  const startMs = Date.now() - t0;
  await span(writer, { id: s.id, kind: s.kind, label: s.label, status: "running", startMs });
  try {
    const res = await download(input.url);
    const r = await parseFile(
      { bytes: res.body, contentType: res.contentType, fileName: res.fileName },
      {
        ocr: input.ocr,
        pages: s.pages,
        maxOcrPages: input.maxOcrPages,
        language: input.language,
        captions: input.captions,
        describeVideo: input.describeVideo,
        bypassCache: input.bypassCache,
      }
    );
    const ocrCount = r.meta.pagesOcr?.length ?? 0;
    const skipped = r.meta.pagesSkipped?.length ?? 0;
    const detail = [
      r.meta.pagesNative?.length ? `${r.meta.pagesNative.length} read` : "",
      ocrCount ? `${ocrCount} OCR (${r.meta.ocrProvider})` : "",
      skipped ? `${skipped} skipped` : "",
      r.meta.durationSeconds ? `${Math.round(r.meta.durationSeconds / 60)} min via ${r.meta.transcriptProvider}` : "",
      r.cached ? "saved copy" : "",
    ]
      .filter(Boolean)
      .join(", ");
    const empty = r.markdown.length === 0;
    await span(writer, {
      id: s.id,
      kind: ocrCount ? "ocr" : s.kind,
      label: s.label,
      detail: detail || undefined,
      status: empty ? "failed" : "ok",
      startMs,
      durationMs: Date.now() - t0 - startMs,
      ...(empty ? { error: r.meta.warnings[0] || "No content" } : {}),
    });
    return { title: r.title, markdown: r.markdown, meta: r.meta, cached: r.cached };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await span(writer, { id: s.id, kind: s.kind, label: s.label, status: "failed", startMs, durationMs: Date.now() - t0 - startMs, error });
    throw err;
  } finally {
    writer.releaseLock();
  }
}
// Parsing is idempotent and batch results are cached, so a retry is cheap.
parseStep.maxRetries = 1;

async function chargeStep(input: {
  runId: string;
  userId?: string | null;
  apiKeyId?: string | null;
  url: string;
  meta: ParseMeta;
  cached: boolean;
  latencyMs: number;
}): Promise<ParseRunResult["credits"]> {
  "use step";
  const { finalizeMeteredRequest } = await import("../src/billing/index.js");
  const { parseUsageFromMeta } = await import("../src/parse/index.js");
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
    costInput: {
      endpoint: "/v1/parse",
      parse: input.cached ? { kind: input.meta.kind, method: "native" } : parseUsageFromMeta(input.meta),
    },
    targetUrlOrQuery: input.url,
    cacheHit: input.cached,
    cacheLayer: input.cached ? "postgres" : "miss",
    latencyMs: input.latencyMs,
    requestId: `parse:${input.runId}`,
    metadata: { runId: input.runId, parse: { kind: input.meta.kind, method: input.meta.method, pagesOcr: input.meta.pagesOcr?.length ?? 0 } },
  });
  return {
    charged: meter.creditsCharged,
    baseCredits: meter.baseCredits,
    used: meter.creditsUsed,
    remaining: meter.creditsRemaining,
    limit: meter.creditsLimit,
  };
}
chargeStep.maxRetries = 0;

/* -------------------------------- workflow -------------------------------- */

const PDF_BATCH_PAGES = 20;
/** Batches run in parallel this many at a time (keeps OCR provider rate limits sane). */
const PDF_PARALLEL = 3;

export async function parseWorkflow(input: ParseRunInput): Promise<ParseRunResult> {
  "use workflow";
  const { workflowRunId: runId } = getWorkflowMetadata();
  const t0 = await now();
  await emit([{ type: "run", runId, kind: "parse", url: input.url, startedAt: t0 }]);

  let info: Inspected;
  try {
    info = await inspectStep(input.url, t0);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await emit([{ type: "done", status: "failed", error }]);
    await closeStream();
    throw err;
  }

  let merged: { title: string; markdown: string; meta: ParseMeta };
  let allCached = false;
  try {
    if (info.kind === "pdf" && info.pageCount) {
      const batches = pdfBatches(info.pageCount, input.pages, PDF_BATCH_PAGES);
      const chunks: Chunk[] = [];
      for (let i = 0; i < batches.length; i += PDF_PARALLEL) {
        const group = batches.slice(i, i + PDF_PARALLEL);
        const done = await Promise.all(
          group.map((pages, j) =>
            parseStep(input, t0, {
              id: `pages-${i + j + 1}`,
              kind: "read",
              label: pages.length === 1 ? `Page ${pages[0]}` : `Pages ${pages[0]}–${pages[pages.length - 1]}`,
              pages,
            })
          )
        );
        chunks.push(...done);
      }
      merged = mergePdfChunks(chunks, info);
      allCached = chunks.every((c) => c.cached);
    } else {
      const isMedia = info.kind === "audio" || info.kind === "video";
      const c = await parseStep(input, t0, {
        id: isMedia ? "transcribe" : "parse",
        kind: isMedia ? "transcribe" : "read",
        label: isMedia ? (input.captions ? "Read captions" : "Transcribe") : info.kind === "image" ? "Describe image" : "Read file",
      });
      merged = c;
      allCached = c.cached;
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await emit([{ type: "done", status: "failed", error }]);
    await closeStream();
    throw err;
  }

  const latencyMs = (await now()) - t0;
  const error = merged.markdown.length === 0 ? merged.meta.warnings[0] || "No content extracted from file" : undefined;
  // Nothing extracted: nothing billed.
  const credits = error
    ? { charged: 0 }
    : await chargeStep({ runId, userId: input.userId, apiKeyId: input.apiKeyId, url: input.url, meta: merged.meta, cached: allCached, latencyMs });

  const end = (await now()) - t0;
  await emit([
    {
      type: "span",
      span: {
        id: "charge",
        kind: "charge",
        label: credits.charged ? `Charge ${credits.charged} credit${credits.charged === 1 ? "" : "s"}` : "No charge",
        status: "ok",
        startMs: latencyMs,
        durationMs: end - latencyMs,
      },
    },
    { type: "done", status: error ? "failed" : "completed", ...(error ? { error } : {}) },
  ]);
  await closeStream();

  return {
    success: !error,
    url: input.url,
    title: merged.title || info.fileName || input.url,
    markdown: merged.markdown,
    metadata: { parse: { ...merged.meta, contentHash: info.contentHash } },
    latencyMs: end,
    ...(error ? { error } : {}),
    credits,
  };
}
