"use client";

import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Key,
  MagnifyingGlass,
  PlugsConnected,
  Plus,
  TerminalWindow,
  TreeStructure,
  X,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { INTEGRATIONS } from "../../src/content/integrations";
import { useSession } from "./AppShell";
import { IntegrationLogo } from "./IntegrationLogo";
import { CopyButton } from "./ResultPanel";
import { api, fmtNum, type Json } from "./types";

const BANNER_DISMISS_KEY = "wc.ov.banner.dismissed";
const MCP_URL = "https://webcrawl.app/mcp";
const CLI_CMD = "npx webcrawl setup";
const SKILL_URL = "https://webcrawl.app/llms.txt";

const ASCII_LEFT = [
  "#MM##WWXX**~::..   ..::--~~==++",
  "##WW##WW**~~..    ..:--~++**XX",
  "WW##WW##XX::.    .:~=*XXOO##WW",
  "XXWWOO**~~-.    .-~*OO##WW##MM",
  "OO**++~~::.    .:=*XXWW##MM##W",
  "##WW##XX*+:.  .:=*OO##WW##MM##",
  "#MM##WWXX*+~..-~*XXWW##MM##WW#",
  "#MM##WWOO**~:::=*OO##WW##MM##W",
  "#MM##WWOO**~--:=*OO##WW##MM##W",
  "##WW##XX**+~--~+*XXWW##MM##WW#",
].join("\n");

const ASCII_RIGHT = [
  "++==~~--::..   ..::~**XXWW##MM#",
  "XX**++~--:..    ..~~**WW##WW##",
  "WW##OOXX*=:.    .::XX##WW##WW",
  "MM##WW##OO*~-.    .-~~**OOWWXX",
  "W##MM##WWXX*=:.    .::~~++**OO",
  "##MM##WW##OO*=:.  .:+*XX##WW##",
  "#WW##MM##WWXX*~-..~+*XXWW##MM#",
  "W##MM##WW##OO*=:::~**OOWW##MM#",
  "W##MM##WW##OO*=--:~**OOWW##MM#",
  "#WW##MM##WWXX*+~--~+**XX##WW##",
].join("\n");

const PLAYGROUND_TOOLS = [
  {
    href: "/app/search",
    title: "Search",
    description: "Live web search with clean snippets and structured shopping, travel, and property results.",
    tag: "Search",
    cost: "1 credit",
    icon: MagnifyingGlass,
  },
  {
    href: "/app/scrape",
    title: "Scrape",
    description: "Turn any webpage into clean LLM-ready markdown, HTML, screenshots, or structured JSON.",
    tag: "Scrape",
    cost: "1 credit",
    icon: FileText,
  },
  {
    href: "/app/crawl",
    title: "Crawl",
    description: "Recursively crawl entire documentation sites and blogs with automatic sitemap discovery.",
    tag: "Crawl",
    cost: "1 credit / page",
    icon: TreeStructure,
  },
] as const;

type DayPoint = {
  key: string;
  label: string;
  credits: number;
};

function buildSevenDaySeries(logs: Json[]): DayPoint[] {
  const days: DayPoint[] = [];
  const byKey = new Map<string, DayPoint>();
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label = `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
    const pt: DayPoint = { key, label, credits: 0 };
    days.push(pt);
    byKey.set(key, pt);
  }
  for (const log of logs) {
    if (!log?.createdAt) continue;
    const d = new Date(log.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const pt = byKey.get(key);
    if (pt) pt.credits += Number(log.creditsCharged ?? 0);
  }
  return days;
}

function smoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function IconCopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ov-icon-btn"
      aria-label={label}
      title={done ? "Copied" : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          // clipboard unavailable
        }
      }}
    >
      {done ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
    </button>
  );
}

function SevenDayChart({ points }: { points: DayPoint[] }) {
  const width = 560;
  const height = 176;
  const padX = 14;
  const padTop = 20;
  const baseY = 146;
  const maxVal = Math.max(1, ...points.map((p) => p.credits));
  const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((p, i) => ({
    x: padX + i * stepX,
    y: baseY - (p.credits / maxVal) * (baseY - padTop),
    ...p,
  }));

  const lineD = smoothPath(coords);
  const areaD =
    coords.length > 0
      ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`
      : "";

  const tickIndices = [0, 3, 6].filter((i) => i < coords.length);

  return (
    <div className="ov-chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="ov-chart" role="img" aria-label="Credits used over the last 7 days">
        <defs>
          <pattern id="ov-dot-matrix" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="var(--line)" />
          </pattern>
          <linearGradient id="ov-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--lime)" stopOpacity="0.42" />
            <stop offset="100%" stopColor="var(--lime)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <rect x={padX} y={10} width={width - padX * 2} height={baseY - 10} fill="url(#ov-dot-matrix)" rx="6" />
        <line x1={padX} y1={baseY} x2={width - padX} y2={baseY} stroke="var(--line)" strokeWidth="1" />
        {areaD && <path d={areaD} fill="url(#ov-area-grad)" />}
        {lineD && (
          <path
            d={lineD}
            fill="none"
            stroke="var(--violet)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coords.map((pt) => (
          <g key={pt.key}>
            <circle cx={pt.x} cy={pt.y} r={pt.credits > 0 ? 3.2 : 2.2} fill="var(--card)" stroke="var(--violet)" strokeWidth="1.8">
              <title>{`${pt.label}: ${fmtNum(pt.credits)} credits`}</title>
            </circle>
          </g>
        ))}
        {tickIndices.map((idx) => {
          const pt = coords[idx];
          const anchor = idx === 0 ? "start" : idx === coords.length - 1 ? "end" : "middle";
          return (
            <text
              key={pt.key}
              x={pt.x}
              y={height - 6}
              textAnchor={anchor}
              className="ov-chart-tick"
            >
              {pt.label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function OverviewView() {
  const { user, refreshUser } = useSession();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [usage, setUsage] = useState<Json | null>(null);
  const [logs, setLogs] = useState<Json[] | null>(null);
  const [keys, setKeys] = useState<Json[] | null>(null);
  const [creatingKey, setCreatingKey] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(BANNER_DISMISS_KEY) === "1") {
        setBannerDismissed(true);
      }
    } catch {
      // storage unavailable
    }
  }, []);

  const loadOverview = useCallback(async () => {
    const [usageRes, activityRes, keysRes] = await Promise.allSettled([
      api("/v1/account/usage"),
      api("/v1/account/activity?limit=100&offset=0"),
      api("/v1/account/keys"),
    ]);
    if (usageRes.status === "fulfilled" && usageRes.value.data.success !== false) {
      setUsage(usageRes.value.data);
    }
    if (activityRes.status === "fulfilled" && activityRes.value.data.success !== false) {
      setLogs(activityRes.value.data.logs ?? []);
    } else {
      setLogs([]);
    }
    if (keysRes.status === "fulfilled" && keysRes.value.data.success !== false) {
      setKeys(keysRes.value.data.keys ?? []);
    } else {
      setKeys([]);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      window.localStorage.setItem(BANNER_DISMISS_KEY, "1");
    } catch {
      // storage unavailable
    }
  };

  const handleQuickCreateKey = async () => {
    setCreatingKey(true);
    setKeyError(null);
    try {
      const { data } = await api("/v1/account/keys", {
        method: "POST",
        body: { name: `Default key ${new Date().toLocaleDateString("en", { month: "short", day: "numeric" })}` },
      });
      if (data.success && data.apiKey) {
        setNewSecret(typeof data.apiKey === "string" ? data.apiKey : data.apiKey.secret);
        await Promise.all([loadOverview(), refreshUser()]);
      } else {
        setKeyError(data.error || "Couldn't create the API key.");
      }
    } catch {
      setKeyError("Couldn't reach Webcrawl. Try again in a moment.");
    } finally {
      setCreatingKey(false);
    }
  };

  const series = useMemo(() => buildSevenDaySeries(logs ?? []), [logs]);
  const sevenDayTotal = useMemo(() => series.reduce((acc, p) => acc + p.credits, 0), [series]);

  const isEnterprise = (usage?.plan ?? user.plan) === "enterprise" || usage?.unlimited === true || user.unlimited === true;
  const limit = usage?.creditsLimit ?? user.monthlyCreditLimit ?? 0;
  const used = usage?.creditsUsed ?? user.creditsUsed ?? 0;
  const remaining = usage?.creditsRemaining ?? user.creditsRemaining ?? 0;
  const pct = !isEnterprise && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const resetLabel = usage?.nextResetAt
    ? new Date(usage.nextResetAt).toLocaleDateString("en", { month: "short", day: "numeric" })
    : null;

  const activeKeys = (keys ?? []).filter((k) => !k.revokedAt);

  return (
    <div className="ov-page">
      {!bannerDismissed && (
        <section className="ov-banner" aria-label="Webcrawl announcement">
          <pre className="ov-banner-ascii ov-banner-ascii-l" aria-hidden="true">
            {ASCII_LEFT}
          </pre>
          <pre className="ov-banner-ascii ov-banner-ascii-r" aria-hidden="true">
            {ASCII_RIGHT}
          </pre>
          <button
            type="button"
            className="ov-banner-close"
            aria-label="Dismiss banner"
            onClick={dismissBanner}
          >
            <X size={15} aria-hidden="true" />
          </button>
          <div className="ov-banner-inner">
            <span className="ov-banner-pill">
              <PlugsConnected size={13} aria-hidden="true" />
              Webcrawl MCP &amp; CLI
            </span>
            <h1>Web infrastructure to make your agents smarter.</h1>
            <p>
              Give your agents live search, clean markdown scraping, and deep site crawls through one open-source connection.
            </p>
            <div className="ov-banner-actions">
              <Link href="/app/search" className="ov-btn-lime">
                Open Playground
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/agents#connect" className="ov-btn-ghost">
                Connect an agent
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="ov-grid">
        {/* Left column: 7-day chart, Live credits, Integrations */}
        <div className="ov-col">
          <section className="card ov-card">
            <div className="ov-card-top">
              <div>
                <h2>Credits used - Last 7 days</h2>
              </div>
              <span className="ov-big-num">{logs === null ? "—" : fmtNum(sevenDayTotal)}</span>
            </div>
            <SevenDayChart points={series} />
          </section>

          <section className="card ov-card">
            <div className="ov-card-top">
              <div>
                <h2 className="ov-live-title">
                  Monthly credits
                  <span className="ov-live-tag">[ LIVE ]</span>
                </h2>
                <p className="ov-sub">
                  {isEnterprise ? (
                    "Unlimited credits on Enterprise."
                  ) : (
                    <>
                      {fmtNum(remaining)} credits remaining{resetLabel ? ` · resets ${resetLabel}` : ""}.{" "}
                      <Link href="/app/billing" className="ov-accent-link">
                        Upgrade plan
                      </Link>{" "}
                      for higher monthly limits.
                    </>
                  )}
                </p>
              </div>
              <Link href="/app/usage" className="btn btn-sm">
                Usage
              </Link>
            </div>

            <div className="ov-live-meter">
              <div className="ov-live-count">
                <span className="ov-count-badge">{isEnterprise ? "∞" : fmtNum(used)}</span>
                <span className="ov-count-text">
                  {isEnterprise ? (
                    <>
                      <b>{fmtNum(used)}</b> credits used this period
                    </>
                  ) : (
                    <>
                      of <b>{fmtNum(limit)}</b> monthly credits used ({pct}%)
                    </>
                  )}
                </span>
              </div>
              {!isEnterprise && (
                <div
                  className={`bar lg${pct >= 85 ? " low" : ""}`}
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Monthly credits used"
                >
                  <i style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          </section>

          <section className="card ov-card">
            <div className="ov-card-top">
              <div>
                <h2>Integrations</h2>
                <p className="ov-sub">Connect Webcrawl to coding agents, SDKs, and workflow builders.</p>
              </div>
              <Link href="/integrations" className="ov-text-link">
                All guides <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </div>
            <div className="ov-int-grid">
              {INTEGRATIONS.map((item) => (
                <Link key={item.slug} href={item.href} className="ov-int-tile">
                  <span className="ov-int-icon" aria-hidden="true">
                    <IntegrationLogo slug={item.slug} />
                  </span>
                  <span className="ov-int-name">{item.name}</span>
                  <ArrowUpRight size={13} className="ov-int-arrow" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: API key, Agent integrations, Playground tools */}
        <div className="ov-col">
          <section className="card ov-card">
            <div className="ov-card-top">
              <div>
                <h2>API key</h2>
                <p className="ov-sub">
                  {keys === null
                    ? "Loading keys…"
                    : activeKeys.length > 0
                      ? `${activeKeys.length} active ${activeKeys.length === 1 ? "key" : "keys"} ready for requests`
                      : "Create a key to start making requests"}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={creatingKey}
                onClick={handleQuickCreateKey}
              >
                {creatingKey ? <span className="spin" aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                Create API key
              </button>
            </div>

            {keyError && (
              <div className="alert alert-bad" style={{ marginTop: 12 }}>
                {keyError}
              </div>
            )}

            {newSecret && (
              <div className="alert alert-ok ov-secret-box" role="status">
                <span>
                  <strong>Key created.</strong> Copy it now — it won&apos;t be shown again.
                </span>
                <div className="secret">
                  <code>{newSecret}</code>
                  <CopyButton text={newSecret} />
                </div>
              </div>
            )}

            {activeKeys.length > 0 && (
              <div className="ov-key-row">
                <div className="ov-key-meta">
                  <Key size={14} aria-hidden="true" />
                  <span className="ov-key-name">{activeKeys[0].name || "API key"}</span>
                  <code className="ov-key-prefix">{activeKeys[0].keyPrefix ?? activeKeys[0].prefix ?? "wc_live_…"}</code>
                </div>
                <Link href="/app/keys" className="ov-text-link">
                  Manage keys <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>

          <section className="card ov-card">
            <div className="ov-card-top">
              <div>
                <h2>Agent integrations</h2>
                <p className="ov-sub">Give your AI agents web data</p>
              </div>
              <Link href="/agents#connect" className="btn btn-primary btn-sm">
                Set up an agent
              </Link>
            </div>

            <div className="ov-agent-rows">
              <div className="ov-agent-row">
                <div className="ov-agent-label">
                  <span>Docs / llms.txt</span>
                  <IconCopyButton text={SKILL_URL} label="Copy llms.txt URL" />
                </div>
                <a href={SKILL_URL} target="_blank" rel="noreferrer" className="ov-code-line ov-code-link">
                  <span>webcrawl.app/llms.txt</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </div>

              <div className="ov-agent-row">
                <div className="ov-agent-label">
                  <span className="ov-agent-label-icon">
                    <TerminalWindow size={13} aria-hidden="true" />
                    CLI
                  </span>
                  <IconCopyButton text={CLI_CMD} label="Copy CLI install command" />
                </div>
                <div className="ov-code-line">
                  <span className="ov-prompt">$</span>
                  <code>{CLI_CMD}</code>
                </div>
              </div>

              <div className="ov-agent-row">
                <div className="ov-agent-label">
                  <span>MCP</span>
                </div>
                <div className="ov-mcp-box">
                  <code className="ov-mcp-url">{MCP_URL}</code>
                  <CopyButton text={MCP_URL} label="Copy" />
                </div>
                <Link href="/agents#connect" className="ov-accent-link ov-guide-link">
                  See client setup guide <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>

          <section className="card ov-card">
            <div className="ov-card-top">
              <div>
                <h2>Playground tools</h2>
                <p className="ov-sub">Live web tools ready to test in your workspace</p>
              </div>
            </div>

            <div className="ov-tools-list">
              {PLAYGROUND_TOOLS.map(({ href, title, description, tag, cost, icon: Icon }) => (
                <Link key={href} href={href} className="ov-tool-item">
                  <span className="ov-tool-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <div className="ov-tool-body">
                    <div className="ov-tool-head">
                      <h3>{title}</h3>
                      <span className="ov-tool-cost">{cost}</span>
                    </div>
                    <p>{description}</p>
                    <span className="ov-tool-tag">{tag}</span>
                  </div>
                </Link>
              ))}
            </div>

            <div className="ov-card-footer">
              <Link href="/tools" className="ov-text-link">
                Browse all free web tools <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
