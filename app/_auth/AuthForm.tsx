"use client";

import { useRef, useState, useEffect } from "react";
import posthog from "posthog-js";
import { MOTORPRINT_UI_ENABLED } from "../../src/motorprint/config";
import MotorprintPuzzle from "../_analytics/MotorprintPuzzle";
import TurnstileField, { isTurnstileUiEnabled } from "./TurnstileField";

type Mode = "login" | "signup";

/** Passwordless email-code form shared by /login and /signup. */
export default function AuthForm({ mode, nextPath }: { mode: Mode; nextPath?: string }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPuzzle, setShowPuzzle] = useState(false);
  const [puzzleSolved, setPuzzleSolved] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileResetRef = useRef<(() => void) | null>(null);
  const turnstileEnabled = isTurnstileUiEnabled();

  useEffect(() => {
    // Check if we should show the puzzle for signup
    if (mode !== "signup" || !MOTORPRINT_UI_ENABLED) return;

    const verdictData = sessionStorage.getItem("mp-verdict");
    if (!verdictData) return;

    try {
      const verdict = JSON.parse(verdictData);
      if (verdict.trafficClass === "bot" && verdict.highConfidenceBot) {
        setShowPuzzle(true);
      }
    } catch {
      // Ignore parse errors
    }
  }, [mode]);

  const post = async (url: string, body: Record<string, unknown>) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    return (await res.json()) as Record<string, any>;
  };

  const turnstilePayload = (): Record<string, unknown> => {
    if (!turnstileEnabled) return {};
    return {
      action: mode,
      "cf-turnstile-response": turnstileToken,
    };
  };

  const resetTurnstile = () => {
    turnstileResetRef.current?.();
    setTurnstileToken("");
  };

  const send = async () => {
    setError(null);
    setBusy(true);
    try {
      const data = await post("/v1/auth/otp/send", {
        email: email.trim(),
        ...turnstilePayload(),
      });
      if (!data.success) {
        setError(data.error || "We couldn't send a code. Check the email and try again.");
        return;
      }
      setStep(2);
      if (data.devCode) {
        // Only returned when SMTP isn't configured (local/preview), so sign-in stays frictionless.
        setNote(`Dev mode: no email was sent. Your code is ${data.devCode}.`);
        setCode(String(data.devCode));
      } else {
        setNote(`We sent a 6-digit code to ${email.trim()}.`);
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
      // Tokens are single-use; the page stays active so we must mint a fresh one.
      resetTurnstile();
    }
  };

  const verify = async () => {
    // Check puzzle requirement for signup
    if (mode === "signup" && showPuzzle && !puzzleSolved) {
      setError("Please solve the puzzle first.");
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const data = await post("/v1/auth/otp/verify", {
        email: email.trim(),
        code: code.trim(),
        name: name.trim() || undefined,
        ...turnstilePayload(),
      });
      if (!data.success) {
        setError(data.error || "That code is wrong or has expired.");
        return;
      }

      const user = data.user as {
        id?: unknown;
        email?: unknown;
        name?: unknown;
        createdAt?: unknown;
      } | undefined;
      // Link anonymous pageviews to this account. Signup/login product events
      // are captured server-side in verifyOtpCode (covers CLI as well).
      if (typeof user?.id === "string" && user.id) {
        posthog.identify(user.id, {
          ...(typeof user.email === "string" ? { email: user.email } : {}),
          signup_method: "email_otp",
          provider: "email",
          ...(typeof user.createdAt === "string" && user.createdAt
            ? { created_at: user.createdAt }
            : {}),
          ...(typeof user.name === "string" && user.name ? { name: user.name } : {}),
        });
      }

      window.location.assign(nextPath || "/app");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
      resetTurnstile();
    }
  };

  const needsTurnstile = turnstileEnabled && !turnstileToken;

  return (
    <>
      <form
        className="auth-form"
        onSubmit={(e) => {
          e.preventDefault();
          void (step === 1 ? send() : verify());
        }}
      >
        {step === 1 ? (
          <>
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                autoFocus
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {mode === "signup" && (
              <div className="field">
                <label htmlFor="auth-name">Name <span>(optional)</span></label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}
          </>
        ) : (
          <>
            {note && <p className="auth-note" role="status">{note}</p>}
            <div className="field">
              <label htmlFor="auth-code">6-digit code</label>
              <input
                id="auth-code"
                className="auth-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                autoFocus
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </div>
          </>
        )}

        <TurnstileField
          action={mode}
          onToken={setTurnstileToken}
          resetRef={turnstileResetRef}
        />

        {step === 1 ? (
          <button
            className="btn btn-violet auth-submit"
            type="submit"
            disabled={busy || !email.trim() || needsTurnstile}
          >
            {busy ? "Sending code…" : "Email me a code"}
          </button>
        ) : (
          <>
            <button
              className="btn btn-violet auth-submit"
              type="submit"
              disabled={busy || code.length < 6 || needsTurnstile}
            >
              {busy ? "Checking…" : mode === "signup" ? "Create account" : "Log in"}
            </button>
            <button
              className="btn btn-ghost auth-back"
              type="button"
              onClick={() => {
                setStep(1);
                setCode("");
                setError(null);
                resetTurnstile();
              }}
            >
              Use a different email
            </button>
          </>
        )}
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
      {showPuzzle && !puzzleSolved && step === 2 && (
        <MotorprintPuzzle
          onSolved={() => setPuzzleSolved(true)}
          onFailed={() => {}}
        />
      )}
    </>
  );
}
