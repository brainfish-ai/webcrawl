// Floating header shared by the landing page and /use-cases.
// Links are root-relative so they work from any route.
import { LogoMark } from "./Logo";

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

/** Brand mark: the "Lift" isometric page stack (see ./Logo and /brand). */
export function Mark({ size = 24 }: { size?: number }) {
  return <LogoMark id="lift" size={size} className="mark" />;
}
