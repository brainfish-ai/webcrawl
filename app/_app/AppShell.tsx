"use client";

import type { Icon } from "@phosphor-icons/react";
import {
  ChartBar,
  ClockCounterClockwise,
  CreditCard,
  CursorClick,
  Eye,
  FileText,
  Files,
  GearSix,
  Key,
  List,
  MagnifyingGlass,
  SignOut,
  TreeStructure,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Mark } from "../_landing/SiteHeader";
import { Coin } from "./Coin";
import { api, fmtNum, type SsrUser, type ViewId } from "./types";

type NavItem = { id: ViewId; label: string; icon: Icon };

// Labels kept in sync with the platform UI test.
const NAV: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Playground",
    items: [
      { id: "search", label: "Search the web", icon: MagnifyingGlass },
      { id: "scrape", label: "Scrape a web page", icon: FileText },
      { id: "interact", label: "Interact with a page", icon: CursorClick },
      { id: "parse", label: "Parse a file", icon: Files },
      { id: "crawl", label: "Crawl entire website", icon: TreeStructure },
      { id: "monitor", label: "Monitor the web", icon: Eye },
    ],
  },
  {
    label: "Account",
    items: [
      { id: "activity", label: "Activity Logs", icon: ClockCounterClockwise },
      { id: "usage", label: "Usage", icon: ChartBar },
      { id: "billing", label: "Billing", icon: CreditCard },
      { id: "keys", label: "API Keys", icon: Key },
      { id: "settings", label: "Settings", icon: GearSix },
    ],
  },
];

const ALL = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));
export const VIEW_IDS = ALL.map((i) => i.id);
export const viewHref = (id: ViewId) => `/app/${id}`;

type Session = { user: SsrUser; refreshUser: () => Promise<void> };
const SessionCtx = createContext<Session | null>(null);

/** The signed-in user and a refresher (credits change after each run). */
export function useSession(): Session {
  const s = useContext(SessionCtx);
  if (!s) throw new Error("useSession must be used inside <AppShell>");
  return s;
}

export default function AppShell({ initialUser, children }: { initialUser: SsrUser; children: ReactNode }) {
  const [user, setUser] = useState<SsrUser>(initialUser);
  const [navOpen, setNavOpen] = useState(false);
  const pathname = usePathname();
  const view = pathname.split("/")[2] ?? "";
  const current = ALL.find((i) => i.id === view) ?? ALL[0];

  // Close the mobile drawer after navigating.
  useEffect(() => setNavOpen(false), [pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNavOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  useEffect(() => {
    posthog.identify(user.id, {
      email: user.email,
      signup_method: "email_otp",
      provider: "email",
      ...(user.createdAt ? { created_at: user.createdAt } : {}),
      ...(user.name ? { name: user.name } : {}),
    });
  }, [user.id, user.email, user.name, user.createdAt]);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api("/v1/auth/me");
      if (data.authenticated && data.user) {
        // The API names this `creditsLimit`; the SSR user uses `monthlyCreditLimit`.
        setUser({
          ...data.user,
          monthlyCreditLimit: data.user.monthlyCreditLimit ?? data.user.creditsLimit ?? 0,
          createdAt: data.user.createdAt ?? null,
        });
      }
    } catch {
      // keep the last known user; the next run will retry
    }
  }, []);

  const logout = async () => {
    posthog.reset();
    await fetch("/v1/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.assign("/login");
  };

  const isEnterprise = user.plan === "enterprise" || user.unlimited === true;
  const limit = user.monthlyCreditLimit || 0;
  const leftPct = isEnterprise
    ? 100
    : limit
      ? Math.min(100, Math.round((user.creditsRemaining / limit) * 100))
      : 0;

  return (
    <SessionCtx.Provider value={{ user, refreshUser }}>
      <div className="app" data-nav={navOpen ? "open" : undefined}>
        <div className="app-shell">
          <aside className="side" aria-label="Workspace">
            <Link href="/" className="side-brand" aria-label="Webcrawl home" prefetch={false}>
              <Mark />
              <span>Webcrawl</span>
            </Link>
            {NAV.map((g) => (
              <div key={g.label} className="side-group">
                <div className="side-label">{g.label}</div>
                <nav className="side-nav" aria-label={g.label}>
                  {g.items.map(({ id, label, icon: I }) => (
                    <Link key={id} href={viewHref(id)} className="side-item" aria-current={view === id ? "page" : undefined}>
                      <I size={16} aria-hidden="true" />
                      {label}
                    </Link>
                  ))}
                </nav>
              </div>
            ))}
            <div className="side-foot">
              <div className="side-user">
                <span className="avatar" aria-hidden="true">
                  <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
                    <circle cx="16" cy="13" r="5" fill="#fff" />
                    <path d="M6.5 28c1.4-4.6 5-7 9.5-7s8.1 2.4 9.5 7" fill="#fff" />
                  </svg>
                </span>
                <div>
                  <strong>{user.name || "Your account"}</strong>
                  <span>{user.email}</span>
                </div>
              </div>
              <button type="button" className="side-item" onClick={logout}>
                <SignOut size={16} aria-hidden="true" />
                Log out
              </button>
            </div>
          </aside>
          <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />

          <div className="main">
            <header className="topbar">
              <button type="button" className="btn btn-sm btn-quiet menu-btn" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen(true)}>
                <List size={18} aria-hidden="true" />
              </button>
              <span className="crumb">
                {current.group} / <b>{current.label}</b>
              </span>
              <div className="topbar-right">
                <Link href={viewHref("usage")} className="meter" title="See usage">
                  <Coin size={16} />
                  {isEnterprise ? (
                    <span>
                      <b>Unlimited</b> · Enterprise
                    </span>
                  ) : (
                    <>
                      <span>
                        <b>{fmtNum(user.creditsRemaining)}</b> credits left
                      </span>
                      <span className={`bar${leftPct <= 15 ? " low" : ""}`} aria-hidden="true">
                        <i style={{ width: `${leftPct}%` }} />
                      </span>
                    </>
                  )}
                </Link>
              </div>
            </header>

            <main className="content" id="main">
              {children}
            </main>
          </div>
        </div>
      </div>
    </SessionCtx.Provider>
  );
}
