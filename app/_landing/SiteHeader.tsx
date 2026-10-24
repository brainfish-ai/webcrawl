// Floating header shared by the landing page and /use-cases.
// Links are root-relative so they work from any route.

export default function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="nav">
      <div className="nav-bar">
        <a href="/" className="brand" aria-label="webcrawl home">
          <Mark /> <span>webcrawl</span>
        </a>
        <nav className="nav-links" aria-label="Main">
          <a href="/#product">Product</a>
          <a href="/use-cases">Use cases</a>
          <a href="/#agents">Agents</a>
          <a href="/#pricing">Pricing</a>
        </nav>
        <div className="nav-right">
          {!signedIn && <a href="/login" className="nav-link">Log in</a>}
          <a href={signedIn ? "/app" : "/signup"} className="btn btn-sm btn-ink">
            {signedIn ? "Dashboard" : "Get API key"}
          </a>
        </div>
      </div>
    </header>
  );
}

export function Mark() {
  return (
    // Isometric mark: two stacked page plates, the top one lifted (violet).
    <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true" className="mark">
      <path d="M16 17.5 4 11.5v3L16 20.5l12-6v-3z" fill="#fff" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M4 18.5 16 24.5l12-6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" opacity=".45" />
      <path d="M16 4 4 10l12 6 12-6z" fill="#fff" stroke="#7c4dff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
