"use client";

import { useEffect, useRef, useState } from "react";
import posthog from "posthog-js";
import { MOTORPRINT_UI_ENABLED, isHighConfidenceBot } from "../../src/motorprint/config";
import MotorprintToast from "./MotorprintToast";

type TrafficClass = "unscored" | "human" | "bot";

interface SignalsLike {
  teleportClick?: number;
  pressure0?: number;
  keylessInsert?: number;
}

interface MotorprintState {
  trafficClass: TrafficClass;
  score?: number;
  windows?: number;
  reasons?: string[];
  threshold?: number;
  signals?: SignalsLike;
  verdictReported: boolean;
  highConfidenceBot: boolean;
}

/**
 * Client-side bot detection using motorprint.
 * Observes mouse, keyboard and scroll behavior, registers PostHog properties when
 * enough interaction has been observed (windows >= 4) or automation signals fire.
 */
export default function MotorprintTracker() {
  const stateRef = useRef<MotorprintState>({
    trafficClass: "unscored",
    verdictReported: false,
    highConfidenceBot: false,
  });

  const [showToast, setShowToast] = useState<"human" | "bot" | null>(null);

  useEffect(() => {
    // Skip in SSR or if PostHog isn't initialized
    if (typeof window === "undefined" || !posthog?.__loaded) return;

    let detector: { stop: () => void } | null = null;

    // Lazy-load motorprint to avoid blocking initial render
    const initDetector = async () => {
      try {
        const { createBotDetector } = await import("@brainfish-ai/motorprint");

        detector = createBotDetector({
          onScore: ({ score, isBot, threshold, windows, reasons, signals }) => {
            const state = stateRef.current;

            // Determine traffic class
            const prevClass = state.trafficClass;
            const newClass: TrafficClass =
              windows >= 4 || signals ? (isBot ? "bot" : "human") : "unscored";

            // Check if this is a high-confidence bot detection
            const signalsLike: SignalsLike = signals ? {
              teleportClick: signals.teleportClick,
              pressure0: signals.pressure0,
              keylessInsert: signals.keylessInsert,
            } : {};
            const highConfidence = isHighConfidenceBot(isBot, score, threshold, windows, signalsLike);

            // Update state
            state.trafficClass = newClass;
            state.score = score;
            state.windows = windows;
            state.reasons = reasons;
            state.threshold = threshold;
            state.signals = signalsLike;
            state.highConfidenceBot = highConfidence;

            // Store in sessionStorage for puzzle to access
            if (typeof window !== "undefined") {
              sessionStorage.setItem("mp-verdict", JSON.stringify({
                trafficClass: newClass,
                highConfidenceBot: highConfidence,
              }));
            }

            // Register super properties for all future events
            posthog.register({
              traffic_class: newClass,
              motorprint_score: score,
              motorprint_windows: windows,
              motorprint_reasons: reasons?.join(",") || undefined,
            });

            // Capture verdict event when classification changes from unscored
            if (newClass !== "unscored" && newClass !== prevClass && !state.verdictReported) {
              posthog.capture("motorprint_verdict", {
                traffic_class: newClass,
                motorprint_score: score,
                motorprint_windows: windows,
                motorprint_threshold: threshold,
                motorprint_reasons: reasons?.join(","),
                motorprint_signals: signals
                  ? Object.entries(signals)
                      .filter(([_, v]) => v > 0)
                      .map(([k]) => k)
                      .join(",")
                  : undefined,
              });

              // Set as person property
              posthog.setPersonProperties({
                traffic_class: newClass,
              });

              state.verdictReported = true;

              // Show toast if UI features are enabled
              if (MOTORPRINT_UI_ENABLED) {
                if (newClass === "bot" && highConfidence) {
                  setShowToast("bot");
                } else if (newClass === "human") {
                  setShowToast("human");
                }
              }
            }
          },
        });
      } catch (err) {
        // Silent fail - observe-only, never break the page
        console.debug("Motorprint init failed:", err);
      }
    };

    // Start detection after a short delay to prioritize critical rendering
    const timeoutId = setTimeout(initDetector, 1000);

    return () => {
      clearTimeout(timeoutId);
      detector?.stop();
    };
  }, []);

  return (
    <>
      {showToast && <MotorprintToast variant={showToast} />}
    </>
  );
}
