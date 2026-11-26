"use client";

import { useEffect, useState } from "react";
import posthog from "posthog-js";
import "./motorprint-toast.css";

type ToastVariant = "human" | "bot";

interface MotorprintToastProps {
  variant: ToastVariant;
  onDismiss: () => void;
}

function MotorprintToastContent({ variant, onDismiss }: MotorprintToastProps) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  const handleActionClick = () => {
    posthog.capture("motorprint_toast_click", {
      traffic_class: variant,
      action: variant === "human" ? "signup" : "docs",
    });
  };

  return (
    <div
      className={`mp-toast ${prefersReducedMotion ? "mp-toast-no-motion" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="mp-toast-content">
        {variant === "human" ? (
          <>
            <p>
              hey human 👋 glad you&apos;re here. you move like one of us.
            </p>
            <div className="mp-toast-actions">
              <a
                href="/signup"
                className="mp-toast-btn mp-toast-btn-primary"
                onClick={handleActionClick}
              >
                start crawling free
              </a>
              <button
                className="mp-toast-btn mp-toast-btn-ghost"
                onClick={onDismiss}
                aria-label="Dismiss"
              >
                dismiss
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              hey bot 🤖 we see you. your mouse moves like a spreadsheet. please
              stop spamming our app. if you&apos;re here to scrape, our API does it
              way better.
            </p>
            <div className="mp-toast-actions">
              <a
                href="/docs"
                className="mp-toast-btn mp-toast-btn-primary"
                onClick={handleActionClick}
              >
                read the docs
              </a>
              <button
                className="mp-toast-btn mp-toast-btn-ghost"
                onClick={onDismiss}
                aria-label="Dismiss"
              >
                dismiss
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function MotorprintToast({ variant }: { variant: ToastVariant }) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if already shown this session
    const key = `mp-toast-shown-${variant}`;
    if (sessionStorage.getItem(key)) {
      setDismissed(true);
      return;
    }

    // Don't show on signup page
    if (window.location.pathname === "/signup") {
      setDismissed(true);
      return;
    }

    // Mark as shown
    sessionStorage.setItem(key, "1");

    // Capture shown event
    posthog.capture("motorprint_toast_shown", {
      traffic_class: variant,
    });
  }, [variant]);

  if (dismissed) return null;

  return <MotorprintToastContent variant={variant} onDismiss={() => setDismissed(true)} />;
}
