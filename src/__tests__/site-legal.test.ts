import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_PRIVACY_URL,
  DEFAULT_TERMS_URL,
  appsChallengeResponse,
  legalRedirect,
  legalTarget,
} from "../site/legal.js";

describe("legal redirects", () => {
  it("defaults to the Brainfish policies", () => {
    assert.equal(legalTarget("privacy", {}), DEFAULT_PRIVACY_URL);
    assert.equal(legalTarget("terms", {}), DEFAULT_TERMS_URL);
  });

  it("uses https overrides from env", () => {
    assert.equal(legalTarget("privacy", { PRIVACY_POLICY_URL: "https://webcrawl.app/legal/privacy" }), "https://webcrawl.app/legal/privacy");
    assert.equal(legalTarget("terms", { TERMS_URL: " https://example.com/t " }), "https://example.com/t");
  });

  it("ignores non-https or malformed overrides", () => {
    assert.equal(legalTarget("privacy", { PRIVACY_POLICY_URL: "http://insecure.example" }), DEFAULT_PRIVACY_URL);
    assert.equal(legalTarget("terms", { TERMS_URL: "javascript:alert(1)" }), DEFAULT_TERMS_URL);
    assert.equal(legalTarget("terms", { TERMS_URL: "not a url" }), DEFAULT_TERMS_URL);
  });

  it("returns a temporary redirect so the target can change", () => {
    const res = legalRedirect("terms", {});
    assert.equal(res.status, 307);
    assert.equal(res.headers.get("location"), DEFAULT_TERMS_URL);
  });
});

describe("openai apps challenge", () => {
  it("404s when no token is configured", async () => {
    const res = appsChallengeResponse({});
    assert.equal(res.status, 404);
  });

  it("returns only the exact token as plain text", async () => {
    const res = appsChallengeResponse({ OPENAI_APPS_CHALLENGE: "  tok_abc123\n" });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^text\/plain/);
    assert.equal(await res.text(), "tok_abc123");
  });
});
