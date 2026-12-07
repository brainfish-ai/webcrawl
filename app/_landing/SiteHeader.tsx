"use client";

// Floating header shared by the landing page and /use-cases.
// Links are root-relative so they work from any route.
import { GithubLogo, List, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useSignedIn } from "./authClient";
import { LogoMark } from "./Logo";

export const OPEN_SOURCE_URL = "https://github.com/brainfish-ai/webcrawl";

const NAV_LINKS = [
  { href: "/#product", label: "Product" },
  { href: "/tools", label: "Tools" },
  { href: "/use-cases", label: "Use cases" },
  { href: "/agents", label: "Agents" },
  { href: "/docs", label: "Docs" },
  { href: "/pricing", label: "Pricing" },
  { href: "/blog", label: "Blog" },
] as const;

export default function SiteHeader() {
  const signedIn = useSignedIn();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 921px)");
    const onChange = () => {
      if (media.matches) setOpen(false);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const ctaHref = signedIn ? "/app" : "/signup";
  const ctaLabel = signedIn ? "Dashboard" : "Get API key";

  return (
    <header className={`nav${open ? " is-open" : ""}`}>
      <div className="nav-bar">
        <a href="/" className="brand" aria-label="Webcrawl home" onClick={close}>
          <Mark /> <span>Webcrawl</span>
        </a>
        <nav className="nav-links" aria-label="Main">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className="nav-right">
          <a
            href={OPEN_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="nav-link nav-gh nav-desktop-only"
          >
            <GithubLogo size={16} weight="fill" aria-hidden="true" /> GitHub
          </a>
          {!signedIn && (
            <a href="/login" className="nav-link nav-desktop-only">
              Log in
            </a>
          )}
          <a href={ctaHref} className="btn btn-sm btn-ink" onClick={close}>
            {ctaLabel}
          </a>
          <button
            ref={toggleRef}
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={18} weight="bold" aria-hidden="true" /> : <List size={18} weight="bold" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div
        id={menuId}
        className="nav-panel"
        hidden={!open}
        aria-hidden={!open}
      >
        <nav className="nav-panel-links" aria-label="Mobile">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} onClick={close}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className="nav-panel-actions">
          <a
            href={OPEN_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="nav-link nav-gh"
            onClick={close}
          >
            <GithubLogo size={16} weight="fill" aria-hidden="true" /> GitHub
          </a>
          {!signedIn && (
            <a href="/login" className="nav-link" onClick={close}>
              Log in
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

/** Brand mark: the "Lift" isometric page stack (see ./Logo and /brand). */
export function Mark({ size = 24 }: { size?: number }) {
  return <LogoMark id="lift" size={size} className="mark" />;
}
