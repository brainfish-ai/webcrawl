import type { IncomingMessage, ServerResponse } from "node:http";
import { EventEmitter } from "node:events";
import handler from "../api/index.js";

/**
 * Bridges a Next.js App Router Web `Request` to the existing Node `(req, res)`
 * handler in `api/index.ts`, preserving headers, cookies, status codes, and body.
 */
export async function handleWebRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rawBody =
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.method !== "OPTIONS"
      ? await request.text()
      : "";

  const headersObj: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headersObj[key.toLowerCase()] = value;
  });
  if (!headersObj.host) {
    headersObj.host = url.host || "webcrawl.app";
  }

  let parsedBody: unknown = undefined;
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
        resolve(new Response(body, { status, headers: responseHeaders }));
      },
      end(chunk?: string | Buffer) {
        if (chunk !== undefined) {
          chunks.push(
            Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8")
          );
        }
        const bodyBuf = Buffer.concat(chunks);
        resolve(
          new Response(bodyBuf, {
            status: statusCode,
            headers: responseHeaders,
          })
        );
        return this;
      },
    } as unknown as ServerResponse;

    Promise.resolve(handler(fakeReq, fakeRes)).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      resolve(
        Response.json(
          { success: false, error: msg },
          { status: 500 }
        )
      );
    });
  });
}
