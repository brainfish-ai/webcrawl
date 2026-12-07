"use client";

import type { Icon } from "@phosphor-icons/react";
import {
  ArrowUpRight,
  BookOpen,
  ChartBar,
  Check,
  ClockCounterClockwise,
  Copy,
  CreditCard,
  CursorClick,
  Eye,
  FileText,
  Files,
  GearSix,
  House,
  Key,
  List,
  MagnifyingGlass,
  SignOut,
  Sparkle,
  TreeStructure,
  X,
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

const OVERVIEW_ITEM = { id: "overview" as ViewId, label: "Overview", icon: House, group: "Workspace" };
const ALL = [OVERVIEW_ITEM, ...NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })))];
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

const INSTALL_PROMPT = "Set up webcrawl by following the steps in https://github.com/brainfish-ai/webcrawl";

type InstallAgentId = "claude" | "openai" | "agent";

const INSTALL_AGENTS: Array<{ id: InstallAgentId; label: string; title: string; icon: ReactNode }> = [
  {
    id: "claude",
    label: "Claude Code",
    title: "Paste in Claude Code",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z" />
      </svg>
    ),
  },
  {
    id: "openai",
    label: "Codex / ChatGPT",
    title: "Paste in Codex",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
        <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
      </svg>
    ),
  },
  {
    id: "agent",
    label: "Other coding agent",
    title: "Paste in your coding agent",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="6.5" y="7.5" width="11" height="9" rx="4.5" />
        <path d="M12 4v3.5M12 16.5V20M4.5 12h2M17.5 12h2" />
      </svg>
    ),
  },
];

export default function AppShell({ initialUser, children }: { initialUser: SsrUser; children: ReactNode }) {
  const [user, setUser] = useState<SsrUser>(initialUser);
  const [navOpen, setNavOpen] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<InstallAgentId | null>(null);
  const pathname = usePathname();
  const view = pathname.split("/")[2] ?? "";
  const current = ALL.find((i) => i.id === view) ?? ALL[0];

  const copyAgentPrompt = useCallback(() => {
    navigator.clipboard?.writeText(INSTALL_PROMPT).then(() => {
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 1800);
    });
  }, []);

  // Close the mobile drawer after navigating.
  useEffect(() => setNavOpen(false), [pathname]);

  useEffect(() => {
    if (!navOpen && !selectedAgent) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNavOpen(false);
        setSelectedAgent(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen, selectedAgent]);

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
            <nav className="side-nav side-top-nav" aria-label="Overview">
              <Link href={viewHref("overview")} className="side-item" aria-current={view === "overview" ? "page" : undefined}>
                <House size={16} aria-hidden="true" />
                Overview
              </Link>
            </nav>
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
            <div className="side-install">
              <span className="side-install-label">Install with</span>
              <div className="side-install-icons" role="group" aria-label="Install Webcrawl with your coding agent">
                {INSTALL_AGENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`side-install-btn${selectedAgent === a.id ? " is-active" : ""}`}
                    aria-label={`Install with ${a.label}`}
                    title={`Install with ${a.label}`}
                    onClick={() => {
                      setPromptCopied(false);
                      setSelectedAgent(a.id);
                    }}
                  >
                    {a.icon}
                  </button>
                ))}
              </div>
            </div>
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

          {selectedAgent && (
            <div className="side-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="side-agent-modal-title" onClick={() => setSelectedAgent(null)}>
              <div className="side-modal" onClick={(e) => e.stopPropagation()}>
                <div className="side-modal-top">
                  <div className="side-modal-title-row">
                    <h2 id="side-agent-modal-title">Paste in your coding agent</h2>
                  </div>
                  <div className="side-modal-actions">
                    <button type="button" className="side-modal-copy" onClick={copyAgentPrompt}>
                      {promptCopied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                      {promptCopied ? "Copied" : "Copy"}
                    </button>
                    <button type="button" className="side-modal-close" aria-label="Close dialog" onClick={() => setSelectedAgent(null)}>
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <pre className="side-modal-prompt"><code>{INSTALL_PROMPT}</code></pre>
                <div className="side-modal-foot">
                  <div className="side-install-icons" role="group" aria-label="Switch coding agent">
                    {INSTALL_AGENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className={`side-install-btn${selectedAgent === a.id ? " is-active" : ""}`}
                        aria-label={a.label}
                        title={a.label}
                        onClick={() => setSelectedAgent(a.id)}
                      >
                        {a.icon}
                      </button>
                    ))}
                  </div>
                  <Link href="/agents#connect" className="ov-text-link" onClick={() => setSelectedAgent(null)}>
                    Setup guide <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div className="main">
            <header className="topbar">
              <button type="button" className="btn btn-sm btn-quiet menu-btn" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen(true)}>
                <List size={18} aria-hidden="true" />
              </button>
              <span className="crumb">
                {current.group} / <b>{current.label}</b>
              </span>
              <div className="topbar-right">
                <Link href="/docs" className="topbar-action">
                  <BookOpen size={14} aria-hidden="true" />
                  Docs
                </Link>
                {!isEnterprise && (
                  <Link href={viewHref("billing")} className="topbar-upgrade">
                    <Sparkle size={14} aria-hidden="true" />
                    Upgrade
                  </Link>
                )}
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
