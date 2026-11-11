"use client";

// Floating header shared by the landing page and /use-cases.
// Links are root-relative so they work from any route.
import { GithubLogo } from "@phosphor-icons/react";
import { useSignedIn } from "./authClient";
import { LogoMark } from "./Logo";

export const OPEN_SOURCE_URL = "https://github.com/brainfish-ai/webcrawl-anything";

export default function SiteHeader() {
  const signedIn = useSignedIn();
  return (
    <header className="nav">
      <div className="nav-bar">
        <a href="/" className="brand" aria-label="Webcrawl home">
          <Mark /> <span>Webcrawl</span>
        </a>
        <nav className="nav-links" aria-label="Main">
          <a href="/#product">Product</a>
          <a href="/tools">Tools</a>
          <a href="/use-cases">Use cases</a>
          <a href="/agents">Agents</a>
          <a href="/docs">Docs</a>
          <a href="/pricing">Pricing</a>
          <a href="/blog">Blog</a>
        </nav>
        <div className="nav-right">
          <a href={OPEN_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="nav-link nav-gh">
            <GithubLogo size={16} weight="fill" aria-hidden="true" /> GitHub
          </a>
          {!signedIn && <a href="/login" className="nav-link">Log in</a>}
          <a href={signedIn ? "/app" : "/signup"} className="btn btn-sm btn-ink">
            {signedIn ? "Dashboard" : "Get API key"}
          </a>
        </div>
      </div>
    </header>
  );
}

/** Brand mark: the "Lift" isometric page stack (see ./Logo and /brand). */
export function Mark({ size = 24 }: { size?: number }) {
  return <LogoMark id="lift" size={size} className="mark" />;
}
