import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET, apiCatalog } from "../../app/.well-known/api-catalog/route.js";

describe("/.well-known/api-catalog", () => {
  it("returns RFC 9727 linkset+json with service-desc, service-doc, and status", async () => {
    const req = new Request("https://webcrawl.app/.well-known/api-catalog", {
      headers: { host: "webcrawl.app", "x-forwarded-proto": "https" },
    });
    const res = GET(req);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^application\/linkset\+json/);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");

    const body = (await res.json()) as ReturnType<typeof apiCatalog>;
    assert.ok(Array.isArray(body.linkset));
    assert.equal(body.linkset.length, 1);

    const entry = body.linkset[0];
    assert.equal(entry.anchor, "https://webcrawl.app/v1");
    assert.deepEqual(entry["service-desc"], [
      { href: "https://webcrawl.app/openapi.yml", type: "application/yaml" },
    ]);
    assert.deepEqual(entry["service-doc"], [
      { href: "https://webcrawl.app/docs", type: "text/html" },
    ]);
    assert.deepEqual(entry.status, [
      { href: "https://webcrawl.app/health", type: "application/json" },
    ]);
  });

  it("respects forwarded host and proto headers", async () => {
    const req = new Request("http://localhost:3000/.well-known/api-catalog", {
      headers: {
        "x-forwarded-host": "preview.webcrawl.app",
        "x-forwarded-proto": "https",
      },
    });
    const res = GET(req);
    const body = (await res.json()) as ReturnType<typeof apiCatalog>;
    assert.equal(body.linkset[0].anchor, "https://preview.webcrawl.app/v1");
    assert.equal(
      body.linkset[0]["service-desc"][0].href,
      "https://preview.webcrawl.app/openapi.yml"
    );
  });
});
