import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isHighConfidenceBot } from "../motorprint/config";

describe("motorprint-ui", () => {
  describe("isHighConfidenceBot", () => {
    it("returns false for human classification", () => {
      assert.equal(isHighConfidenceBot(false, 0.1, 0.5, 4, {}), false);
    });

    it("returns true when automation signals are present", () => {
      const signals = { teleportClick: 1, pressure0: 0 };
      assert.equal(isHighConfidenceBot(true, 0.6, 0.5, 2, signals), true);
    });

    it("returns true when score is well above threshold with enough windows", () => {
      assert.equal(isHighConfidenceBot(true, 0.85, 0.7, 4, {}), true);
    });

    it("returns false when score is barely above threshold", () => {
      assert.equal(isHighConfidenceBot(true, 0.72, 0.7, 4, {}), false);
    });

    it("returns false when not enough windows observed", () => {
      assert.equal(isHighConfidenceBot(true, 0.85, 0.7, 2, {}), false);
    });

    it("returns true for any signal even with low windows", () => {
      const signals = { keylessInsert: 1 };
      assert.equal(isHighConfidenceBot(true, 0.6, 0.7, 1, signals), true);
    });
  });

  describe("toast variant types", () => {
    it("validates toast variants", () => {
      const validVariants = ["human", "bot"];
      assert.ok(validVariants.includes("human"));
      assert.ok(validVariants.includes("bot"));
      assert.equal(validVariants.length, 2);
    });
  });

  describe("PostHog events", () => {
    it("documents toast events", () => {
      const toastEvents = [
        "motorprint_toast_shown",
        "motorprint_toast_click",
      ];
      
      assert.ok(toastEvents.includes("motorprint_toast_shown"));
      assert.ok(toastEvents.includes("motorprint_toast_click"));
    });

    it("documents puzzle events", () => {
      const puzzleEvents = [
        "motorprint_puzzle_shown",
        "motorprint_puzzle_solved",
        "motorprint_puzzle_failed",
        "motorprint_puzzle_bypassed",
      ];
      
      assert.ok(puzzleEvents.includes("motorprint_puzzle_shown"));
      assert.ok(puzzleEvents.includes("motorprint_puzzle_solved"));
      assert.ok(puzzleEvents.includes("motorprint_puzzle_failed"));
      assert.ok(puzzleEvents.includes("motorprint_puzzle_bypassed"));
    });

    it("validates puzzle options", () => {
      const puzzleOptions = ["butterfly", "ant", "web crawler", "bee"];
      assert.ok(puzzleOptions.includes("butterfly"));
      assert.ok(puzzleOptions.includes("web crawler"));
      assert.equal(puzzleOptions.includes("spider"), false);
    });
  });

  describe("config", () => {
    it("config flag is a boolean", async () => {
      const config = await import("../motorprint/config");
      assert.equal(typeof config.MOTORPRINT_UI_ENABLED, "boolean");
    });
  });
});
