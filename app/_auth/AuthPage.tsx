import { isGitHubAuthConfigured } from "../../src/auth/github.js";
import AuthFigure from "../_landing/AuthFigure";
import SiteHeader from "../_landing/SiteHeader";
import AuthForm from "./AuthForm";
import GitHubAuthButton from "./GitHubAuthButton";
import "../landing.css";

const COPY = {
  login: {
    title: "Log in",
    lead: "We'll email you a 6-digit code. No password to remember.",
    swap: { text: "New to Webcrawl?", label: "Create an account", href: "/signup" },
  },
  signup: {
    title: "Create your account",
    lead: "1,000 free credits every month. No card needed.",
    swap: { text: "Already have an account?", label: "Log in", href: "/login" },
  },
} as const;

const AUTH_ERROR_COPY: Record<string, string> = {
  github_cancelled: "GitHub sign-in was cancelled. You can try again or use email.",
  github_failed: "GitHub sign-in failed. Try again, or continue with email.",
  github_email:
    "GitHub did not share a verified email. Make an email public on GitHub, or continue with email OTP.",
  github_unavailable: "GitHub sign-in is not available right now. Continue with email.",
  github_state: "That GitHub sign-in link expired. Start again from this page.",
};

/** Shared shell for /login and /signup: form on the left, isometric figure on the right. */
export default function AuthPage({
  mode,
  nextPath,
  authError,
}: {
  mode: "login" | "signup";
  nextPath?: string;
  authError?: string | null;
}) {
  const c = COPY[mode];
  const swapHref = nextPath ? `${c.swap.href}?next=${encodeURIComponent(nextPath)}` : c.swap.href;
  const githubEnabled = isGitHubAuthConfigured();
  const errorMessage =
    authError && AUTH_ERROR_COPY[authError] ? AUTH_ERROR_COPY[authError] : null;

  return (
    <div className="lp">
      <SiteHeader />
      <main className="auth">
        <div className="frame auth-grid">
          <section className="auth-panel" aria-labelledby="auth-title">
            <span className="fig-no">{mode === "login" ? "Welcome back" : "Get started"}</span>
            <h1 id="auth-title">{c.title}</h1>
            <p className="auth-lead">{c.lead}</p>
            {errorMessage && (
              <p className="auth-error auth-banner-error" role="alert">
                {errorMessage}
              </p>
            )}
            {githubEnabled && (
              <div className="auth-oauth">
                <GitHubAuthButton mode={mode} nextPath={nextPath} />
                <div className="auth-divider" role="separator" aria-label="or">
                  <span>or</span>
                </div>
              </div>
            )}
            <AuthForm mode={mode} nextPath={nextPath} />
            <p className="auth-swap">
              {c.swap.text} <a href={swapHref}>{c.swap.label}</a>
            </p>
          </section>
          <div className="auth-art">
            <AuthFigure />
          </div>
        </div>
      </main>
    </div>
  );
}
