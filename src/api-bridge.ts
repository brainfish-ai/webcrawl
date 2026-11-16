import type { IncomingMessage, ServerResponse } from "node:http";
import { EventEmitter } from "node:events";
import handler from "../api/index.js";
import { registerStealthSessionStore } from "./db/stealth-sessions.js";
import { flushPostHogAnalytics } from "./posthog-analytics.js";
import { flushPostHogLogs, logApiRequestCompletion } from "./posthog-logs.js";

async function flushPostHogSideEffects(): Promise<void> {
  await Promise.all([flushPostHogLogs(), flushPostHogAnalytics()]);
}

// Persist engine stealth sessions (warm sandboxes + solved cookies) in Postgres
// so repeat queries reuse them across serverless instances. No-op on engine
// versions without the registry; never blocks request handling.
void registerStealthSessionStore().catch(() => {});

/**
 * Bridges a Next.js App Router Web `Request` to the existing Node `(req, res)`
 * handler in `api/index.ts`, preserving headers, cookies, status codes, and body.
 */
/** A file sent as multipart/form-data or as a raw binary body (for /v1/parse). */
export interface UploadedFile {
  bytes: Uint8Array;
  contentType: string;
  fileName?: string;
}

const TEXT_BODY = /^(application\/(json|x-www-form-urlencoded|.*\+json)|text\/)/i;

async function readUpload(
  request: Request
): Promise<{ upload: UploadedFile; fields: Record<string, unknown> } | null> {
  const ct = (request.headers.get("content-type") || "").toLowerCase();
  if (ct.startsWith("multipart/form-data")) {
    const form = await request.formData();
    const fields: Record<string, unknown> = {};
    let upload: UploadedFile | null = null;
    for (const [key, value] of form.entries()) {
      if (typeof value === "string") {
        // Allow JSON-encoded option values (e.g. pages=[1,2] or options={...}).
        try {
          fields[key] = /^[[{]|^(true|false|\d+)$/.test(value.trim()) ? JSON.parse(value) : value;
        } catch {
          fields[key] = value;
        }
      } else if (!upload) {
        upload = {
          bytes: new Uint8Array(await value.arrayBuffer()),
          contentType: (value.type || "").split(";")[0].trim().toLowerCase(),
          fileName: value.name || undefined,
        };
      }
    }
    if (fields.options && typeof fields.options === "object") Object.assign(fields, fields.options);
    return upload ? { upload, fields } : { upload: { bytes: new Uint8Array(), contentType: "" }, fields };
  }
  if (ct && !TEXT_BODY.test(ct)) {
    const url = new URL(request.url);
    return {
      upload: {
        bytes: new Uint8Array(await request.arrayBuffer()),
        contentType: ct.split(";")[0].trim(),
        fileName: url.searchParams.get("fileName") || request.headers.get("x-file-name") || undefined,
      },
      fields: Object.fromEntries(url.searchParams.entries()),
    };
  }
  return null;
}

export async function handleWebRequest(request: Request): Promise<Response> {
  const startedAt = performance.now();
  const url = new URL(request.url);
  const hasBody =
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.method !== "OPTIONS";
  const binary = hasBody ? await readUpload(request) : null;
  const rawBody = hasBody && !binary ? await request.text() : "";

  const headersObj: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headersObj[key.toLowerCase()] = value;
  });
  if (!headersObj.host) {
    headersObj.host = url.host || "webcrawl.app";
  }

  let parsedBody: unknown = binary
    ? { ...binary.fields, ...(binary.upload.bytes.byteLength ? { __upload: true } : {}) }
    : undefined;
  if (rawBody) {
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      parsedBody = rawBody;
    }
  }

  const fakeReq = Object.assign(new EventEmitter(), {
    method: request.method,
    url: url.pathname + url.search,
    headers: headersObj,
    body: parsedBody,
    upload: binary?.upload.bytes.byteLength ? binary.upload : undefined,
    socket: {
      remoteAddress:
        headersObj["x-forwarded-for"]?.split(",")[0]?.trim() || "127.0.0.1",
    },
    async *[Symbol.asyncIterator]() {
      if (rawBody) {
        yield Buffer.from(rawBody, "utf8");
      }
    },
  }) as unknown as IncomingMessage;

  return new Promise<Response>((resolve) => {
    let statusCode = 200;
    const responseHeaders = new Headers();
    const chunks: Buffer[] = [];

    const fakeRes = {
      writeHead(status: number, hdrs?: Record<string, string | string[]>) {
        statusCode = status;
        if (hdrs) {
          for (const [k, v] of Object.entries(hdrs)) {
            if (Array.isArray(v)) {
              for (const item of v) {
                responseHeaders.append(k, item);
              }
            } else if (v !== undefined) {
              responseHeaders.set(k, String(v));
            }
          }
        }
        return this;
      },
      setHeader(name: string, value: string | string[]) {
        if (Array.isArray(value)) {
          for (const item of value) {
            responseHeaders.append(name, item);
          }
        } else {
          responseHeaders.set(name, String(value));
        }
        return this;
      },
      write(chunk: string | Buffer) {
        chunks.push(
          Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8")
        );
        return true;
      },
      /** Lets the handler answer with a live stream instead of a buffered body. */
      sendWebStream(
        status: number,
        hdrs: Record<string, string>,
        body: ReadableStream<Uint8Array>
      ) {
        for (const [k, v] of Object.entries(hdrs)) responseHeaders.set(k, v);
        logApiRequestCompletion({
          method: request.method,
          route: url.pathname,
          statusCode: status,
          durationMs: Math.round(performance.now() - startedAt),
        });
        resolve(new Response(body, { status, headers: responseHeaders }));
      },
      end(chunk?: string | Buffer) {
        if (chunk !== undefined) {
          chunks.push(
            Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8")
          );
        }
        const bodyBuf = Buffer.concat(chunks);
        logApiRequestCompletion({
          method: request.method,
          route: url.pathname,
          statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        });
        const response = new Response(bodyBuf, {
          status: statusCode,
          headers: responseHeaders,
        });
        void flushPostHogSideEffects().then(() => resolve(response));
        return this;
      },
    } as unknown as ServerResponse;

    Promise.resolve(handler(fakeReq, fakeRes)).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      logApiRequestCompletion({
        method: request.method,
        route: url.pathname,
        statusCode: 500,
        durationMs: Math.round(performance.now() - startedAt),
      });
      const response = Response.json(
        { success: false, error: msg },
        { status: 500 }
      );
      void flushPostHogSideEffects().then(() => resolve(response));
    });
  });
}
