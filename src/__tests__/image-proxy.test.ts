import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { resetDemoRateLimit } from "../demo.js";
import { clientIpFrom, proxiedImage, proxyImage } from "../image-proxy.js";

const publicDns = async () => ["93.184.216.34"];
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

const okFetch = (type = "image/png", body: Uint8Array = png, extra: Record<string, string> = {}) =>
  (async () =>
    new Response(body as BodyInit, { status: 200, headers: { "content-type": type, ...extra } })) as unknown as typeof fetch;

describe("image proxy", () => {
  beforeEach(() => resetDemoRateLimit());

  it("builds same-origin URLs", () => {
    assert.equal(proxiedImage("https://a.test/x.jpg?a=1&b=2"), "/img?url=https%3A%2F%2Fa.test%2Fx.jpg%3Fa%3D1%26b%3D2");
    assert.equal(proxiedImage("/local.png"), "/local.png");
    assert.equal(proxiedImage(undefined), undefined);
  });

  it("streams a public image with cache + safety headers", async () => {
    const res = await proxyImage("https://cdn.test/a.png", "1.1.1.1", { fetchImpl: okFetch(), resolve: publicDns });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/png");
    assert.match(res.headers.get("cache-control") ?? "", /s-maxage=604800/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), png);
  });

  it("refuses private hosts (SSRF)", async () => {
    const res = await proxyImage("http://169.254.169.254/latest", "1.1.1.1", { fetchImpl: okFetch() });
    assert.equal(res.status, 400);
    const local = await proxyImage("http://localhost/x.png", "1.1.1.1", { fetchImpl: okFetch() });
    assert.equal(local.status, 400);
  });

  it("re-checks redirects against the SSRF guard", async () => {
    const fetchImpl = (async () =>
      new Response(null, { status: 302, headers: { location: "http://10.0.0.5/secret.png" } })) as unknown as typeof fetch;
    const res = await proxyImage("https://cdn.test/a.png", "1.1.1.1", {
      fetchImpl,
      resolve: async (h) => (h === "10.0.0.5" ? ["10.0.0.5"] : ["93.184.216.34"]),
    });
    assert.equal(res.status, 400);
  });

  it("refuses non-images and SVG", async () => {
    for (const t of ["text/html", "image/svg+xml", "application/json"]) {
      const res = await proxyImage("https://cdn.test/a", "1.1.1.1", { fetchImpl: okFetch(t), resolve: publicDns });
      assert.equal(res.status, 415, t);
    }
  });

  it("accepts octet-stream when the bytes are an image, and labels it correctly", async () => {
    const webp = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBPVP8 ")]);
    const res = await proxyImage("https://blob.test/x", "1.1.1.1", {
      fetchImpl: okFetch("application/octet-stream", webp),
      resolve: publicDns,
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/webp");
  });

  it("refuses bytes that are not an image even if labelled image/*", async () => {
    const html = new Uint8Array(Buffer.from("<html><script>alert(1)</script>"));
    for (const t of ["image/png", "application/octet-stream"]) {
      const res = await proxyImage("https://cdn.test/x", "1.1.1.1", { fetchImpl: okFetch(t, html), resolve: publicDns });
      assert.equal(res.status, 415, t);
    }
  });

  it("caps size even without content-length", async () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    const res = await proxyImage("https://cdn.test/big.jpg", "1.1.1.1", { fetchImpl: okFetch("image/jpeg", big), resolve: publicDns });
    assert.equal(res.status, 413);
  });

  it("rate limits per IP", async () => {
    const deps = { fetchImpl: okFetch(), resolve: publicDns, now: 1_000 };
    for (let i = 0; i < 120; i++) {
      assert.equal((await proxyImage("https://cdn.test/a.png", "9.9.9.9", deps)).status, 200);
    }
    const blocked = await proxyImage("https://cdn.test/a.png", "9.9.9.9", deps);
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get("retry-after"));
  });

  it("reads the client ip from forwarding headers", () => {
    assert.equal(clientIpFrom(new Headers({ "x-forwarded-for": "5.5.5.5, 10.0.0.1" })), "5.5.5.5");
    assert.equal(clientIpFrom(new Headers()), "127.0.0.1");
  });
});
