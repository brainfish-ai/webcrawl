import AuthFigure from "../_landing/AuthFigure";
import SiteHeader from "../_landing/SiteHeader";
import AuthForm from "./AuthForm";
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

/** Shared shell for /login and /signup: form on the left, isometric figure on the right. */
export default function AuthPage({ mode, nextPath }: { mode: "login" | "signup"; nextPath?: string }) {
  const c = COPY[mode];
  const swapHref = nextPath ? `${c.swap.href}?next=${encodeURIComponent(nextPath)}` : c.swap.href;
  return (
    <div className="lp">
      <SiteHeader signedIn={false} />
      <main className="auth">
        <div className="frame auth-grid">
          <section className="auth-panel" aria-labelledby="auth-title">
            <span className="fig-no">{mode === "login" ? "Welcome back" : "Get started"}</span>
            <h1 id="auth-title">{c.title}</h1>
            <p className="auth-lead">{c.lead}</p>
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
