import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatStarCount } from "../github-stars.js";

describe("github-stars", () => {
  it("formats counts without inventing values", () => {
    assert.equal(formatStarCount(0), "0");
    assert.equal(formatStarCount(42), "42");
    assert.equal(formatStarCount(999), "999");
    assert.equal(formatStarCount(1000), "1k");
    assert.equal(formatStarCount(1250), "1.3k");
    assert.equal(formatStarCount(10400), "10k");
  });

  it("returns empty string for invalid counts", () => {
    assert.equal(formatStarCount(Number.NaN), "");
    assert.equal(formatStarCount(-3), "");
  });
});
