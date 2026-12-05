"use client";

import { CaretLeft, CaretRight, Key, Plus } from "@phosphor-icons/react/dist/ssr";
import posthog from "posthog-js";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppFigure } from "./AppFigures";
import { Coin } from "./Coin";
import { CopyButton } from "./ResultPanel";
import { api, endpointLabel, fmtNum, fmtWhen, type Json, type SsrUser, type ViewProps } from "./types";
import ViewHead from "./ViewHead";

function useLoad<T>(url: string, pick: (d: Json) => T) {
  const [value, setValue] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const { data } = await api(url);
      if (data.success === false) setError(data.error || "Couldn't load this.");
      else setValue(pick(data));
    } catch {
      setError("Couldn't reach Webcrawl. Check your connection and reload.");
    }
    // pick is a stable inline selector; url drives reloads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  useEffect(() => {
    void load();
  }, [load]);
  return { value, error, reload: load };
}

function EmptyCard({ fig, title, text }: { fig: "activity" | "keys"; title: string; text: string }) {
  return (
    <div className="empty">
      <div className="empty-art">
        <AppFigure name={fig} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function Loading() {
  return <div className="card-body help">Loading…</div>;
}

/* ---------- Activity ---------- */

const PAGE = 25;

export function ActivityView() {
  const [page, setPage] = useState(0);
  const { value, error } = useLoad<{ logs: Json[]; hasMore: boolean }>(`/v1/account/activity?limit=${PAGE}&offset=${page * PAGE}`, (d) => ({
    logs: d.logs ?? [],
    hasMore: Boolean(d.hasMore),
  }));
  const logs = value?.logs ?? null;
  const from = page * PAGE + 1;
  return (
    <>
      <ViewHead fig="activity" title="Activity" text="Every request from the app, your API keys and connected agents, newest first." />
      <section className="card">
        {error ? (
          <div className="card-body">
            <div className="alert alert-bad">{error}</div>
          </div>
        ) : logs === null ? (
          <Loading />
        ) : logs.length === 0 && page === 0 ? (
          <EmptyCard fig="activity" title="No requests yet" text="Run a search or scrape and it shows up here, with what it cost." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Tool</th>
                  <th>Query or page</th>
                  <th>Outcome</th>
                  <th className="num">Time</th>
                  <th className="num">Credits</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="muted nowrap" title={new Date(l.createdAt).toLocaleString()}>
                      {fmtWhen(l.createdAt)}
                    </td>
                    <td className="nowrap">{endpointLabel(l.endpoint)}</td>
                    <td className="clip" title={l.targetUrlOrQuery}>
                      {l.targetUrlOrQuery || "-"}
                    </td>
                    <td>
                      <span className="pills">
                        <span className={`pill ${l.statusCode < 400 ? "pill-ok" : "pill-bad"}`}>{l.statusCode < 400 ? "OK" : `Failed (${l.statusCode})`}</span>
                        {l.cacheHit && <span className="pill">Cached</span>}
                      </span>
                    </td>
                    <td className="num muted">{fmtNum(l.latencyMs)} ms</td>
                    <td className="num">
                      <span className="credit-cell">
                        <Coin size={13} />
                        {fmtNum(l.creditsCharged)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {logs && (page > 0 || value?.hasMore) && (
          <nav className="pager" aria-label="Activity pages">
            <span aria-live="polite">
              {logs.length ? `Showing ${fmtNum(from)}–${fmtNum(from + logs.length - 1)}` : "No more requests"}
            </span>
            <div className="pager-btns">
              <button type="button" className="btn btn-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                <CaretLeft size={14} aria-hidden="true" />
                Newer
              </button>
              <button type="button" className="btn btn-sm" disabled={!value?.hasMore} onClick={() => setPage((p) => p + 1)}>
                Older
                <CaretRight size={14} aria-hidden="true" />
              </button>
            </div>
          </nav>
        )}
      </section>
    </>
  );
}

/* ---------- Usage ---------- */

const PRICES: Array<[string, string]> = [
  ["Search", "1 credit"],
  ["Search with structured fields (shopping, travel, property)", "+2 credits"],
  ["Scrape or crawl, per page", "1 credit"],
  ["Extract fields with a schema", "+2 credits"],
  ["Interact with a page", "3 credits, +2 per extra minute"],
  ["Parse a file", "1 per 10 pages, 1 per scanned page"],
  ["Transcribe audio or video", "1 credit per minute"],
  ["Describe a video", "+2 credits per minute"],
  ["Watch check", "1 credit"],
];

export function UsageView() {
  const { value: u, error } = useLoad<Json>("/v1/account/usage", (d) => d);
  const isEnterprise = u?.plan === "enterprise" || u?.unlimited === true;
  const limit = u?.creditsLimit ?? 0;
  const used = u?.creditsUsed ?? 0;
  const pct = !isEnterprise && limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const rows = Object.entries((u?.byEndpoint ?? {}) as Record<string, { requests: number; credits: number }>).sort((a, b) => b[1].credits - a[1].credits);

  return (
    <>
      <ViewHead
        fig="usage"
        title="Usage"
        text={
          isEnterprise
            ? "Unlimited credits on Enterprise. Here's how many you've used and where they went."
            : u?.plan === "pro"
              ? `${fmtNum(limit)} credits each billing period on Pro. Here's how many you've used and where they went.`
              : "1,000 free credits every month. Here's how many you've used and where they went."
        }
      />
      {error && <div className="alert alert-bad">{error}</div>}
      <div className="stack">
        <section className="card">
          <div className="stats">
            <div className="stat">
              <span>Remaining</span>
              <b>{!u ? "-" : isEnterprise ? "Unlimited" : fmtNum(u.creditsRemaining)}</b>
            </div>
            <div className="stat">
              <span>Used this month</span>
              <b>{u ? fmtNum(used) : "-"}</b>
            </div>
            {(u?.bonusCredits ?? 0) > 0 && (
              <div className="stat">
                <span>Bonus credits</span>
                <b>{fmtNum(u?.bonusCredits)}</b>
              </div>
            )}
            <div className="stat">
              <span>Resets</span>
              <b style={{ fontSize: 18, marginTop: 10 }}>{u?.nextResetAt ? new Date(u.nextResetAt).toLocaleDateString("en", { day: "numeric", month: "short" }) : "-"}</b>
            </div>
          </div>
          <div className="card-foot" style={{ display: "grid", gap: 8 }}>
            {isEnterprise ? (
              <span className="note">{fmtNum(used)} credits used this period (no limit on Enterprise)</span>
            ) : (
              <>
                <div className={`bar lg${pct >= 85 ? " low" : ""}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Credits used">
                  <i style={{ width: `${pct}%` }} />
                </div>
                <span className="note">
                  {fmtNum(used)} of {fmtNum(limit)} credits used ({pct}%)
                </span>
              </>
            )}
          </div>
        </section>
        <div className="split">
          <section className="card">
            <div className="card-head">
              <h2>By tool</h2>
            </div>
            {!u ? (
              <Loading />
            ) : rows.length === 0 ? (
              <div className="card-body help">Nothing used yet this month.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Tool</th>
                    <th className="num">Requests</th>
                    <th className="num">Credits</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([e, r]) => (
                    <tr key={e}>
                      <td>{endpointLabel(e)}</td>
                      <td className="num">{fmtNum(r.requests)}</td>
                      <td className="num">{fmtNum(r.credits)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="card">
            <div className="card-head">
              <h2>What things cost</h2>
            </div>
            <ul className="price-list">
              {PRICES.map(([k, v]) => (
                <li key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}

/* ---------- API keys ---------- */

export function KeysView() {
  const { value: keys, error, reload } = useLoad<Json[]>("/v1/account/keys", (d) => d.keys ?? []);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await api("/v1/account/keys", { method: "POST", body: { name: name.trim() || "My key" } });
      if (data.success && data.apiKey) {
        setSecret(typeof data.apiKey === "string" ? data.apiKey : data.apiKey.secret);
        setName("");
        // api_key_created is captured server-side in createApiKeyForUser.
        await reload();
      } else setMsg(data.error || "Couldn't create the key.");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string, label: string) => {
    if (!window.confirm(`Revoke "${label}"? Apps using it will stop working straight away.`)) return;
    const { data } = await api(`/v1/account/keys/${id}`, { method: "DELETE" });
    if (data.success) posthog.capture("api_key_revoked");
    await reload();
  };

  const active = (keys ?? []).filter((k) => !k.revokedAt);

  return (
    <>
      <ViewHead fig="keys" title="API keys" text="Use a key to call Webcrawl from your own code. Keep it secret: it spends your credits." />
      <div className="stack">
        <form className="card" onSubmit={create}>
          <div className="card-head">
            <h2>New key</h2>
          </div>
          <div className="card-body stack">
            <div className="inline-form">
              <label htmlFor="kname" className="sr-only">
                Key name
              </label>
              <input id="kname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name it after where it's used, e.g. Production" />
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <span className="spin" aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                Create key
              </button>
            </div>
            {msg && <div className="alert alert-bad">{msg}</div>}
            {secret && (
              <div className="alert alert-ok" style={{ display: "grid" }} role="status">
                <span>
                  <strong>Key created.</strong> Copy it now. You won&apos;t see it again.
                </span>
                <div className="secret">
                  <code>{secret}</code>
                  <CopyButton text={secret} />
                </div>
              </div>
            )}
          </div>
        </form>

        <section className="card">
          <div className="card-head">
            <h2>Your keys</h2>
            {keys && <span className="hint">{active.length} active</span>}
          </div>
          {error ? (
            <div className="card-body">
              <div className="alert alert-bad">{error}</div>
            </div>
          ) : keys === null ? (
            <Loading />
          ) : keys.length === 0 ? (
            <EmptyCard fig="keys" title="No keys yet" text="Create one above to call the API from your code or an agent." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Key</th>
                    <th>Created</th>
                    <th>Last used</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {keys.map((k) => (
                    <tr key={k.id}>
                      <td>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <Key size={14} aria-hidden="true" />
                          {k.name}
                        </span>
                      </td>
                      <td className="mono muted">{k.keyPrefix}…</td>
                      <td className="muted">{fmtWhen(k.createdAt)}</td>
                      <td className="muted">{fmtWhen(k.lastUsedAt)}</td>
                      <td className="num">
                        {k.revokedAt ? (
                          <span className="pill">Revoked</span>
                        ) : (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => revoke(k.id, k.name)}>
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/* ---------- Settings ---------- */

export function SettingsView({ user, refreshUser }: ViewProps & { user: SsrUser }) {
  const [name, setName] = useState(user.name ?? "");
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setState("busy");
    const { data } = await api("/v1/account/settings", { method: "PATCH", body: { name: name.trim() } });
    if (data.success) {
      setState("saved");
      posthog.capture("account_settings_saved");
      await refreshUser();
      setTimeout(() => setState("idle"), 2000);
    } else setState("error");
  };

  return (
    <>
      <ViewHead fig="settings" title="Settings" text="Your name and the email you sign in with." />
      <form className="card" onSubmit={save} style={{ maxWidth: 560 }}>
        <div className="card-head">
          <h2>Profile</h2>
        </div>
        <div className="card-body stack">
          <div className="field">
            <label htmlFor="sname">Name</label>
            <input id="sname" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="semail">Email</label>
            <input id="semail" className="input" value={user.email} readOnly aria-describedby="semail-help" />
            <span id="semail-help" className="help">
              We send a sign-in code here. It can&apos;t be changed yet.
            </span>
          </div>
        </div>
        <div className="card-foot">
          <span className="note" role="status">
            {state === "saved" ? "Saved." : state === "error" ? "Couldn't save. Try again." : ""}
          </span>
          <button type="submit" className="btn btn-primary" style={{ marginLeft: "auto" }} disabled={state === "busy" || name.trim() === (user.name ?? "")}>
            {state === "busy" && <span className="spin" aria-hidden="true" />}
            Save changes
          </button>
        </div>
      </form>
    </>
  );
}
