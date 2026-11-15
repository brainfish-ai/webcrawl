import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sendOtpCode, verifyOtpCode } from "../auth/index.js";
import { REVIEWER_SAMPLE_MONITORS, reviewerLoginCode, seedReviewerAccount } from "../auth/reviewer.js";
import { db } from "../db/index.js";

const REVIEWER = "reviewer@webcrawl.app";
const CODE = "482913";

function enable() {
  process.env.REVIEWER_LOGIN_EMAIL = REVIEWER;
  process.env.REVIEWER_LOGIN_CODE = CODE;
}

afterEach(() => {
  delete process.env.REVIEWER_LOGIN_EMAIL;
  delete process.env.REVIEWER_LOGIN_CODE;
});

describe("reviewerLoginCode", () => {
  it("is off unless both env vars are set", () => {
    assert.equal(reviewerLoginCode(REVIEWER, {}), null);
    assert.equal(reviewerLoginCode(REVIEWER, { REVIEWER_LOGIN_EMAIL: REVIEWER }), null);
    assert.equal(reviewerLoginCode(REVIEWER, { REVIEWER_LOGIN_CODE: CODE }), null);
  });

  it("matches only the configured email, case-insensitively", () => {
    const env = { REVIEWER_LOGIN_EMAIL: REVIEWER, REVIEWER_LOGIN_CODE: CODE };
    assert.equal(reviewerLoginCode(" Reviewer@Webcrawl.app ", env), CODE);
    assert.equal(reviewerLoginCode("someone@else.com", env), null);
  });

  it("rejects malformed and obvious codes", () => {
    for (const code of ["12345", "abcdef", "000000", "111111", "123456", "654321"]) {
      assert.equal(reviewerLoginCode(REVIEWER, { REVIEWER_LOGIN_EMAIL: REVIEWER, REVIEWER_LOGIN_CODE: code }), null, code);
    }
  });
});

describe("reviewer sign-in", () => {
  it("signs in with the fixed code and does not echo it", async () => {
    enable();
    const sent = await sendOtpCode(REVIEWER);
    assert.equal(sent.success, true);
    assert.equal(sent.devCode, undefined);
    const ok = await verifyOtpCode(REVIEWER, CODE);
    assert.equal(ok.success, true);
    assert.ok(ok.sessionToken?.startsWith("wc_sess_"));
  });

  it("still enforces the attempt limit", async () => {
    enable();
    await sendOtpCode(REVIEWER);
    for (let i = 0; i < 5; i++) {
      assert.equal((await verifyOtpCode(REVIEWER, "999999")).success, false);
    }
    const locked = await verifyOtpCode(REVIEWER, CODE);
    assert.equal(locked.success, false);
  });

  it("does not affect other emails", async () => {
    enable();
    const sent = await sendOtpCode("normal-user@example.com");
    assert.equal(sent.success, true);
    assert.equal((await verifyOtpCode("normal-user@example.com", CODE)).success, sent.devCode === CODE);
  });

  it("does nothing once switched off", async () => {
    const sent = await sendOtpCode(REVIEWER);
    assert.notEqual(sent.devCode, undefined); // no mail provider in tests, so a random code is echoed
    if (sent.devCode !== CODE) {
      assert.equal((await verifyOtpCode(REVIEWER, CODE)).success, false);
    }
  });
});

describe("seedReviewerAccount", () => {
  it("creates sample monitors once", async () => {
    enable();
    const first = await seedReviewerAccount();
    assert.equal(first.created.length, REVIEWER_SAMPLE_MONITORS.length);
    const second = await seedReviewerAccount();
    assert.equal(second.created.length, 0);
    assert.equal((await db.listWebMonitors(first.userId)).length, REVIEWER_SAMPLE_MONITORS.length);
  });
});
