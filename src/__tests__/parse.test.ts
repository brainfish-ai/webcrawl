import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectFileKind, sniffMagic } from "../parse/detect.js";
import { planPdfPages, pickTitle } from "../parse/pdf.js";
import { runOcr, splitPageMarkers } from "../parse/ocr.js";
import { formatTimestamp, parseCaptions, transcriptMarkdown } from "../parse/media.js";
import { mergePdfChunks, pdfBatches, type Chunk } from "../parse/merge.js";
import { parseUsageFromMeta } from "../parse/index.js";
import { calculateParseCredits, calculateRequestCredits, estimateParseCredits, interactCredits } from "../billing/index.js";
import { defaultDecisionModel } from "../ranker/decision.js";
import type { ParseMeta } from "../parse/types.js";

const bytes = (...parts: Array<string | number[]>) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...Buffer.from(p, "latin1")] : p)));

describe("detectFileKind", () => {
  it("trusts magic bytes over a wrong content type", () => {
    assert.deepEqual(detectFileKind({ bytes: bytes("%PDF-1.7\n"), contentType: "text/html" }), {
      kind: "pdf",
      mime: "application/pdf",
    });
  });

  it("recognises common image and media signatures", () => {
    assert.equal(sniffMagic(bytes([0x89], "PNG\r\n\x1a\n"))?.kind, "image");
    assert.equal(sniffMagic(bytes([0xff, 0xd8, 0xff, 0xe0]))?.kind, "image");
    assert.equal(sniffMagic(bytes("ID3\x04\x00"))?.kind, "audio");
    assert.equal(sniffMagic(bytes([0, 0, 0, 0x20], "ftypisom"))?.kind, "video");
  });

  it("uses the declared type when bytes are unknown", () => {
    assert.equal(detectFileKind({ bytes: bytes("hello"), contentType: "audio/mpeg" }).kind, "audio");
  });

  it("falls back to the extension for octet-stream", () => {
    const d = detectFileKind({ contentType: "application/octet-stream", fileName: "deck.pptx" });
    assert.equal(d.kind, "pptx");
  });

  it("treats HTML bodies as html, not a file", () => {
    assert.equal(detectFileKind({ bytes: bytes("<!doctype html><html><body>x</body></html>") }).kind, "html");
  });
});

describe("planPdfPages", () => {
  const base = { pageCount: 5, needsOcr: [2, 4], ocrConfigured: true };

  it("auto: OCRs only flagged pages", () => {
    const p = planPdfPages({ ...base, options: {} });
    assert.deepEqual(p.native, [1, 3, 5]);
    assert.deepEqual(p.ocr, [2, 4]);
    assert.deepEqual(p.skipped, []);
  });

  it("off: reports flagged pages as skipped instead of inventing text", () => {
    const p = planPdfPages({ ...base, options: { ocr: "off" } });
    assert.deepEqual(p.ocr, []);
    assert.deepEqual(p.skipped.map((s) => [s.page, s.reason]), [
      [2, "ocr_disabled"],
      [4, "ocr_disabled"],
    ]);
  });

  it("no provider: flagged pages are skipped as ocr_unavailable", () => {
    const p = planPdfPages({ ...base, ocrConfigured: false, options: {} });
    assert.deepEqual(p.ocr, []);
    assert.deepEqual(p.skipped.map((s) => s.reason), ["ocr_unavailable", "ocr_unavailable"]);
  });

  it("force + page limit: caps OCR pages and skips the rest", () => {
    const p = planPdfPages({ ...base, options: { ocr: "force", maxOcrPages: 3 } });
    assert.deepEqual(p.ocr, [1, 2, 3]);
    assert.deepEqual(p.skipped.map((s) => [s.page, s.reason]), [
      [4, "page_limit"],
      [5, "page_limit"],
    ]);
  });

  it("respects a page selection and drops out-of-range pages", () => {
    const p = planPdfPages({ ...base, options: { pages: [4, 1, 9, 1] } });
    assert.deepEqual(p.native, [1]);
    assert.deepEqual(p.ocr, [4]);
  });
});

describe("pickTitle", () => {
  it("skips arXiv stamps and prefers h1/h2", () => {
    assert.equal(pickTitle("### arXiv:2401.00001\n\n### Banner\n\n## Attention Is All You Need\n"), "Attention Is All You Need");
  });
});

describe("splitPageMarkers", () => {
  it("splits on page markers and keeps only wanted pages", () => {
    const text = "<<<PAGE 2>>>\nTwo\n<<<PAGE 3>>>\nThree\n<<<PAGE 7>>>\nSeven";
    assert.deepEqual(splitPageMarkers(text, [2, 3]), [
      { page: 2, markdown: "Two" },
      { page: 3, markdown: "Three" },
    ]);
  });

  it("assigns unmarked text only when a single page was asked for", () => {
    assert.deepEqual(splitPageMarkers("Body", [4]), [{ page: 4, markdown: "Body" }]);
    assert.deepEqual(splitPageMarkers("Body", [4, 5]), []);
  });
});

describe("runOcr provider fallback", () => {
  const env = { ...process.env };
  const realFetch = globalThis.fetch;
  afterEach(() => {
    process.env = { ...env };
    globalThis.fetch = realFetch;
  });

  it("uses Mistral and maps 0-indexed pages to 1-indexed", async () => {
    process.env.MISTRAL_API_KEY = "test";
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.VERCEL_OIDC_TOKEN;
    let sent: Record<string, unknown> = {};
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ pages: [{ index: 1, markdown: "Scanned ![img-0.jpeg](img-0.jpeg) text" }] }), { status: 200 });
    }) as typeof fetch;
    const r = await runOcr({ bytes: bytes("%PDF"), mime: "application/pdf", pages: [2] });
    assert.equal(r.provider, "mistral");
    assert.deepEqual(sent.pages, [1]);
    assert.deepEqual(r.pages, [{ page: 2, markdown: "Scanned text" }]);
  });

  it("throws (rather than inventing text) when the only provider fails", async () => {
    process.env.MISTRAL_API_KEY = "test";
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.VERCEL_OIDC_TOKEN;
    globalThis.fetch = (async () => new Response("rate limited", { status: 429 })) as unknown as typeof fetch;
    await assert.rejects(runOcr({ bytes: bytes("%PDF"), mime: "application/pdf", pages: [1] }), /Mistral OCR 429/);
  });

  it("throws when no provider is configured", async () => {
    delete process.env.MISTRAL_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.VERCEL_OIDC_TOKEN;
    await assert.rejects(runOcr({ bytes: bytes("%PDF"), mime: "application/pdf" }), /No OCR provider/);
  });
});

describe("captions and transcripts", () => {
  it("parses WebVTT, strips tags and merges repeated cues", () => {
    const vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:03.000\n<c>Hello</c> world\n\n00:00:03.000 --> 00:00:05.000\nHello world\n\n00:01:05.000 --> 00:01:07.500 align:start\nNext";
    assert.deepEqual(parseCaptions(vtt), [
      { start: 1, end: 5, text: "Hello world" },
      { start: 65, end: 67.5, text: "Next" },
    ]);
  });

  it("formats timestamps and groups paragraphs", () => {
    assert.equal(formatTimestamp(65), "1:05");
    assert.equal(formatTimestamp(3725.4), "1:02:05");
    const md = transcriptMarkdown([
      { start: 0, end: 10, text: "a" },
      { start: 10, end: 31, text: "b" },
      { start: 31, end: 40, text: "c" },
    ]);
    assert.equal(md, "**[0:00]** a b\n\n**[0:31]** c");
  });
});

const meta = (m: Partial<ParseMeta>): ParseMeta => ({
  kind: "pdf",
  mime: "application/pdf",
  method: "native",
  bytes: 100,
  warnings: [],
  processingMs: 1,
  ...m,
});

describe("parse billing", () => {
  it("charges text PDFs per 10 pages, OCR per page", () => {
    assert.equal(calculateParseCredits({ kind: "pdf", method: "native", pagesNative: 25 }).credits, 3);
    assert.equal(calculateParseCredits({ kind: "pdf", method: "ocr", pagesNative: 3, pagesOcr: 4 }).credits, 5);
  });

  it("charges transcripts per started minute; captions cost the minimum", () => {
    assert.equal(calculateParseCredits({ kind: "audio", method: "transcript", durationSeconds: 61, transcribed: true }).credits, 2);
    assert.equal(calculateParseCredits({ kind: "video", method: "transcript", durationSeconds: 600, transcribed: false }).credits, 1);
    assert.equal(
      calculateParseCredits({ kind: "video", method: "transcript", durationSeconds: 30, transcribed: true, videoDescribed: true }).credits,
      3
    );
  });

  it("charges images a flat vision fee", () => {
    assert.equal(calculateParseCredits({ kind: "image", method: "vision", imageDescribed: true }).credits, 2);
  });

  it("derives usage from parse metadata", () => {
    const u = parseUsageFromMeta(meta({ pagesNative: [1, 2], pagesOcr: [3], ocrProvider: "mistral" }));
    assert.equal(u.pagesNative, 2);
    assert.equal(u.pagesOcr, 1);
    const office = parseUsageFromMeta(meta({ kind: "xlsx", pages: 4, pagesNative: undefined }));
    assert.equal(office.pagesNative, 4);
    const captions = parseUsageFromMeta(meta({ kind: "video", method: "transcript", durationSeconds: 300, transcriptProvider: "captions" }));
    assert.equal(captions.transcribed, false);
  });

  it("routes scrape/parse with usage through parse pricing and adds structured credits on scrape", () => {
    const r = calculateRequestCredits({
      endpoint: "/v1/scrape",
      parse: { kind: "pdf", method: "ocr", pagesOcr: 2 },
      hasStructuredData: true,
    });
    assert.equal(r.baseCredits, 2);
    assert.equal(r.totalCredits, 4);
    assert.equal(r.reason, "parse_pdf");
  });

  it("estimates media cost from size before parsing", () => {
    assert.equal(estimateParseCredits({ kind: "image", bytes: 1 }), 2);
    assert.equal(estimateParseCredits({ kind: "audio", bytes: 960_000 * 5, groqAvailable: true }), 5);
    assert.equal(estimateParseCredits({ kind: "audio", bytes: 960_000 * 5, groqAvailable: false }), 20);
    assert.equal(estimateParseCredits({ kind: "video", bytes: 1, hasCaptions: true }), 1);
    // 3 min of video with description: 3 transcript + 3×2 describe
    assert.equal(estimateParseCredits({ kind: "video", bytes: 8_000_000 * 3, describeVideo: true, groqAvailable: true }), 9);
  });

  it("prices gateway transcription at 4/min and video description per minute", () => {
    assert.equal(
      calculateParseCredits({ kind: "audio", method: "transcript", durationSeconds: 120, transcribed: true, transcriptProvider: "gateway-whisper" }).credits,
      8
    );
    assert.equal(
      calculateParseCredits({ kind: "audio", method: "transcript", durationSeconds: 120, transcribed: true, transcriptProvider: "groq-whisper-turbo" }).credits,
      2
    );
    // 5 min captioned video with description: 5 × 2
    assert.equal(
      calculateParseCredits({ kind: "video", method: "transcript", durationSeconds: 300, transcribed: false, videoDescribed: true }).credits,
      10
    );
  });

  it("charges interact per started sandbox minute", () => {
    assert.equal(interactCredits(0), 3);
    assert.equal(interactCredits(45_000), 3);
    assert.equal(interactCredits(61_000), 5);
    assert.equal(interactCredits(120_000), 5);
    assert.equal(calculateRequestCredits({ endpoint: "/v1/interact", sessionMs: 600_000 }).totalCredits, 21);
    assert.equal(calculateRequestCredits({ endpoint: "/v1/interact" }).totalCredits, 3);
  });

  it("decision model env switch resolves auto", () => {
    const prev = process.env.WEBCRAWL_DECISION_MODEL;
    process.env.WEBCRAWL_DECISION_MODEL = "baseten/elephant-1";
    assert.equal(defaultDecisionModel(), "baseten/elephant-1");
    process.env.WEBCRAWL_DECISION_MODEL = "bogus";
    assert.equal(defaultDecisionModel(), "baseten/mammoth-1");
    if (prev === undefined) delete process.env.WEBCRAWL_DECISION_MODEL;
    else process.env.WEBCRAWL_DECISION_MODEL = prev;
  });
});

describe("durable PDF batches", () => {
  it("splits selected pages into fixed batches", () => {
    assert.deepEqual(pdfBatches(45, undefined, 20).map((b) => [b[0], b[b.length - 1]]), [
      [1, 20],
      [21, 40],
      [41, 45],
    ]);
    assert.deepEqual(pdfBatches(10, [9, 2, 2, 50], 20), [[2, 9]]);
  });

  it("merges batches in order with page markers and combined skipped pages", () => {
    const chunks: Chunk[] = [
      { title: "", markdown: "<!-- page 1 -->\n\nA\n\n<!-- page 2 -->\n\nB", cached: false, meta: meta({ pagesNative: [1, 2] }) },
      {
        title: "Doc",
        markdown: "C",
        cached: false,
        meta: meta({ pagesOcr: [3], pagesSkipped: [{ page: 4, reason: "ocr_failed" }], ocrProvider: "mistral", warnings: ["w"] }),
      },
    ];
    const m = mergePdfChunks(chunks, { pageCount: 4 });
    assert.equal(m.markdown, "<!-- page 1 -->\n\nA\n\n<!-- page 2 -->\n\nB\n\n<!-- page 3 -->\n\nC");
    assert.deepEqual(m.meta.pagesNative, [1, 2]);
    assert.deepEqual(m.meta.pagesOcr, [3]);
    assert.deepEqual(m.meta.pagesSkipped, [{ page: 4, reason: "ocr_failed" }]);
    assert.equal(m.meta.ocrProvider, "mistral");
    assert.equal(m.title, "Doc");
    assert.equal(m.meta.method, "native");
  });
});
