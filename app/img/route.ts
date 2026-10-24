import { clientIpFrom, proxyImage } from "../../src/image-proxy.js";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 15;

/** Same-origin image proxy: `/img?url=<https image url>`. */
export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url).searchParams.get("url");
  return proxyImage(url, clientIpFrom(req.headers));
}
