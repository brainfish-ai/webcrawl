"use client";

import React, { useState, useEffect, useCallback } from "react";

export interface SsrUser {
  id: string;
  email: string;
  name?: string | null;
  monthlyCreditLimit: number;
  creditsUsed: number;
  creditsRemaining: number;
}

export interface WebCrawlDashboardProps {
  initialUser: SsrUser | null;
  storageDriver: string;
  openLoginOnMount?: boolean;
  /** Same-origin path to open after sign-in (e.g. the OAuth consent page). */
  nextPath?: string;
}

type ViewId =
  | "search"
  | "scrape"
  | "interact"
  | "parse"
  | "crawl"
  | "monitor"
  | "activity"
  | "usage"
  | "keys"
  | "settings";

const VIEW_META: Record<
  ViewId,
  {
    title: string;
    desc: string;
    cost: string;
    endpoint: string;
    section: "playground" | "account";
  }
> = {
  search: {
    title: "Search the web",
    desc: "Sub-millisecond hedged multi-engine search with 14 domain verticals, location capture, and MMR diversity ranking.",
    cost: "1 credit / search (+2 structured vertical)",
    endpoint: "POST /v1/search",
    section: "playground",
  },
  scrape: {
    title: "Scrape a web page",
    desc: "Anti-bot TLS impersonation + Patchright microVM fallback with shared L3 Supabase Postgres URL cache.",
    cost: "1 credit / page (+2 JSON schema)",
    endpoint: "POST /v1/scrape",
    section: "playground",
  },
  interact: {
    title: "Interact with a page",
    desc: "Execute multi-step browser actions (click, fill, wait, scroll, evaluate) inside an isolated microVM or headless browser.",
    cost: "3 credits (1 page + 2 browser sandbox)",
    endpoint: "POST /v1/interact",
    section: "playground",
  },
  parse: {
    title: "Parse a file",
    desc: "Extract clean Markdown, tables, metadata, and structured JSON from web documents, sitemaps, or HTML/XML/JSON files.",
    cost: "3 credits (1 page + 2 structured parser)",
    endpoint: "POST /v1/parse",
    section: "playground",
  },
  crawl: {
    title: "Crawl entire website",
    desc: "Discover URLs via sitemap or BFS fallback and crawl pages in parallel. Cached in Supabase Postgres (`crawled_pages` & `crawled_sites`) for 24h across users.",
    cost: "1 credit / page crawled (+2 structured schema)",
    endpoint: "POST /v1/crawl",
    section: "playground",
  },
  monitor: {
    title: "Monitor the web",
    desc: "Track content SHA-256 hashes on target URLs and trigger webhooks or diffs whenever a page changes.",
    cost: "1 credit / check",
    endpoint: "POST /v1/monitors",
    section: "playground",
  },
  activity: {
    title: "Activity Logs",
    desc: "Real-time audit trail of every API & Playground request, cache layer hit (L1/L2/L3 Supabase Postgres), latency, and credit charge.",
    cost: "Account",
    endpoint: "GET /v1/account/activity",
    section: "account",
  },
  usage: {
    title: "Usage & Monthly Credits",
    desc: "1,000 free monthly credits included. 1 credit per page crawl/scrape/search, +2 credits for structured extraction or browser interaction.",
    cost: "Account",
    endpoint: "GET /v1/account/usage",
    section: "account",
  },
  keys: {
    title: "API Keys",
    desc: "Create and revoke Bearer API keys (`wc_live_...`) for authenticating `/v1/*` API calls from your apps and agents.",
    cost: "Account",
    endpoint: "GET /v1/account/keys",
    section: "account",
  },
  settings: {
    title: "Account Settings",
    desc: "Manage your profile, Email OTP login identity, and workspace preferences.",
    cost: "Account",
    endpoint: "PATCH /v1/account/settings",
    section: "account",
  },
};

export default function WebCrawlDashboard({
  initialUser,
  storageDriver,
  openLoginOnMount = false,
  nextPath,
}: WebCrawlDashboardProps) {
  const [user, setUser] = useState<SsrUser | null>(initialUser);
  const [activeView, setActiveView] = useState<ViewId>("search");
  const [darkMode, setDarkMode] = useState(false);

  // Playground inputs
  const [searchQuery, setSearchQuery] = useState(
    "best noise cancelling headphones"
  );
  const [searchCategory, setSearchCategory] = useState("shopping");
  const [searchLocation, setSearchLocation] = useState("Sydney, Australia");
  const [searchLimit, setSearchLimit] = useState(8);

  const [scrapeUrl, setScrapeUrl] = useState("https://example.com");
  const [scrapeBypass, setScrapeBypass] = useState(false);
  const [scrapeSchema, setScrapeSchema] = useState("");

  const [interactUrl, setInteractUrl] = useState("https://example.com");
  const [interactActions, setInteractActions] = useState(
    '[\n  { "type": "wait", "ms": 300 },\n  { "type": "click", "selector": "a" }\n]'
  );

  const [parseUrl, setParseUrl] = useState("https://example.com");
  const [parseMode, setParseMode] = useState("sections");

  const [crawlUrl, setCrawlUrl] = useState("https://example.com");
  const [crawlMaxPages, setCrawlMaxPages] = useState(5);
  const [crawlConcurrency, setCrawlConcurrency] = useState(4);
  const [crawlBypass, setCrawlBypass] = useState(false);

  const [monitorUrl, setMonitorUrl] = useState("https://example.com");
  const [monitorInterval, setMonitorInterval] = useState(60);
  const [monitorsList, setMonitorsList] = useState<Array<Record<string, any>>>(
    []
  );

  // Output viewer state
  const [running, setRunning] = useState(false);
  const [lastRawResult, setLastRawResult] = useState<any>(null);
  const [lastPrettyText, setLastPrettyText] = useState<string>(
    '// Select a Playground tool and click "Run Request" to inspect live output.\n// Repeat URLs and websites are served from the shared L3 Supabase Postgres store.'
  );
  const [outputMode, setOutputMode] = useState<"pretty" | "json" | "curl">(
    "pretty"
  );
  const [statusMeta, setStatusMeta] = useState<{
    statusText: string;
    cacheLayer?: string;
    creditsCharged?: string;
  }>({ statusText: "Ready" });

  // Account state
  const [activityLogs, setActivityLogs] = useState<Array<Record<string, any>>>(
    []
  );
  const [usageData, setUsageData] = useState<{
    usage?: {
      creditsUsed: number;
      creditsRemaining: number;
      monthlyLimit: number;
    };
    ledger?: Array<Record<string, any>>;
  }>({});
  const [apiKeys, setApiKeys] = useState<Array<Record<string, any>>>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [newlyCreatedKeySecret, setNewlyCreatedKeySecret] = useState<
    string | null
  >(null);
  const [settingsName, setSettingsName] = useState(initialUser?.name || "");
  const [settingsStatus, setSettingsStatus] = useState("");

  // Email OTP Modal state
  const [authModalOpen, setAuthModalOpen] = useState(openLoginOnMount);
  const [otpStep, setOtpStep] = useState<1 | 2>(1);
  const [otpEmail, setOtpEmail] = useState("");
  const [otpName, setOtpName] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpPreviewBanner, setOtpPreviewBanner] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [darkMode]);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/v1/auth/me", { credentials: "same-origin" });
      const data = await res.json();
      if (data.authenticated && data.user) {
        setUser(data.user);
        setSettingsName(data.user.name || "");
      } else {
        setUser(null);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadAccountViewData = useCallback(async (view: ViewId) => {
    if (view === "activity") {
      const res = await fetch("/v1/account/activity?limit=50", {
        credentials: "same-origin",
      });
      const data = await res.json();
      if (data.success) setActivityLogs(data.logs || []);
    } else if (view === "usage") {
      const res = await fetch("/v1/account/usage", {
        credentials: "same-origin",
      });
      const data = await res.json();
      if (data.success) setUsageData(data);
    } else if (view === "keys") {
      const res = await fetch("/v1/account/keys", {
        credentials: "same-origin",
      });
      const data = await res.json();
      if (data.success) setApiKeys(data.keys || []);
    } else if (view === "monitor") {
      const res = await fetch("/v1/monitors", { credentials: "same-origin" });
      const data = await res.json();
      if (data.success) setMonitorsList(data.monitors || []);
    }
  }, []);

  useEffect(() => {
    loadAccountViewData(activeView);
  }, [activeView, loadAccountViewData]);

  const buildPayload = useCallback((): {
    endpoint: string;
    body: Record<string, unknown>;
  } => {
    if (activeView === "search") {
      return {
        endpoint: "/v1/search",
        body: {
          query: searchQuery.trim(),
          category: searchCategory,
          location: searchLocation.trim() || undefined,
          limit: Number(searchLimit) || 8,
        },
      };
    }
    if (activeView === "scrape") {
      let extractSchema: unknown = undefined;
      if (scrapeSchema.trim()) {
        try {
          extractSchema = JSON.parse(scrapeSchema);
        } catch {
          // ignore invalid json
        }
      }
      return {
        endpoint: "/v1/scrape",
        body: {
          url: scrapeUrl.trim(),
          bypassCache: scrapeBypass,
          ...(extractSchema ? { extract: { schema: extractSchema } } : {}),
        },
      };
    }
    if (activeView === "interact") {
      let actions: unknown[] = [];
      try {
        actions = JSON.parse(interactActions || "[]");
      } catch {
        actions = [];
      }
      return {
        endpoint: "/v1/interact",
        body: { url: interactUrl.trim(), actions },
      };
    }
    if (activeView === "parse") {
      return {
        endpoint: "/v1/parse",
        body: { url: parseUrl.trim(), mode: parseMode },
      };
    }
    if (activeView === "crawl") {
      return {
        endpoint: "/v1/crawl",
        body: {
          url: crawlUrl.trim(),
          maxPages: Number(crawlMaxPages) || 5,
          concurrency: Number(crawlConcurrency) || 4,
          bypassCache: crawlBypass,
        },
      };
    }
    return {
      endpoint: "/v1/monitors",
      body: {
        url: monitorUrl.trim(),
        intervalMinutes: Number(monitorInterval) || 60,
        checkNow: true,
      },
    };
  }, [
    activeView,
    searchQuery,
    searchCategory,
    searchLocation,
    searchLimit,
    scrapeUrl,
    scrapeBypass,
    scrapeSchema,
    interactUrl,
    interactActions,
    parseUrl,
    parseMode,
    crawlUrl,
    crawlMaxPages,
    crawlConcurrency,
    crawlBypass,
    monitorUrl,
    monitorInterval,
  ]);

  const formatPrettyOutput = (view: ViewId, data: any): string => {
    if (!data) return "// No output yet";
    if (view === "search" && Array.isArray(data.data)) {
      return data.data
        .map(
          (r: any, idx: number) =>
            `${idx + 1}. ${r.title}\n   URL: ${r.url}${
              r.price ? ` | Price: ${r.price.raw}` : ""
            }\n   ${r.description || ""}\n`
        )
        .join("\n");
    }
    if (view === "scrape" && data.data) {
      return `# ${data.data.title || data.data.url}\n\nCache Layer: ${
        data.data.cacheLayer || "miss"
      } (cached=${Boolean(data.data.cached)})\nWord Count: ${
        data.data.wordCount || 0
      }\n\n---\n\n${data.data.markdown || ""}`;
    }
    if (view === "crawl" && Array.isArray(data.pages)) {
      return (
        `Crawled ${data.totalCrawled} pages (${data.cacheHits} served from L3 Supabase Postgres / cache, ${data.freshFetches} fresh fetches)\nCredits Charged: ${data.creditsCharged}\n\n` +
        data.pages
          .map(
            (p: any, i: number) =>
              `### [${i + 1}] ${p.title || p.url} (${p.cacheLayer})\nURL: ${
                p.url
              }\nWords: ${p.wordCount}\n\n${(p.markdown || "").slice(
                0,
                400
              )}...\n`
          )
          .join("\n---\n")
      );
    }
    if (view === "parse" && data.data) {
      return `# Parsed Document: ${data.data.title}\nWords: ${
        data.data.wordCount
      } | Headings: ${(data.data.headings || []).length} | Tables: ${
        (data.data.tables || []).length
      }\n\n${data.data.markdown || ""}`;
    }
    if (view === "interact" && data.data) {
      return (
        `# Browser Interaction Log (${data.data.url})\n` +
        (data.data.interactionLog || [])
          .map(
            (s: any) =>
              `- Step ${s.step}: ${s.action} (${s.target || ""}) -> ${s.status}`
          )
          .join("\n") +
        `\n\n---\n\n${data.data.markdown || ""}`
      );
    }
    return JSON.stringify(data, null, 2);
  };

  const runPlayground = async () => {
    const { endpoint, body } = buildPayload();
    setRunning(true);
    setStatusMeta({ statusText: "Running..." });
    const t0 = performance.now();
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      const elapsed = Math.round(performance.now() - t0);
      const data = await res.json();
      setLastRawResult(data);
      setLastPrettyText(formatPrettyOutput(activeView, data));
      const cacheLayer =
        res.headers.get("X-Cache-Layer") ||
        data?.data?.cacheLayer ||
        data?.cacheLayer ||
        undefined;
      const creditsCharged =
        res.headers.get("X-Credits-Charged") ??
        (data?.creditsCharged !== undefined
          ? String(data.creditsCharged)
          : undefined);
      setStatusMeta({
        statusText: `${res.status} OK · ${elapsed}ms`,
        cacheLayer,
        creditsCharged,
      });
      await refreshSession();
      if (activeView === "monitor") {
        await loadAccountViewData("monitor");
      }
    } catch (err: any) {
      setStatusMeta({ statusText: "Error" });
      setLastPrettyText("Request failed: " + (err?.message || String(err)));
    } finally {
      setRunning(false);
    }
  };

  const handleSendOtp = async () => {
    setOtpError(null);
    if (!otpEmail.includes("@")) {
      setOtpError("Please enter a valid email address.");
      return;
    }
    setOtpLoading(true);
    try {
      const res = await fetch("/v1/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: otpEmail.trim() }),
      });
      const data = await res.json();
      if (!data.success) {
        setOtpError(data.error || "Failed to send OTP");
        return;
      }
      setOtpStep(2);
      if (data.previewOtp) {
        setOtpPreviewBanner(
          `Code sent (${data.delivery}): ${data.previewOtp}`
        );
        setOtpCode(data.previewOtp);
      } else {
        setOtpPreviewBanner(`6-digit code sent via SMTP to ${otpEmail}`);
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError(null);
    setOtpLoading(true);
    try {
      const res = await fetch("/v1/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          email: otpEmail.trim(),
          code: otpCode.trim(),
          name: otpName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setOtpError(data.error || "Invalid or expired OTP code");
        return;
      }
      if (nextPath) {
        window.location.assign(nextPath);
        return;
      }
      setAuthModalOpen(false);
      await refreshSession();
      await loadAccountViewData(activeView);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/v1/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
    setUser(null);
  };

  const handleCreateApiKey = async () => {
    if (!user) {
      setAuthModalOpen(true);
      setOtpStep(1);
      return;
    }
    const res = await fetch("/v1/account/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ name: newKeyName.trim() || "Production Key" }),
    });
    const data = await res.json();
    if (data.success && data.apiKey) {
      setNewlyCreatedKeySecret(data.apiKey.secret);
      setNewKeyName("");
      await loadAccountViewData("keys");
    }
  };

  const handleRevokeApiKey = async (id: string) => {
    await fetch(`/v1/account/keys/${id}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    await loadAccountViewData("keys");
  };

  const handleSaveSettings = async () => {
    const res = await fetch("/v1/account/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ name: settingsName.trim() }),
    });
    const data = await res.json();
    if (data.success) {
      setSettingsStatus("Saved!");
      await refreshSession();
      setTimeout(() => setSettingsStatus(""), 2000);
    }
  };

  const currentMeta = VIEW_META[activeView];
  const { endpoint: currentEndpoint, body: currentBody } = buildPayload();
  const curlSnippet = `curl -X POST https://webcrawl.app${currentEndpoint} \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer wc_live_YOUR_API_KEY" \\\n  -d '${JSON.stringify(
    currentBody,
    null,
    2
  )}'`;

  const ViewerText =
    outputMode === "json"
      ? lastRawResult
        ? JSON.stringify(lastRawResult, null, 2)
        : "// No response yet"
      : outputMode === "curl"
      ? curlSnippet
      : lastPrettyText;

  return (
    <div>
      {/* Topbar */}
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <a href="/app" className="brand">
            <span className="brand-mark">W</span>
            <span>WebCrawl</span>
          </a>
          <span className="bf-badge bf-badge-lime">
            1,000 Free Monthly Credits
          </span>
          <span className="bf-badge mono" style={{ fontSize: 11 }}>
            L3 Store:{" "}
            {storageDriver === "postgres"
              ? "Supabase Postgres"
              : "Postgres / Memory"}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {user && (
            <div className="bf-badge bf-badge-lime">
              <span>⚡</span>
              <span>
                {user.creditsRemaining.toLocaleString()} /{" "}
                {user.monthlyCreditLimit.toLocaleString()}
              </span>
              <span>credits</span>
            </div>
          )}
          <button
            className="bf-btn bf-btn-secondary"
            style={{ padding: "6px 11px", fontSize: 12.5 }}
            onClick={() => setDarkMode((d) => !d)}
          >
            {darkMode ? "☀ Light" : "☾ Dark"}
          </button>
          {user ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                {user.email}
              </span>
              <button
                className="bf-btn bf-btn-secondary"
                style={{ padding: "6px 12px", fontSize: 12.5 }}
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              className="bf-btn bf-btn-primary"
              onClick={() => {
                setAuthModalOpen(true);
                setOtpStep(1);
              }}
            >
              Sign in with Email OTP
            </button>
          )}
        </div>
      </header>

      <div className="app-shell">
        {/* Sidebar */}
        <aside className="sidebar">
          <div>
            <div className="nav-section-title">Playground</div>
            <div className="nav-list">
              {(
                [
                  ["search", "Search the web", "1 cr"],
                  ["scrape", "Scrape a web page", "1 cr"],
                  ["interact", "Interact with a page", "3 cr"],
                  ["parse", "Parse a file", "3 cr"],
                  ["crawl", "Crawl entire website", "1 cr/pg"],
                  ["monitor", "Monitor the web", "1 cr"],
                ] as const
              ).map(([id, label, pill]) => (
                <button
                  key={id}
                  className={`nav-item ${activeView === id ? "active" : ""}`}
                  onClick={() => setActiveView(id)}
                >
                  <span>{label}</span>
                  <span className="nav-credit-pill">{pill}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="nav-section-title">Account</div>
            <div className="nav-list">
              {(
                [
                  ["activity", "Activity Logs"],
                  ["usage", "Usage"],
                  ["keys", "API Keys"],
                  ["settings", "Settings"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  className={`nav-item ${activeView === id ? "active" : ""}`}
                  onClick={() => setActiveView(id)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div
            className="tremor-card"
            style={{
              padding: 14,
              marginTop: "auto",
              background: "var(--bg-subtle)",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
              Shared L3 Postgres Store
            </div>
            <p
              style={{
                fontSize: 11.5,
                color: "var(--text-secondary)",
                lineHeight: 1.45,
              }}
            >
              Every crawled URL &amp; website is persisted in Supabase Postgres
              (`mfvrtndverdwnzxocnva`). Repeat URLs return immediately from DB
              unless <code className="mono">bypassCache</code> is enabled.
            </p>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="main-area">
          <div className="hero-banner">
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 6,
                }}
              >
                <span
                  style={{
                    background: "var(--bf-lime)",
                    color: "#171717",
                    fontSize: 11,
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: 999,
                  }}
                >
                  BRAINFISH DESIGN SYSTEM · NEXT.JS SSR
                </span>
                <span style={{ fontSize: 12, color: "#a3a3a3" }}>
                  Supabase Postgres + 4-Layer Anti-Bot Engine
                </span>
              </div>
              <h1
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                }}
              >
                {currentMeta.title}
              </h1>
              <p style={{ fontSize: 13, color: "#d4d4d4", marginTop: 2 }}>
                {currentMeta.desc}
              </p>
            </div>
            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <span
                className="bf-badge"
                style={{
                  background: "rgba(255,255,255,0.1)",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.2)",
                }}
              >
                {currentMeta.cost}
              </span>
              {!user && (
                <button
                  className="bf-btn bf-btn-lime"
                  onClick={() => {
                    setAuthModalOpen(true);
                    setOtpStep(1);
                  }}
                >
                  Claim 1,000 Free Credits →
                </button>
              )}
            </div>
          </div>

          {currentMeta.section === "playground" ? (
            <div className="workspace-grid">
              {/* Left Form Card */}
              <div className="tremor-card" style={{ padding: 20 }}>
                {activeView === "search" && (
                  <div>
                    <div className="form-row">
                      <label className="form-label">
                        <span>Search Query</span>
                        <span className="mono" style={{ fontSize: 11 }}>
                          POST /v1/search
                        </span>
                      </label>
                      <input
                        className="bf-input"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    <div className="form-row">
                      <label className="form-label">Vertical Category</label>
                      <div className="bf-radio-group">
                        {[
                          "general",
                          "news",
                          "shopping",
                          "real_estate",
                          "jobs",
                          "flights",
                          "hotels",
                          "academic",
                          "code",
                          "finance",
                        ].map((cat) => (
                          <span
                            key={cat}
                            className={`bf-radio ${
                              searchCategory === cat ? "active" : ""
                            }`}
                            onClick={() => setSearchCategory(cat)}
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 110px",
                        gap: 12,
                      }}
                    >
                      <div className="form-row">
                        <label className="form-label">
                          User Location (proximity boost)
                        </label>
                        <input
                          className="bf-input"
                          value={searchLocation}
                          onChange={(e) => setSearchLocation(e.target.value)}
                        />
                      </div>
                      <div className="form-row">
                        <label className="form-label">Limit</label>
                        <input
                          type="number"
                          className="bf-input"
                          value={searchLimit}
                          min={1}
                          max={25}
                          onChange={(e) =>
                            setSearchLimit(Number(e.target.value))
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeView === "scrape" && (
                  <div>
                    <div className="form-row">
                      <label className="form-label">
                        <span>Target Web Page URL</span>
                        <span className="mono" style={{ fontSize: 11 }}>
                          POST /v1/scrape
                        </span>
                      </label>
                      <input
                        className="bf-input"
                        value={scrapeUrl}
                        onChange={(e) => setScrapeUrl(e.target.value)}
                      />
                    </div>
                    <div className="form-row">
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={scrapeBypass}
                          onChange={(e) => setScrapeBypass(e.target.checked)}
                        />
                        <span>
                          Bypass L3 Supabase Postgres URL store (force fresh
                          crawl)
                        </span>
                      </label>
                    </div>
                    <div className="form-row">
                      <label className="form-label">
                        <span>Optional Structured JSON Schema (+2 credits)</span>
                      </label>
                      <textarea
                        className="bf-textarea mono"
                        rows={3}
                        value={scrapeSchema}
                        onChange={(e) => setScrapeSchema(e.target.value)}
                        placeholder='{"title": "string", "summary": "string"}'
                      />
                    </div>
                  </div>
                )}

                {activeView === "interact" && (
                  <div>
                    <div className="form-row">
                      <label className="form-label">
                        <span>Target Page URL</span>
                        <span className="mono" style={{ fontSize: 11 }}>
                          POST /v1/interact
                        </span>
                      </label>
                      <input
                        className="bf-input"
                        value={interactUrl}
                        onChange={(e) => setInteractUrl(e.target.value)}
                      />
                    </div>
                    <div className="form-row">
                      <label className="form-label">
                        Browser Actions (JSON steps)
                      </label>
                      <textarea
                        className="bf-textarea mono"
                        rows={5}
                        value={interactActions}
                        onChange={(e) => setInteractActions(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {activeView === "parse" && (
                  <div>
                    <div className="form-row">
                      <label className="form-label">
                        <span>Document / File URL</span>
                        <span className="mono" style={{ fontSize: 11 }}>
                          POST /v1/parse
                        </span>
                      </label>
                      <input
                        className="bf-input"
                        value={parseUrl}
                        onChange={(e) => setParseUrl(e.target.value)}
                      />
                    </div>
                    <div className="form-row">
                      <label className="form-label">Parse Mode</label>
                      <select
                        className="bf-select"
                        value={parseMode}
                        onChange={(e) => setParseMode(e.target.value)}
                      >
                        <option value="sections">
                          Structured Sections + Tables + Links
                        </option>
                        <option value="markdown">Clean Markdown Only</option>
                      </select>
                    </div>
                  </div>
                )}

                {activeView === "crawl" && (
                  <div>
                    <div className="form-row">
                      <label className="form-label">
                        <span>Website Root URL</span>
                        <span className="mono" style={{ fontSize: 11 }}>
                          POST /v1/crawl
                        </span>
                      </label>
                      <input
                        className="bf-input"
                        value={crawlUrl}
                        onChange={(e) => setCrawlUrl(e.target.value)}
                      />
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 12,
                      }}
                    >
                      <div className="form-row">
                        <label className="form-label">
                          Max Pages (1 credit/page)
                        </label>
                        <input
                          type="number"
                          className="bf-input"
                          value={crawlMaxPages}
                          min={1}
                          max={25}
                          onChange={(e) =>
                            setCrawlMaxPages(Number(e.target.value))
                          }
                        />
                      </div>
                      <div className="form-row">
                        <label className="form-label">Concurrency</label>
                        <input
                          type="number"
                          className="bf-input"
                          value={crawlConcurrency}
                          min={1}
                          max={10}
                          onChange={(e) =>
                            setCrawlConcurrency(Number(e.target.value))
                          }
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={crawlBypass}
                          onChange={(e) => setCrawlBypass(e.target.checked)}
                        />
                        <span>
                          Bypass 24h Supabase Postgres Website &amp; Page Cache
                        </span>
                      </label>
                    </div>
                  </div>
                )}

                {activeView === "monitor" && (
                  <div>
                    <div className="form-row">
                      <label className="form-label">
                        <span>URL to Monitor for Content Changes</span>
                        <span className="mono" style={{ fontSize: 11 }}>
                          POST /v1/monitors
                        </span>
                      </label>
                      <input
                        className="bf-input"
                        value={monitorUrl}
                        onChange={(e) => setMonitorUrl(e.target.value)}
                      />
                    </div>
                    <div className="form-row">
                      <label className="form-label">
                        Check Interval (minutes)
                      </label>
                      <input
                        type="number"
                        className="bf-input"
                        value={monitorInterval}
                        min={5}
                        max={1440}
                        onChange={(e) =>
                          setMonitorInterval(Number(e.target.value))
                        }
                      />
                    </div>
                    {monitorsList.length > 0 && (
                      <div style={{ marginTop: 12 }}>
                        <div className="form-label">Active Monitors</div>
                        {monitorsList.map((m) => (
                          <div
                            key={m.id}
                            style={{
                              padding: 8,
                              border: "1px solid var(--border-default)",
                              borderRadius: 6,
                              marginTop: 6,
                              fontSize: 12,
                              display: "flex",
                              justifyContent: "space-between",
                            }}
                          >
                            <span className="mono">{m.url}</span>
                            <span className="bf-badge bf-badge-lime">
                              {m.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div
                  style={{
                    marginTop: 16,
                    paddingTop: 14,
                    borderTop: "1px solid var(--border-default)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {currentMeta.endpoint}
                  </span>
                  <button
                    className="bf-btn bf-btn-primary"
                    onClick={runPlayground}
                    disabled={running}
                  >
                    {running ? "Running..." : "▶ Run Request"}
                  </button>
                </div>
              </div>

              {/* Right Result Card */}
              <div className="tremor-card" style={{ overflow: "hidden" }}>
                <div
                  style={{
                    padding: "11px 16px",
                    borderBottom: "1px solid var(--border-default)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: "var(--bg-subtle)",
                  }}
                >
                  <div style={{ display: "flex", gap: 6 }}>
                    {(["pretty", "json", "curl"] as const).map((m) => (
                      <span
                        key={m}
                        className={`bf-radio ${
                          outputMode === m ? "active" : ""
                        }`}
                        onClick={() => setOutputMode(m)}
                      >
                        {m === "pretty"
                          ? "Markdown / Preview"
                          : m === "json"
                          ? "Raw JSON"
                          : "cURL"}
                      </span>
                    ))}
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    {statusMeta.cacheLayer && (
                      <span className="bf-badge bf-badge-lime">
                        Cache: {statusMeta.cacheLayer}
                      </span>
                    )}
                    {statusMeta.creditsCharged !== undefined && (
                      <span className="bf-badge">
                        -{statusMeta.creditsCharged} cr
                      </span>
                    )}
                    <span
                      className="mono"
                      style={{ fontSize: 11.5, color: "var(--text-muted)" }}
                    >
                      {statusMeta.statusText}
                    </span>
                  </div>
                </div>
                <pre className="code-viewer mono">{ViewerText}</pre>
              </div>
            </div>
          ) : (
            /* Account Views */
            <div>
              {activeView === "activity" && (
                <div className="tremor-card" style={{ overflow: "hidden" }}>
                  <div
                    style={{
                      padding: "16px 20px",
                      borderBottom: "1px solid var(--border-default)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <h3 style={{ fontSize: 15, fontWeight: 700 }}>
                        Recent API &amp; Playground Activity
                      </h3>
                      <p
                        style={{ fontSize: 12.5, color: "var(--text-secondary)" }}
                      >
                        Every crawl, scrape, search, and cache hit across L1
                        memory, L2 disk, and L3 Supabase Postgres.
                      </p>
                    </div>
                    <button
                      className="bf-btn bf-btn-secondary"
                      onClick={() => loadAccountViewData("activity")}
                    >
                      Refresh
                    </button>
                  </div>
                  <div style={{ overflowX: "auto" }}>
                    <table className="bf-table">
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Endpoint</th>
                          <th>Target / Query</th>
                          <th>Status</th>
                          <th>Cache Layer</th>
                          <th>Credits</th>
                          <th>Latency</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activityLogs.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              style={{
                                textAlign: "center",
                                color: "var(--text-muted)",
                                padding: 28,
                              }}
                            >
                              {user
                                ? "No activity logs yet. Run a request in the Playground!"
                                : "Sign in with Email OTP to track your Activity Logs."}
                            </td>
                          </tr>
                        ) : (
                          activityLogs.map((l) => (
                            <tr key={l.id}>
                              <td
                                className="mono"
                                style={{
                                  fontSize: 11.5,
                                  color: "var(--text-muted)",
                                }}
                              >
                                {new Date(l.createdAt).toLocaleTimeString()}
                              </td>
                              <td>
                                <span className="bf-badge mono">
                                  {l.method} {l.endpoint}
                                </span>
                              </td>
                              <td
                                className="mono"
                                style={{
                                  fontSize: 12,
                                  maxWidth: 260,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {l.targetUrlOrQuery || "-"}
                              </td>
                              <td>{l.statusCode}</td>
                              <td>
                                <span
                                  className={`bf-badge ${
                                    l.cacheHit ? "bf-badge-lime" : ""
                                  }`}
                                >
                                  {l.cacheLayer}
                                </span>
                              </td>
                              <td className="mono" style={{ fontWeight: 700 }}>
                                {l.creditsCharged} cr ({l.pagesCount}p)
                              </td>
                              <td className="mono">{l.latencyMs}ms</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeView === "usage" && (
                <div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(240px, 1fr))",
                      gap: 16,
                      marginBottom: 20,
                    }}
                  >
                    <div className="tremor-card" style={{ padding: 20 }}>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          fontWeight: 600,
                        }}
                      >
                        MONTHLY CREDIT ALLOWANCE
                      </div>
                      <div
                        style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}
                      >
                        {(usageData.usage?.monthlyLimit ?? 1000).toLocaleString()}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          marginTop: 4,
                        }}
                      >
                        Free Developer Plan · Resets monthly
                      </div>
                    </div>
                    <div className="tremor-card" style={{ padding: 20 }}>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          fontWeight: 600,
                        }}
                      >
                        CREDITS USED THIS CYCLE
                      </div>
                      <div
                        style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}
                      >
                        {(usageData.usage?.creditsUsed ?? 0).toLocaleString()}
                      </div>
                      <div
                        className="credit-meter-track"
                        style={{ marginTop: 10 }}
                      >
                        <div
                          className="credit-meter-fill"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                ((usageData.usage?.creditsUsed ?? 0) /
                                  (usageData.usage?.monthlyLimit ?? 1000)) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div className="tremor-card" style={{ padding: 20 }}>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          fontWeight: 600,
                        }}
                      >
                        CREDITS REMAINING
                      </div>
                      <div
                        style={{
                          fontSize: 28,
                          fontWeight: 800,
                          marginTop: 6,
                          color: "var(--status-green)",
                        }}
                      >
                        {(
                          usageData.usage?.creditsRemaining ??
                          user?.creditsRemaining ??
                          1000
                        ).toLocaleString()}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          marginTop: 4,
                        }}
                      >
                        1 cr/page crawl · +2 cr structured schema
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeView === "keys" && (
                <div className="tremor-card" style={{ padding: 20 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 16,
                      flexWrap: "wrap",
                      gap: 12,
                    }}
                  >
                    <div>
                      <h3 style={{ fontSize: 15, fontWeight: 700 }}>
                        API Keys
                      </h3>
                      <p
                        style={{ fontSize: 12.5, color: "var(--text-secondary)" }}
                      >
                        Authenticate with{" "}
                        <code className="mono">
                          Authorization: Bearer wc_live_...
                        </code>{" "}
                        or <code className="mono">X-API-Key</code>.
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        className="bf-input"
                        style={{ width: 210 }}
                        placeholder="Key name (e.g. Production)"
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                      />
                      <button
                        className="bf-btn bf-btn-primary"
                        onClick={handleCreateApiKey}
                      >
                        + Create API Key
                      </button>
                    </div>
                  </div>

                  {newlyCreatedKeySecret && (
                    <div
                      style={{
                        marginBottom: 16,
                        padding: 14,
                        borderRadius: 10,
                        background: "rgba(139, 92, 246, 0.18)",
                        border: "1px solid #7c3aed",
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                        Save your new API key now — it will only be shown once:
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          marginTop: 6,
                        }}
                      >
                        <code
                          className="mono"
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            padding: "6px 10px",
                            background: "var(--bg-surface)",
                            borderRadius: 6,
                            border: "1px solid var(--border-default)",
                            flex: 1,
                          }}
                        >
                          {newlyCreatedKeySecret}
                        </code>
                      </div>
                    </div>
                  )}

                  <table className="bf-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Key Prefix</th>
                        <th>Created</th>
                        <th>Last Used</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {apiKeys.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            style={{
                              textAlign: "center",
                              color: "var(--text-muted)",
                              padding: 24,
                            }}
                          >
                            {user
                              ? "No API keys yet."
                              : "Sign in with Email OTP to manage API keys."}
                          </td>
                        </tr>
                      ) : (
                        apiKeys.map((k) => (
                          <tr key={k.id}>
                            <td style={{ fontWeight: 600 }}>{k.name}</td>
                            <td className="mono">{k.keyPrefix}</td>
                            <td style={{ fontSize: 12 }}>
                              {new Date(k.createdAt).toLocaleDateString()}
                            </td>
                            <td style={{ fontSize: 12 }}>
                              {k.lastUsedAt
                                ? new Date(k.lastUsedAt).toLocaleString()
                                : "Never"}
                            </td>
                            <td>
                              <span
                                className={`bf-badge ${
                                  k.revokedAt ? "" : "bf-badge-lime"
                                }`}
                              >
                                {k.revokedAt ? "Revoked" : "Active"}
                              </span>
                            </td>
                            <td>
                              {!k.revokedAt && (
                                <button
                                  className="bf-btn bf-btn-secondary"
                                  style={{ padding: "4px 10px", fontSize: 12 }}
                                  onClick={() => handleRevokeApiKey(k.id)}
                                >
                                  Revoke
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeView === "settings" && (
                <div
                  className="tremor-card"
                  style={{ padding: 24, maxWidth: 560 }}
                >
                  <h3
                    style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}
                  >
                    Account Settings
                  </h3>
                  <div className="form-row">
                    <label className="form-label">Email Address</label>
                    <input
                      className="bf-input"
                      disabled
                      value={user?.email || "Not signed in"}
                    />
                  </div>
                  <div className="form-row">
                    <label className="form-label">Display Name</label>
                    <input
                      className="bf-input"
                      value={settingsName}
                      onChange={(e) => setSettingsName(e.target.value)}
                      placeholder="Your name or team"
                    />
                  </div>
                  <div
                    style={{ display: "flex", gap: 10, alignItems: "center" }}
                  >
                    <button
                      className="bf-btn bf-btn-primary"
                      onClick={handleSaveSettings}
                    >
                      Save Changes
                    </button>
                    <span
                      style={{ fontSize: 12.5, color: "var(--status-green)" }}
                    >
                      {settingsStatus}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Email OTP Login Modal */}
      {authModalOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuthModalOpen(false);
          }}
        >
          <div className="tremor-card modal-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="brand-mark">W</span>
                <span style={{ fontWeight: 700, fontSize: 16 }}>
                  Sign in to WebCrawl
                </span>
              </div>
              <button
                className="bf-btn bf-btn-secondary"
                style={{ padding: "4px 9px" }}
                onClick={() => setAuthModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <p
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
                marginBottom: 16,
              }}
            >
              Passwordless 6-digit Email OTP login. Every new account receives{" "}
              <strong>1,000 free monthly credits</strong> and instant API keys.
            </p>

            {otpStep === 1 ? (
              <div>
                <div className="form-row">
                  <label className="form-label">Work or Personal Email</label>
                  <input
                    type="email"
                    className="bf-input"
                    placeholder="you@company.com"
                    value={otpEmail}
                    onChange={(e) => setOtpEmail(e.target.value)}
                  />
                </div>
                <div className="form-row">
                  <label className="form-label">Name (optional)</label>
                  <input
                    type="text"
                    className="bf-input"
                    placeholder="Jane Doe"
                    value={otpName}
                    onChange={(e) => setOtpName(e.target.value)}
                  />
                </div>
                <button
                  className="bf-btn bf-btn-primary"
                  style={{ width: "100%", marginTop: 6 }}
                  onClick={handleSendOtp}
                  disabled={otpLoading}
                >
                  {otpLoading ? "Sending..." : "Send 6-Digit OTP Code →"}
                </button>
              </div>
            ) : (
              <div>
                {otpPreviewBanner && (
                  <div
                    style={{
                      marginBottom: 12,
                      padding: 10,
                      borderRadius: 8,
                      background: "rgba(139, 92, 246, 0.2)",
                      border: "1px solid #7c3aed",
                      fontSize: 12.5,
                    }}
                  >
                    {otpPreviewBanner}
                  </div>
                )}
                <div className="form-row">
                  <label className="form-label">Enter 6-Digit OTP Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    className="bf-input mono"
                    style={{
                      fontSize: 20,
                      letterSpacing: "0.25em",
                      textAlign: "center",
                      fontWeight: 700,
                    }}
                    placeholder="000000"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                  />
                </div>
                <button
                  className="bf-btn bf-btn-lime"
                  style={{ width: "100%", marginTop: 6 }}
                  onClick={handleVerifyOtp}
                  disabled={otpLoading}
                >
                  {otpLoading
                    ? "Verifying..."
                    : "Verify & Claim 1,000 Credits"}
                </button>
                <button
                  className="bf-btn bf-btn-secondary"
                  style={{ width: "100%", marginTop: 8 }}
                  onClick={() => setOtpStep(1)}
                >
                  ← Change Email
                </button>
              </div>
            )}
            {otpError && (
              <div
                style={{
                  marginTop: 10,
                  fontSize: 12.5,
                  color: "var(--status-red)",
                }}
              >
                {otpError}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
