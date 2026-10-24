import { clientIpFrom } from "../../src/image-proxy.js";
import { handleSuggest } from "../../src/suggest.js";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 5;

/** Query autocomplete for the landing composer: `/suggest?q=<text>&hl=en&gl=au`. */
export async function GET(req: Request): Promise<Response> {
  return handleSuggest(new URL(req.url).searchParams, clientIpFrom(req.headers));
}
