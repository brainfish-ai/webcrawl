import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { Mailer, sendOtpCode } from "../auth/index.js";

const origFetch = globalThis.fetch;
const origKey = process.env.RESEND_API_KEY;
const origFrom = process.env.RESEND_FROM_EMAIL;

afterEach(() => {
  globalThis.fetch = origFetch;
  if (origKey === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = origKey;
  if (origFrom === undefined) delete process.env.RESEND_FROM_EMAIL;
  else process.env.RESEND_FROM_EMAIL = origFrom;
});

describe("Resend mailer", () => {
  it("sends email via Resend API with hello@webcrawl.app default sender", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    delete process.env.RESEND_FROM_EMAIL;

    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedInit = init;
      return new Response(JSON.stringify({ id: "email_123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const m = new Mailer();
    const res = await m.sendOtpEmail({ to: "user@example.com", code: "123456" });

    assert.equal(res.sent, true);
    assert.equal(res.transport, "resend");
    assert.equal(capturedUrl, "https://api.resend.com/emails");
    const headers = capturedInit?.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Bearer re_test_key");

    const body = JSON.parse(String(capturedInit?.body));
    assert.equal(body.from, "WebCrawl <hello@webcrawl.app>");
    assert.deepEqual(body.to, ["user@example.com"]);
    assert.equal(body.reply_to, "hello@webcrawl.app");
    assert.match(body.subject, /123456/);
  });

  it("allows overriding sender per email (e.g. agent@webcrawl.app for monitors)", async () => {
    process.env.RESEND_API_KEY = "re_test_key";

    let capturedBody: Record<string, unknown> = {};
    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ id: "email_mon" }), { status: 200 });
    }) as typeof fetch;

    const m = new Mailer();
    const res = await m.sendMail({
      to: "user@example.com",
      from: "WebCrawl Agent <agent@webcrawl.app>",
      subject: "Monitor alert",
      text: "Changed",
      html: "<p>Changed</p>",
    });

    assert.equal(res.sent, true);
    assert.equal(capturedBody.from, "WebCrawl Agent <agent@webcrawl.app>");
  });

  it("returns sent=false on Resend API error", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    globalThis.fetch = (async () =>
      new Response("Unauthorized", { status: 401 })) as typeof fetch;

    const m = new Mailer();
    const res = await m.sendMail({
      to: "user@example.com",
      subject: "Test",
      text: "Hello",
      html: "<p>Hello</p>",
    });

    assert.equal(res.sent, false);
    assert.equal(res.transport, "resend");
  });

  it("suppresses devCode in sendOtpCode when Resend succeeds", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ id: "email_456" }), { status: 200 })) as typeof fetch;

    const res = await sendOtpCode(`resend-test-${Date.now()}@example.com`);
    assert.equal(res.success, true);
    assert.equal(res.transport, "resend");
    assert.equal(res.devCode, undefined);
  });
});
