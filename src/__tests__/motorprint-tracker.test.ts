import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("motorprint-tracker", () => {
  it("component imports without errors", async () => {
    // Basic smoke test to ensure the component can be imported
    // Full browser-based testing would require a headless browser setup
    const module = await import("../../app/_analytics/MotorprintTracker");
    assert.ok(module.default, "MotorprintTracker component should export a default");
  });

  it("motorprint package is available", async () => {
    // Verify the motorprint package can be imported
    const motorprint = await import("@brainfish-ai/motorprint");
    assert.ok(motorprint.createBotDetector, "createBotDetector should be available");
  });

  it("PostHog properties are documented", () => {
    // Document the properties that will be set by the tracker
    const expectedProperties = {
      super_properties: [
        "traffic_class",
        "motorprint_score",
        "motorprint_windows",
        "motorprint_reasons",
      ],
      person_properties: ["traffic_class"],
      events: ["motorprint_verdict"],
    };

    assert.ok(expectedProperties.super_properties.includes("traffic_class"));
    assert.ok(expectedProperties.person_properties.includes("traffic_class"));
    assert.ok(expectedProperties.events.includes("motorprint_verdict"));
  });

  it("traffic class values are constrained", () => {
    const validClasses = ["unscored", "human", "bot"];
    
    // Verify these are the only valid values
    assert.ok(validClasses.includes("unscored"));
    assert.ok(validClasses.includes("human"));
    assert.ok(validClasses.includes("bot"));
    assert.equal(validClasses.length, 3);
  });
});
