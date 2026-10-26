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
import { useCallback, useEffect, useState } from "react";
import { Mark } from "./_landing/SiteHeader";
import { Coin } from "./_app/Coin";
import { ActivityView, KeysView, SettingsView, UsageView } from "./_app/AccountViews";
import { BillingView } from "./_app/BillingView";
import { CrawlView, InteractView, MonitorView, ParseView, ScrapeView, SearchView } from "./_app/RunViews";
import { api, fmtNum, type SsrUser, type ViewId } from "./_app/types";
import "./app.css";

export type { SsrUser } from "./_app/types";

export interface WebCrawlDashboardProps {
  initialUser: SsrUser;
}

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
const isView = (s: string): s is ViewId => ALL.some((i) => i.id === s);

export default function WebCrawlDashboard({ initialUser }: WebCrawlDashboardProps) {
  const [user, setUser] = useState<SsrUser>(initialUser);
  const [view, setView] = useState<ViewId>("search");
  const [navOpen, setNavOpen] = useState(false);

  // Deep link: /app#keys opens that view; back/forward keeps working.
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash.slice(1);
      if (isView(h)) setView(h);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNavOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  const go = (id: ViewId) => {
    setView(id);
    setNavOpen(false);
    history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0 });
  };

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api("/v1/auth/me");
      if (data.authenticated && data.user) {
        // The API names this `creditsLimit`; the SSR user uses `monthlyCreditLimit`.
        setUser({ ...data.user, monthlyCreditLimit: data.user.monthlyCreditLimit ?? data.user.creditsLimit ?? 0 });
      }
    } catch {
      // keep the last known user; the next run will retry
    }
  }, []);

  const logout = async () => {
    await fetch("/v1/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.assign("/login");
  };

  const current = ALL.find((i) => i.id === view)!;
  const limit = user.monthlyCreditLimit || 0;
  const leftPct = limit ? Math.round((user.creditsRemaining / limit) * 100) : 0;

  return (
    <div className="app" data-nav={navOpen ? "open" : undefined}>
      <div className="app-shell">
        <aside className="side" aria-label="Workspace">
          <a href="/" className="side-brand" aria-label="webcrawl home">
            <Mark />
            <span>webcrawl</span>
          </a>
          {NAV.map((g) => (
            <div key={g.label} className="side-group">
              <div className="side-label">{g.label}</div>
              <nav className="side-nav" aria-label={g.label}>
                {g.items.map(({ id, label, icon: I }) => (
                  <button key={id} type="button" className="side-item" aria-current={view === id ? "page" : undefined} onClick={() => go(id)}>
                    <I size={16} aria-hidden="true" />
                    {label}
                  </button>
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
              <button type="button" className="meter" onClick={() => go("usage")} title="See usage">
                <Coin size={16} />
                <span>
                  <b>{fmtNum(user.creditsRemaining)}</b> credits left
                </span>
                <span className={`bar${leftPct <= 15 ? " low" : ""}`} aria-hidden="true">
                  <i style={{ width: `${leftPct}%` }} />
                </span>
              </button>
            </div>
          </header>

          <main className="content" id="main">
            {view === "search" && <SearchView refreshUser={refreshUser} />}
            {view === "scrape" && <ScrapeView refreshUser={refreshUser} />}
            {view === "interact" && <InteractView refreshUser={refreshUser} />}
            {view === "parse" && <ParseView refreshUser={refreshUser} />}
            {view === "crawl" && <CrawlView refreshUser={refreshUser} />}
            {view === "monitor" && <MonitorView refreshUser={refreshUser} />}
            {view === "activity" && <ActivityView />}
            {view === "usage" && <UsageView />}
            {view === "billing" && <BillingView refreshUser={refreshUser} />}
            {view === "keys" && <KeysView />}
            {view === "settings" && <SettingsView user={user} refreshUser={refreshUser} />}
          </main>
        </div>
      </div>
    </div>
  );
}
