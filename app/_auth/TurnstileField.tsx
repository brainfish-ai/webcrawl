"use client";

import Script from "next/script";
import { useEffect, useRef, type MutableRefObject } from "react";

type TurnstileWidgetId = string;

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      appearance?: "always" | "execute" | "interaction-only";
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove?: (widgetId: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

/** Public site key presence — when unset, auth skips the widget and server check. */
export function isTurnstileUiEnabled(): boolean {
  return Boolean(SITE_KEY);
}

type Props = {
  /** Stable Turnstile action for this surface (`signup` or `login`). */
  action: "signup" | "login";
  onToken: (token: string) => void;
  /** Imperative handle so the parent can reset after each submit (tokens are single-use). */
  resetRef: MutableRefObject<(() => void) | null>;
};

/**
 * Explicit (managed) Turnstile widget for auth forms.
 * Loads api.js once; appearance is interaction-only to stay quiet when possible.
 */
export default function TurnstileField({ action, onToken, resetRef }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  function renderWidget() {
    if (!SITE_KEY || !window.turnstile || !containerRef.current) return;
    if (widgetIdRef.current !== null) return;

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: SITE_KEY,
      action,
      appearance: "interaction-only",
      theme: "light",
      callback: (token) => onTokenRef.current(token),
      "expired-callback": () => onTokenRef.current(""),
      "error-callback": () => onTokenRef.current(""),
    });
  }

  useEffect(() => {
    resetRef.current = () => {
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
      }
      onTokenRef.current("");
    };
    return () => {
      resetRef.current = null;
      if (widgetIdRef.current !== null && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Widget may already be gone on unmount.
        }
      }
      widgetIdRef.current = null;
    };
  }, [resetRef]);

  useEffect(() => {
    // If the script was already loaded (navigating login ↔ signup), render immediately.
    if (window.turnstile) renderWidget();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- render once per mount/action
  }, [action]);

  if (!SITE_KEY) return null;

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div
        ref={containerRef}
        className="auth-turnstile"
        data-action={action}
        aria-label="Bot verification"
      />
    </>
  );
}
