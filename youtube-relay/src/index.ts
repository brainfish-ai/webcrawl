/**
 * Relays requests to YouTube from Cloudflare's network, because YouTube
 * refuses requests from most cloud-hosting IP ranges.
 *
 * POST / with `Authorization: Bearer <RELAY_TOKEN>` and a JSON body:
 *   { url, method?, headers?, body? }
 * Only youtube.com hosts are allowed.
 */
interface Env {
  RELAY_TOKEN: string;
}

const ALLOWED_HOSTS = [/(^|\.)youtube\.com$/, /(^|\.)googlevideo\.com$/];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    const auth = request.headers.get("Authorization") ?? "";
    if (!env.RELAY_TOKEN || auth !== `Bearer ${env.RELAY_TOKEN}`) {
      return new Response("Unauthorized", { status: 401 });
    }

    let job: { url?: string; method?: string; headers?: Record<string, string>; body?: string };
    try {
      job = await request.json();
    } catch {
      return new Response("Bad request", { status: 400 });
    }

    let target: URL;
    try {
      target = new URL(String(job.url));
    } catch {
      return new Response("Bad url", { status: 400 });
    }
    if (target.protocol !== "https:" || !ALLOWED_HOSTS.some((re) => re.test(target.hostname))) {
      return new Response("Host not allowed", { status: 403 });
    }

    const upstream = await fetch(target.toString(), {
      method: job.method === "POST" ? "POST" : "GET",
      headers: job.headers,
      body: job.method === "POST" ? job.body : undefined,
      redirect: "manual",
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "text/plain" },
    });
  },
};
