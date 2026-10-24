/**
 * Same-origin image proxy (`GET /img?url=…`).
 *
 * Result photos and favicons are fetched by our server and re-served from our
 * origin, so the visitor's browser never contacts third-party image hosts
 * (no CORS / hotlink / mixed-content / tracking issues).
 *
 * Guards:
 * - SSRF: public http(s) hosts only, re-checked on every redirect hop.
 * - Raster images only (SVG refused: it can carry script when opened directly).
 * - Size cap and timeout; streamed reads stop at the cap.
 * - Per-IP sliding-window rate limit (in-memory, per instance).
 * - Long CDN cache so repeat views never hit the origin.
 */
import { assertPublicUrl, checkDemoRateLimit } from "./demo.js";

export const IMAGE_PROXY_LIMITS = {
  maxBytes: 5 * 1024 * 1024,
  timeoutMs: 8_000,
  maxRedirects: 3,
  rate: { max: 120, windowMs: 60_000 },
};

const ALLOWED_TYPES = /^image\/(jpeg|jpg|pjpeg|png|gif|webp|avif|x-icon|vnd\.microsoft\.icon|bmp)$/i;

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export { proxiedImage } from "./image-url.js";

export interface ImageProxyDeps {
  fetchImpl?: typeof fetch;
  resolve?: (host: string) => Promise<string[]>;
  now?: number;
}

const fail = (status: number, message: string, extra: Record<string, string> = {}) =>
  new Response(message, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": status === 429 ? "no-store" : "public, max-age=300",
      "x-content-type-options": "nosniff",
      ...extra,
    },
  });

export async function proxyImage(
  rawUrl: string | null,
  clientIp: string,
  deps: ImageProxyDeps = {}
): Promise<Response> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  if (!rawUrl || rawUrl.length > 2048) {
    return fail(400, "Missing or invalid url");
  }

  const rl = checkDemoRateLimit(`img:${clientIp}`, deps.now, IMAGE_PROXY_LIMITS.rate);
  if (!rl.allowed) {
    return fail(429, "Too many image requests", { "retry-after": String(rl.retryAfterSec) });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMAGE_PROXY_LIMITS.timeoutMs);
  try {
    let target = rawUrl;
    let res: Response | undefined;
    for (let hop = 0; hop <= IMAGE_PROXY_LIMITS.maxRedirects; hop++) {
      let u: URL;
      try {
        u = await assertPublicUrl(target, deps.resolve);
      } catch {
        return fail(400, "Image host not allowed");
      }
      res = await fetchImpl(u.toString(), {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": UA,
          accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
          // Many CDNs allow hotlinks from their own origin only.
          referer: `${u.origin}/`,
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) {
          return fail(502, "Upstream redirect without location");
        }
        target = new URL(loc, u).toString();
        res = undefined;
        continue;
      }
      break;
    }
    if (!res) {
      return fail(502, "Too many redirects");
    }
    if (!res.ok || !res.body) {
      return fail(502, `Upstream responded ${res.status}`);
    }
    const declaredType = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    // Blob stores often say `application/octet-stream`; allow those and decide by bytes.
    const generic = declaredType === "" || /^(application\/octet-stream|binary\/octet-stream)$/i.test(declaredType);
    if (!generic && !ALLOWED_TYPES.test(declaredType)) {
      void res.body.cancel();
      return fail(415, "Not a supported image");
    }
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > IMAGE_PROXY_LIMITS.maxBytes) {
      void res.body.cancel();
      return fail(413, "Image too large");
    }

    // Stream with a hard cap (content-length can be absent or wrong).
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      total += value.byteLength;
      if (total > IMAGE_PROXY_LIMITS.maxBytes) {
        void reader.cancel();
        return fail(413, "Image too large");
      }
      chunks.push(value);
    }
    const body = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      body.set(c, off);
      off += c.byteLength;
    }
    // Serve the type the bytes prove, never the upstream label.
    const type = sniffImageType(body);
    if (!type) {
      return fail(415, "Not a supported image");
    }

    return new Response(body, {
      status: 200,
      headers: {
        "content-type": type,
        "content-length": String(total),
        // Browser 1 day, Vercel CDN 7 days, serve stale while refreshing.
        "cache-control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
        "cross-origin-resource-policy": "same-origin",
      },
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return fail(aborted ? 504 : 502, aborted ? "Upstream timed out" : "Upstream fetch failed");
  } finally {
    clearTimeout(timer);
  }
}

/** Detect a raster image format from magic bytes. Returns undefined for anything else. */
export function sniffImageType(b: Uint8Array): string | undefined {
  const at = (i: number, ...xs: number[]) => xs.every((x, k) => b[i + k] === x);
  const ascii = (i: number, s: string) => at(i, ...[...s].map((c) => c.charCodeAt(0)));
  if (at(0, 0xff, 0xd8, 0xff)) {
    return "image/jpeg";
  }
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) {
    return "image/png";
  }
  if (ascii(0, "GIF8")) {
    return "image/gif";
  }
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) {
    return "image/webp";
  }
  if (ascii(4, "ftyp") && (ascii(8, "avif") || ascii(8, "avis"))) {
    return "image/avif";
  }
  if (at(0, 0x00, 0x00, 0x01, 0x00)) {
    return "image/x-icon";
  }
  if (ascii(0, "BM")) {
    return "image/bmp";
  }
  return undefined;
}

/** First hop of `x-forwarded-for` (set by Vercel), else `x-real-ip`. */
export function clientIpFrom(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff?.trim()) {
    return xff.split(",")[0].trim();
  }
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
}
