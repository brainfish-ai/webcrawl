"use client";

import { Play } from "@phosphor-icons/react/dist/ssr";
import posthog from "posthog-js";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CategoryIcon, Favicon } from "../_landing/Icons";
import MarkdownView from "../_landing/Markdown";
import { kindOfUrl, ParseLoader, type ParseKind } from "./ParseLoader";
import ResultPanel from "./ResultPanel";
import { RunTrace } from "./RunTrace";
import { useTraceRun } from "./useTraceRun";
import { api, fmtNum, fmtWhen, hostOf, type Json, type ViewProps } from "./types";
import { useRun, type RunState } from "./useRun";
import ViewHead from "./ViewHead";

/* ---------- shared bits ---------- */

function RunForm({
  title,
  header,
  cost,
  busy,
  disabled,
  submitLabel,
  onRun,
  children,
}: {
  title: string;
  header?: ReactNode;
  cost: string;
  busy: boolean;
  disabled?: boolean;
  submitLabel?: string;
  onRun: () => void;
  children: ReactNode;
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && !disabled) onRun();
  };
  return (
    <form className="card" onSubmit={submit}>
      {header ? (
        <div className="card-head-tabs">{header}</div>
      ) : (
        <div className="card-head">
          <h2>{title}</h2>
        </div>
      )}
      <div className="card-body stack">{children}</div>
      <div className="card-foot">
        <span className="note">{cost}</span>
        <button type="submit" className="btn btn-primary" style={{ marginLeft: "auto" }} disabled={busy || disabled}>
          {busy ? <span className="spin" aria-hidden="true" /> : <Play size={14} weight="fill" aria-hidden="true" />}
          {busy ? "Running" : submitLabel || "Run"}
        </button>
      </div>
    </form>
  );
}

function Field({ id, label, help, error, children }: { id: string; label: string; help?: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <span className="help" style={{ color: "var(--bad)" }} role="alert">
          {error}
        </span>
      ) : (
        help && <span className="help">{help}</span>
      )}
    </div>
  );
}

const isUrl = (s: string) => /^https?:\/\/\S+\.\S+/.test(s.trim());

/** Parse optional JSON input. Returns [value, error]. */
function parseJson(text: string, required: boolean): [unknown, string | undefined] {
  if (!text.trim()) return [undefined, required ? "Add at least one step." : undefined];
  try {
    return [JSON.parse(text), undefined];
  } catch {
    return [undefined, "This isn't valid JSON yet."];
  }
}

function Work({ form, result }: { form: ReactNode; result: ReactNode }) {
  return (
    <div className="work">
      {form}
      {result}
    </div>
  );
}

function Facts({ children }: { children: ReactNode }) {
  return <div className="facts">{children}</div>;
}

/* ---------- Shared Task History & Workspace Tabs ---------- */

const TASK_PAGE_SIZE = 8;
type TaskStatusFilter = "all" | "ok" | "cached" | "failed";

interface SavedTaskSnapshot {
  endpoint: string;
  target: string;
  body: Json;
  state: RunState;
  createdAt: string;
}

const SESSION_TASK_SNAPSHOTS = new Map<string, SavedTaskSnapshot>();

function snapshotKey(endpoint: string, target: string): string {
  return `${endpoint}::${target.trim().toLowerCase()}`;
}

function saveTaskSnapshot(endpoint: string, target: string, body: Json, state: RunState) {
  if (!target.trim()) return;
  const entry: SavedTaskSnapshot = {
    endpoint,
    target: target.trim(),
    body,
    state,
    createdAt: new Date().toISOString(),
  };
  SESSION_TASK_SNAPSHOTS.set(snapshotKey(endpoint, target), entry);
}

function getTaskSnapshot(endpoint: string, target: string): SavedTaskSnapshot | undefined {
  if (!target) return undefined;
  return SESSION_TASK_SNAPSHOTS.get(snapshotKey(endpoint, target));
}

interface ToolTaskItem {
  id: string;
  endpoint: string;
  target: string;
  statusCode: number;
  cacheHit: boolean;
  latencyMs: number;
  creditsCharged: number;
  createdAt: string;
  snapshot?: SavedTaskSnapshot;
}

function useToolTaskHistory(
  endpoint: string,
  liveState: RunState,
  currentTarget: string,
  currentBody: Json,
) {
  const [tab, setTab] = useState<"new" | "tasks">("new");
  const [logs, setLogs] = useState<Json[] | null>(null);
  const [inspected, setInspected] = useState<{ state: RunState; body: Json; target: string; id: string } | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      const { data } = await api("/v1/account/activity?limit=100&offset=0");
      if (data.success !== false && Array.isArray(data.logs)) {
        setLogs(data.logs.filter((l: Json) => l.endpoint === endpoint));
      } else {
        setLogs([]);
      }
    } catch {
      setLogs([]);
    }
  }, [endpoint]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (liveState.status === "done" || liveState.status === "error") {
      saveTaskSnapshot(endpoint, currentTarget, currentBody, liveState);
      setInspected(null);
      void loadTasks();
    } else if (liveState.status === "busy") {
      setInspected(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveState.status]);

  const items: ToolTaskItem[] | null =
    logs === null
      ? null
      : logs.map((l) => {
          const target = String(l.targetUrlOrQuery || "");
          return {
            id: String(l.id),
            endpoint: String(l.endpoint || endpoint),
            target,
            statusCode: Number(l.statusCode ?? 200),
            cacheHit: Boolean(l.cacheHit),
            latencyMs: Number(l.latencyMs ?? 0),
            creditsCharged: Number(l.creditsCharged ?? 0),
            createdAt: String(l.createdAt || new Date().toISOString()),
            snapshot: getTaskSnapshot(endpoint, target),
          };
        });

  const effectiveState = inspected && liveState.status !== "busy" ? inspected.state : liveState;
  const effectiveBody = inspected && liveState.status !== "busy" ? inspected.body : currentBody;

  return {
    tab,
    setTab,
    items,
    reloadTasks: loadTasks,
    inspectedId: inspected?.id,
    inspectTask: (item: ToolTaskItem) => {
      if (item.snapshot) {
        setInspected({
          id: item.id,
          target: item.target,
          body: item.snapshot.body,
          state: item.snapshot.state,
        });
      }
    },
    clearInspected: () => setInspected(null),
    effectiveState,
    effectiveBody,
  };
}

function WorkspaceTabs({
  active,
  newLabel,
  tasksLabel,
  count,
  onSelect,
}: {
  active: "new" | "tasks";
  newLabel: string;
  tasksLabel: string;
  count?: number | null;
  onSelect: (tab: "new" | "tasks") => void;
}) {
  return (
    <div className="tabs" role="tablist" aria-label="Workspace mode">
      <button
        type="button"
        role="tab"
        aria-selected={active === "new"}
        onClick={() => onSelect("new")}
      >
        {newLabel}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "tasks"}
        onClick={() => onSelect("tasks")}
      >
        <span>{tasksLabel}</span>
        {typeof count === "number" && <span className="tab-count">{count}</span>}
      </button>
    </div>
  );
}

function TaskHistoryList({
  title,
  header,
  emptyTitle,
  emptyText,
  newLabel,
  items,
  selectedId,
  busy,
  onNew,
  onInspect,
  onLoadTarget,
  onRerunTarget,
}: {
  title: string;
  header?: ReactNode;
  emptyTitle: string;
  emptyText: string;
  newLabel: string;
  items: ToolTaskItem[] | null;
  selectedId?: string;
  busy?: boolean;
  onNew: () => void;
  onInspect: (item: ToolTaskItem) => void;
  onLoadTarget: (target: string, snapshotBody?: Json) => void;
  onRerunTarget?: (target: string, snapshotBody?: Json) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TaskStatusFilter>("all");
  const [page, setPage] = useState(0);

  const all = items ?? [];
  const counts = {
    all: all.length,
    ok: all.filter((i) => i.statusCode < 400).length,
    cached: all.filter((i) => i.cacheHit).length,
    failed: all.filter((i) => i.statusCode >= 400).length,
  };

  const q = query.trim().toLowerCase();
  const filtered = all.filter((i) => {
    if (filter === "ok" && i.statusCode >= 400) return false;
    if (filter === "cached" && !i.cacheHit) return false;
    if (filter === "failed" && i.statusCode < 400) return false;
    if (!q) return true;
    return i.target.toLowerCase().includes(q);
  });

  const pages = Math.max(1, Math.ceil(filtered.length / TASK_PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const rows = filtered.slice(safePage * TASK_PAGE_SIZE, (safePage + 1) * TASK_PAGE_SIZE);

  const filters: [TaskStatusFilter, string][] = [
    ["all", "All"],
    ["ok", "OK"],
    ["cached", "Cached"],
    ["failed", "Failed"],
  ];

  return (
    <section className="card" aria-label={title}>
      {header ? (
        <div className="card-head-tabs">{header}</div>
      ) : (
        <div className="card-head">
          <h2>{title}</h2>
          <button type="button" className="btn" style={{ height: 28, fontSize: 12, marginLeft: "auto" }} onClick={onNew}>
            + {newLabel}
          </button>
        </div>
      )}

      {items === null ? (
        <div className="card-body help">Loading tasks…</div>
      ) : all.length === 0 ? (
        <div className="card-body" style={{ textAlign: "center", padding: "28px 16px" }}>
          <p style={{ margin: "0 0 4px", fontWeight: 600 }}>{emptyTitle}</p>
          <p style={{ margin: "0 0 12px", color: "var(--ink-3)", fontSize: 13 }}>{emptyText}</p>
          <button type="button" className="btn btn-primary" onClick={onNew}>
            {newLabel}
          </button>
        </div>
      ) : (
        <>
          <div className="task-toolbar">
            <input
              className="input"
              type="search"
              aria-label="Filter tasks"
              placeholder="Filter by URL or query…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
            <div className="task-filters" role="group" aria-label="Filter by outcome">
              {filters.map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className="task-filter-chip"
                  aria-selected={filter === val}
                  onClick={() => {
                    setFilter(val);
                    setPage(0);
                  }}
                >
                  {label} <span>{counts[val]}</span>
                </button>
              ))}
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="card-body" style={{ color: "var(--ink-3)", fontSize: 13 }}>
              No tasks match your filter.{" "}
              <button
                type="button"
                className="btn"
                style={{ height: 26, fontSize: 12 }}
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="hits">
              {rows.map((item) => {
                const ok = item.statusCode < 400;
                const isUrlTarget = /^https?:\/\//i.test(item.target);
                const isSelected = selectedId === item.id;
                const displayTarget = isUrlTarget ? fullUrlLabel(item.target) : item.target || "(untitled task)";
                return (
                  <li
                    key={item.id}
                    className={`hit task-row${isSelected ? " is-selected" : ""}`}
                  >
                    <div className="task-row-main">
                      <span className="task-row-icon">
                        {isUrlTarget ? <Favicon src={item.target} /> : <CategoryIcon id="general" size={16} />}
                      </span>
                      <button
                        type="button"
                        className="task-row-btn"
                        onClick={() => {
                          if (item.snapshot) {
                            onInspect(item);
                          } else {
                            onLoadTarget(item.target, undefined);
                          }
                        }}
                      >
                        <div className="task-row-target" title={item.target}>
                          {displayTarget}
                        </div>
                        <div className="task-row-meta">
                          {fmtWhen(item.createdAt)} · {fmtNum(item.latencyMs)} ms · {fmtNum(item.creditsCharged)} cr
                          {item.snapshot ? " · Ready" : ""}
                        </div>
                      </button>
                      <span className="pills" style={{ flex: "none" }}>
                        {item.cacheHit && <span className="pill">Cached</span>}
                        <span className={`pill ${ok ? "pill-ok" : "pill-bad"}`}>
                          {ok ? "OK" : `${item.statusCode}`}
                        </span>
                      </span>
                    </div>

                    <div className="task-row-foot">
                      <div className="task-row-actions">
                        {item.snapshot && (
                          <button
                            type="button"
                            className="task-action-btn"
                            onClick={() => onInspect(item)}
                          >
                            Inspect
                          </button>
                        )}
                        <button
                          type="button"
                          className="task-action-btn"
                          onClick={() => onLoadTarget(item.target, item.snapshot?.body)}
                        >
                          Edit
                        </button>
                        {onRerunTarget && item.target && (
                          <button
                            type="button"
                            className="task-action-btn"
                            disabled={busy}
                            onClick={() => onRerunTarget(item.target, item.snapshot?.body)}
                          >
                            Run again
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {pages > 1 && (
            <div className="task-pager">
              <span>
                {safePage * TASK_PAGE_SIZE + 1}–
                {Math.min((safePage + 1) * TASK_PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <span style={{ display: "inline-flex", gap: 5 }}>
                <button
                  type="button"
                  className="task-action-btn"
                  disabled={safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="task-action-btn"
                  disabled={safePage >= pages - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  Next
                </button>
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ---------- Search ---------- */

/** [id, label, example query shown when the kind is picked] */
const CATEGORIES: Array<[string, string, string]> = [
  ["general", "Web", "how do heat pumps work"],
  ["news", "News", "latest AI regulation news"],
  ["shopping", "Shopping", "best noise cancelling headphones"],
  ["real-estate", "Real estate", "2 bedroom apartments for rent"],
  ["flights", "Flights", "flights to Tokyo in March"],
  ["hotels", "Hotels", "boutique hotels near the harbour"],
  ["business", "Local business", "best pizza near me"],
  ["academic", "Research", "transformer models for time series forecasting"],
  ["tech", "Developer", "how to stream responses in Next.js"],
];

export function SearchView({ refreshUser }: ViewProps) {
  const [query, setQuery] = useState("best noise cancelling headphones");
  const [category, setCategory] = useState("shopping");
  const pickCategory = (id: string, example: string) => {
    setCategory(id);
    setQuery(example);
  };
  const [location, setLocation] = useState("Sydney, Australia");
  const [limit, setLimit] = useState(8);
  const { state, run } = useRun(refreshUser);

  const body = { query: query.trim(), category, location: location.trim() || undefined, limit: limit || 8 };
  const history = useToolTaskHistory("/v1/search", state, query.trim(), body);

  return (
    <>
      <ViewHead
        fig="search"
        title="Search the web"
        text="Ask a question and get ranked results with prices, places and dates already pulled out."
      />
      <Work
        form={
          history.tab === "new" ? (
            <RunForm
              title="Query"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New search"
                  tasksLabel="Recent searches"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              cost="1 credit per search. Shopping, travel and property add 2 for structured fields."
              busy={state.status === "busy"}
              disabled={!query.trim()}
              onRun={() => {
                history.clearInspected();
                void run("/v1/search", body);
              }}
            >
              <Field id="q" label="What are you looking for?">
                <input id="q" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="cheap flights to Tokyo in March" />
              </Field>
              <div className="field">
                <span className="field-label" id="cat-label">
                  Kind of result
                </span>
                <div className="choices" role="group" aria-labelledby="cat-label">
                  {CATEGORIES.map(([id, label, example]) => (
                    <button key={id} type="button" className="choice" aria-pressed={category === id} onClick={() => pickCategory(id, example)}>
                      <CategoryIcon id={id} size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row2">
                <Field id="loc" label="Near" help="Boosts results close to this place.">
                  <input id="loc" className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, country" />
                </Field>
                <Field id="lim" label="Results">
                  <input id="lim" type="number" className="input" min={1} max={25} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
                </Field>
              </div>
            </RunForm>
          ) : (
            <TaskHistoryList
              title="Recent searches"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New search"
                  tasksLabel="Recent searches"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              emptyTitle="No searches yet"
              emptyText="Run a web search to see your query history and re-run or inspect past results."
              newLabel="New search"
              items={history.items}
              selectedId={history.inspectedId}
              busy={state.status === "busy"}
              onNew={() => history.setTab("new")}
              onInspect={history.inspectTask}
              onLoadTarget={(target, snapBody) => {
                setQuery(target);
                if (snapBody?.category) setCategory(String(snapBody.category));
                if (snapBody?.location !== undefined) setLocation(String(snapBody.location || ""));
                if (typeof snapBody?.limit === "number") setLimit(snapBody.limit);
                history.setTab("new");
              }}
              onRerunTarget={(target, snapBody) => {
                setQuery(target);
                history.clearInspected();
                void run("/v1/search", snapBody ?? { ...body, query: target });
              }}
            />
          )
        }
        result={
          <ResultPanel
            state={history.effectiveState}
            endpoint="/v1/search"
            body={history.effectiveBody}
            busy={<ParseLoader kind="search" />}
            idle={{ title: "Results land here", text: "Run a search or select a recent search task to inspect its results." }}
          >
            {(data) => <SearchHits data={data} />}
          </ResultPanel>
        }
      />
    </>
  );
}

function SearchHits({ data }: { data: Json }) {
  const rows: Json[] = Array.isArray(data.data) ? data.data : [];
  if (!rows.length) return <NoRows text="No results for that query. Try fewer words or a different kind of result." />;
  return (
    <ul className="hits">
      {rows.map((r, k) => (
        <li key={r.url ?? k} className="hit">
          <div className="hit-top">
            <Favicon src={r.url ?? ""} />
            <a href={r.url} target="_blank" rel="noreferrer nofollow">
              {r.title || hostOf(r.url ?? "")}
            </a>
            {typeof r.offer?.price === "number" && (
              <span className="pill pill-violet">
                {new Intl.NumberFormat("en", { style: "currency", currency: r.offer.currency || "USD", maximumFractionDigits: 2 }).format(r.offer.price)}
              </span>
            )}
          </div>
          <span className="hit-url">{r.url}</span>
          {r.description && <p>{r.description}</p>}
        </li>
      ))}
    </ul>
  );
}

function NoRows({ text }: { text: string }) {
  return (
    <div className="empty">
      <p>{text}</p>
    </div>
  );
}

/* ---------- Scrape ---------- */

export function ScrapeView({ refreshUser }: ViewProps) {
  const [url, setUrl] = useState("https://example.com");
  const [fresh, setFresh] = useState(false);
  const [schema, setSchema] = useState("");
  const { state, run } = useRun(refreshUser);
  const [schemaValue, schemaError] = parseJson(schema, false);
  const body = { url: url.trim(), bypassCache: fresh, ...(schemaValue ? { extract: { schema: schemaValue } } : {}) };
  const history = useToolTaskHistory("/v1/scrape", state, url.trim(), body);

  return (
    <>
      <ViewHead fig="scrape" title="Scrape a page" text="Turn any page into clean Markdown, even on sites that block bots. Add a schema to get JSON fields back." />
      <Work
        form={
          history.tab === "new" ? (
            <RunForm
              title="Page"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New page"
                  tasksLabel="Recent scrapes"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              cost="1 credit per page. A schema adds 2."
              busy={state.status === "busy"}
              disabled={!isUrl(url) || Boolean(schemaError)}
              onRun={() => {
                history.clearInspected();
                void run("/v1/scrape", body);
              }}
            >
              <Field id="url" label="Page address" error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
                <input id="url" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
              </Field>
              <Field id="schema" label="Fields to extract (optional)" help='JSON Schema, e.g. { "type": "object", "properties": { "price": { "type": "string" } } }' error={schemaError}>
                <textarea id="schema" className="textarea" value={schema} onChange={(e) => setSchema(e.target.value)} spellCheck={false} />
              </Field>
              <label className="check">
                <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} />
                Always fetch a fresh copy
              </label>
            </RunForm>
          ) : (
            <TaskHistoryList
              title="Recent scrapes"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New page"
                  tasksLabel="Recent scrapes"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              emptyTitle="No scraped pages yet"
              emptyText="Scrape a page to see your recent tasks here."
              newLabel="New page"
              items={history.items}
              selectedId={history.inspectedId}
              busy={state.status === "busy"}
              onNew={() => history.setTab("new")}
              onInspect={history.inspectTask}
              onLoadTarget={(target) => {
                setUrl(target);
                history.setTab("new");
              }}
              onRerunTarget={(target, snapBody) => {
                setUrl(target);
                history.clearInspected();
                void run("/v1/scrape", snapBody ?? { ...body, url: target });
              }}
            />
          )
        }
        result={
          <ResultPanel state={history.effectiveState} endpoint="/v1/scrape" body={history.effectiveBody} busy={<ParseLoader kind="scrape" />} idle={{ title: "The page lands here", text: "Run to see the page as readable Markdown, or inspect a recent scrape." }}>
            {(data) => <PageResult page={data.data ?? {}} />}
          </ResultPanel>
        }
      />
    </>
  );
}

function PageResult({ page, extra }: { page: Json; extra?: ReactNode }) {
  return (
    <>
      <Facts>
        {page.title && <span className="pill">{page.title}</span>}
        {typeof page.markdown === "string" && <span className="pill">{fmtNum(page.markdown.split(/\s+/).filter(Boolean).length)} words</span>}
        {extra}
      </Facts>
      {page.structuredData && !extra ? <pre className="code">{JSON.stringify(page.structuredData, null, 2)}</pre> : null}
      {page.markdown ? <MarkdownView markdown={page.markdown} /> : <NoRows text="The page had no readable text." />}
    </>
  );
}

/* ---------- Interact ---------- */

const DEFAULT_STEPS = '[\n  { "type": "wait", "ms": 300 },\n  { "type": "click", "selector": "a" }\n]';

export function InteractView({ refreshUser }: ViewProps) {
  const [url, setUrl] = useState("https://example.com");
  const [steps, setSteps] = useState(DEFAULT_STEPS);
  const { state, trace, run } = useTraceRun(refreshUser);
  const [actions, stepsError] = parseJson(steps, true);
  const body = { url: url.trim(), actions: Array.isArray(actions) ? actions : [] };
  const history = useToolTaskHistory("/v1/interact", state, url.trim(), body);

  return (
    <>
      <ViewHead fig="interact" title="Interact with a page" text="Click, type, scroll and wait in a real browser, then read the page as it looks afterwards." />
      <Work
        form={
          history.tab === "new" ? (
            <RunForm
              title="Steps"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New run"
                  tasksLabel="Recent runs"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              cost="3 credits per run."
              busy={state.status === "busy"}
              disabled={!isUrl(url) || Boolean(stepsError) || !Array.isArray(actions)}
              onRun={() => {
                history.clearInspected();
                void run("/v1/interact", body);
              }}
            >
              <Field id="iurl" label="Start at" error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
                <input id="iurl" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
              </Field>
              <Field
                id="steps"
                label="Steps, in order"
                help="Each step is click, fill, wait, scroll or evaluate, with a CSS selector where needed."
                error={stepsError ?? (actions !== undefined && !Array.isArray(actions) ? "Steps must be a JSON list: [ … ]" : undefined)}
              >
                <textarea id="steps" className="textarea" rows={8} value={steps} onChange={(e) => setSteps(e.target.value)} spellCheck={false} />
              </Field>
            </RunForm>
          ) : (
            <TaskHistoryList
              title="Recent browser runs"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New run"
                  tasksLabel="Recent runs"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              emptyTitle="No interaction runs yet"
              emptyText="Run a browser step sequence to see your recent tasks here."
              newLabel="New run"
              items={history.items}
              selectedId={history.inspectedId}
              busy={state.status === "busy"}
              onNew={() => history.setTab("new")}
              onInspect={history.inspectTask}
              onLoadTarget={(target, snapBody) => {
                if (/^https?:\/\//i.test(target)) setUrl(target);
                if (Array.isArray(snapBody?.actions)) setSteps(JSON.stringify(snapBody.actions, null, 2));
                history.setTab("new");
              }}
              onRerunTarget={(target, snapBody) => {
                if (/^https?:\/\//i.test(target)) setUrl(target);
                history.clearInspected();
                void run("/v1/interact", snapBody ?? { ...body, url: /^https?:\/\//i.test(target) ? target : url.trim() });
              }}
            />
          )
        }
        result={
          <ResultPanel
            state={history.effectiveState}
            endpoint="/v1/interact"
            body={history.effectiveBody}
            idle={{ title: "The final page lands here", text: "Run to see each step and the page after the last one." }}
            trace={<RunTrace trace={trace} unit={{ kind: "action", one: "Step", many: "Steps" }} />}
          >
            {(data) => {
              const d: Json = data.result ?? data;
              return d.markdown ? (
                <div className="trace-page">
                  {d.title && <h3 className="trace-page-title">{d.title}</h3>}
                  <MarkdownView markdown={d.markdown} />
                </div>
              ) : null;
            }}
          </ResultPanel>
        }
      />
    </>
  );
}

/* ---------- Parse ---------- */

const PARSE_SAMPLES: ReadonlyArray<{ label: string; url: string; group: "Documents" | "Data" | "Media" }> = [
  { label: "Web page", url: "https://example.com", group: "Documents" },
  { label: "PDF", url: "https://arxiv.org/pdf/1706.03762", group: "Documents" },
  { label: "Plain text", url: "https://www.rfc-editor.org/rfc/rfc2616.txt", group: "Documents" },
  { label: "JSON", url: "https://jsonplaceholder.typicode.com/posts", group: "Data" },
  { label: "XML", url: "https://www.w3schools.com/xml/note.xml", group: "Data" },
  { label: "CSV", url: "https://people.sc.fsu.edu/~jburkardt/data/csv/airtravel.csv", group: "Data" },
  { label: "Moon landing audio", url: "https://www.nasa.gov/wp-content/uploads/2015/01/590331main_ringtone_smallStep.mp3", group: "Media" },
  { label: "Speech recording", url: "https://upload.wikimedia.org/wikipedia/commons/c/c5/JFK_Establishment_of_the_Peace_Corps.ogg", group: "Media" },
  { label: "Video walkthrough", url: "https://upload.wikimedia.org/wikipedia/commons/0/03/Incubator_app_walkthrough_%28English%29.webm", group: "Media" },
  { label: "YouTube", url: "https://www.youtube.com/watch?v=jNQXAC9IVRw", group: "Media" },
];

const PARSE_COST: Record<ParseKind, string> = {
  doc: "3 credits per file. Scanned pages are 1 credit each.",
  data: "3 credits per file.",
  audio: "2 credits per minute of audio.",
  video: "2 credits per minute. YouTube captions cost 1 credit.",
};

function youtubeId(url: string): string | undefined {
  const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  return m?.[1];
}

function fmtDuration(seconds: number): string {
  const s = Math.round(seconds);
  return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`;
}

const PROVIDER_LABEL: Record<string, string> = {
  captions: "From captions",
  "youtube-captions": "From YouTube captions",
  "gateway-stt": "Speech to text",
  "groq-whisper-turbo": "Speech to text",
};

/** Plays back the file that was parsed, so the transcript can be checked against it. */
function MediaPreview({ url, kind }: { url: string; kind: ParseKind }) {
  const yt = youtubeId(url);
  if (yt)
    return (
      <div className="media-preview media-yt">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${yt}`}
          title="YouTube video that was parsed"
          allow="encrypted-media; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  if (kind === "audio")
    return (
      <div className="media-preview">
        <audio controls preload="none" src={url} aria-label="Audio that was parsed" />
      </div>
    );
  if (kind === "video")
    return (
      <div className="media-preview">
        <video controls preload="metadata" src={url} aria-label="Video that was parsed" />
      </div>
    );
  return null;
}

/** Vercel caps request bodies at 4.5 MB; base64 adds a third, so files stay under 3 MB here. */
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

type PickedFile = { name: string; type: string; size: number; data: string; previewUrl: string };

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error ?? new Error("Could not read the file"));
    r.readAsDataURL(file);
  });
}

function fmtBytes(n: number): string {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function ParseView({ refreshUser }: ViewProps) {
  const [source, setSource] = useState<"url" | "file">("url");
  const [url, setUrl] = useState("https://example.com");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [describe, setDescribe] = useState(false);
  const [ran, setRan] = useState<{ url: string; kind: ParseKind } | null>(null);
  const { state, run } = useRun(refreshUser);
  const usingFile = source === "file";
  const kind = usingFile ? (file ? kindOfUrl(file.name) : "doc") : kindOfUrl(url);
  const canDescribe = kind === "video" && (usingFile || !youtubeId(url));
  const extra = canDescribe && describe ? { describeVideo: true } : {};
  // The Code tab shows this body, so the file data is a placeholder there.
  const body: Json = usingFile
    ? { file: { fileName: file?.name ?? "document.pdf", contentType: file?.type || undefined, data: "<base64 file contents>" }, ...extra }
    : { url: url.trim(), ...extra };
  const groups = ["Documents", "Data", "Media"] as const;
  const ready = usingFile ? Boolean(file) : isUrl(url);

  // Release the object URL used for the media preview when the file changes.
  useEffect(
    () => () => {
      if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl);
    },
    [file],
  );

  const pick = async (f: File | undefined) => {
    setFileError(undefined);
    if (!f) return;
    if (f.size === 0) return setFileError("That file is empty.");
    if (f.size > MAX_UPLOAD_BYTES)
      return setFileError(`That file is ${fmtBytes(f.size)}. Uploads here are capped at 3 MB; for bigger files, host it and paste the address.`);
    try {
      const data = await readAsBase64(f);
      setFile({ name: f.name, type: f.type, size: f.size, data, previewUrl: URL.createObjectURL(f) });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Could not read the file");
    }
  };

  const start = () => {
    history.clearInspected();
    if (usingFile && file) {
      setRan({ url: file.previewUrl, kind });
      run("/v1/parse", { file: { fileName: file.name, contentType: file.type || undefined, data: file.data }, ...extra });
    } else {
      setRan({ url: url.trim(), kind });
      run("/v1/parse", body);
    }
  };

  const targetLabel = usingFile ? (file?.name ?? "document.pdf") : url.trim();
  const history = useToolTaskHistory("/v1/parse", state, targetLabel, body);

  return (
    <>
      <ViewHead fig="parse" title="Parse a file" text="Turn documents, data files, audio and video into headings, tables and timestamped transcripts you can use directly." />
      <Work
        form={
          history.tab === "new" ? (
            <RunForm
              title="File"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New file"
                  tasksLabel="Recent files"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              cost={canDescribe && describe ? "2 credits per minute, plus 2 per minute for the description." : PARSE_COST[kind]}
              busy={state.status === "busy"}
              disabled={!ready}
              onRun={start}
            >
              <div className="choices" role="group" aria-label="File source">
                <button type="button" className="choice" aria-pressed={!usingFile} onClick={() => setSource("url")}>
                  From a link
                </button>
                <button type="button" className="choice" aria-pressed={usingFile} onClick={() => setSource("file")}>
                  Upload a file
                </button>
              </div>
              {usingFile ? (
                <Field id="pfile" label="File" help="PDF, Word, PowerPoint, Excel, CSV, JSON, HTML, images, audio or video, up to 3 MB." error={fileError}>
                  <label
                    className={`file-drop${file ? " has-file" : ""}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      void pick(e.dataTransfer.files?.[0]);
                    }}
                  >
                    <input
                      id="pfile"
                      type="file"
                      className="sr-only"
                      onChange={(e) => {
                        void pick(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    {file ? (
                      <>
                        <b>{file.name}</b>
                        <span>{fmtBytes(file.size)} · choose another</span>
                      </>
                    ) : (
                      <>
                        <b>Choose a file</b>
                        <span>or drop it here</span>
                      </>
                    )}
                  </label>
                </Field>
              ) : (
                <Field id="purl" label="File address" help="Web pages, PDFs, data files, audio, video and YouTube links. Pick a sample below or paste your own." error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
                  <input id="purl" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
                </Field>
              )}
              {!usingFile && <div className="sample-groups">
                {groups.map((g) => (
                  <div key={g} role="group" aria-label={`${g} samples`} className="sample-group">
                    <span className="sample-label">{g}</span>
                    {PARSE_SAMPLES.filter((s) => s.group === g).map((s) => (
                      <button key={s.label} type="button" className="pill" aria-pressed={url === s.url} onClick={() => setUrl(s.url)}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>}
              {canDescribe && (
                <label className="check" style={{ marginTop: 12 }}>
                  <input type="checkbox" checked={describe} onChange={(e) => setDescribe(e.target.checked)} />
                  Also describe what&apos;s on screen
                </label>
              )}
            </RunForm>
          ) : (
            <TaskHistoryList
              title="Recent parsed files"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New file"
                  tasksLabel="Recent files"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              emptyTitle="No parsed files yet"
              emptyText="Parse a document, spreadsheet, audio or video file to see your task history here."
              newLabel="New file"
              items={history.items}
              selectedId={history.inspectedId}
              busy={state.status === "busy"}
              onNew={() => history.setTab("new")}
              onInspect={history.inspectTask}
              onLoadTarget={(target) => {
                if (/^https?:\/\//i.test(target)) {
                  setSource("url");
                  setUrl(target);
                }
                history.setTab("new");
              }}
              onRerunTarget={(target, snapBody) => {
                if (/^https?:\/\//i.test(target)) {
                  setSource("url");
                  setUrl(target);
                  setRan({ url: target, kind: kindOfUrl(target) });
                  history.clearInspected();
                  void run("/v1/parse", snapBody ?? { url: target });
                }
              }}
            />
          )
        }
        result={
          <ResultPanel
            state={history.effectiveState}
            endpoint="/v1/parse"
            body={history.effectiveBody}
            busy={<ParseLoader kind={ran?.kind ?? kind} />}
            idle={{ title: "The parsed file lands here", text: "Run to see its structure, text or transcript, or inspect a recent file." }}
          >
            {(data) => {
              const s = data.structuredData ?? {};
              const meta = data.metadata?.parse ?? data.data?.metadata?.parse ?? {};
              const media = meta.kind === "audio" || meta.kind === "video";
              if (!media)
                return (
                  <PageResult
                    page={data}
                    extra={
                      <>
                        <span className="pill">{fmtNum(s.headingsCount)} headings</span>
                        <span className="pill">{fmtNum(s.linksCount)} links</span>
                      </>
                    }
                  />
                );
              const source = ran ?? { url, kind };
              return (
                <>
                  <MediaPreview url={source.url} kind={meta.kind === "audio" ? "audio" : "video"} />
                  <PageResult
                    page={data}
                    extra={
                      <>
                        {typeof meta.durationSeconds === "number" && <span className="pill">{fmtDuration(meta.durationSeconds)}</span>}
                        {meta.transcriptProvider && <span className="pill">{PROVIDER_LABEL[meta.transcriptProvider] ?? meta.transcriptProvider}</span>}
                        {meta.visionProvider && <span className="pill">Screen described</span>}
                        {Array.isArray(meta.warnings) && meta.warnings.length > 0 && <span className="pill pill-bad">{meta.warnings[0]}</span>}
                      </>
                    }
                  />
                </>
              );
            }}
          </ResultPanel>
        }
      />
    </>
  );
}

/* ---------- Crawl ---------- */

export function CrawlView({ refreshUser }: ViewProps) {
  const [url, setUrl] = useState("https://example.com");
  const [maxPages, setMaxPages] = useState(5);
  const [concurrency, setConcurrency] = useState(4);
  const [fresh, setFresh] = useState(false);
  const [sitemap, setSitemap] = useState("");
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  const { state, trace, run } = useTraceRun(refreshUser);
  const paths = (v: string) => v.split(/[\n,]/).map((p) => p.trim()).filter(Boolean);
  const sitemapOk = !sitemap.trim() || isUrl(sitemap);
  const body: Json = {
    url: url.trim(),
    maxPages: maxPages || 5,
    concurrency: concurrency || 4,
    bypassCache: fresh,
    ...(sitemap.trim() ? { sitemapUrl: sitemap.trim() } : {}),
    ...(paths(include).length ? { includePaths: paths(include) } : {}),
    ...(paths(exclude).length ? { excludePaths: paths(exclude) } : {}),
  };
  const history = useToolTaskHistory("/v1/crawl", state, url.trim(), body);

  return (
    <>
      <ViewHead fig="crawl" title="Crawl a website" text="Follow a site's pages from one address and get every page back as clean Markdown." />
      <Work
        form={
          history.tab === "new" ? (
            <RunForm
              title="Site"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New crawl"
                  tasksLabel="Recent crawls"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              cost="1 credit per page crawled."
              busy={state.status === "busy"}
              disabled={!isUrl(url) || !sitemapOk}
              onRun={() => {
                history.clearInspected();
                void run("/v1/crawl", body);
              }}
            >
              <Field id="curl" label="Start at" error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}>
                <input id="curl" className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
              </Field>
              <div className="row-even">
                <Field id="max" label="Pages, at most">
                  <input id="max" type="number" className="input" min={1} max={100} value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} />
                </Field>
                <Field id="conc" label="At once">
                  <input id="conc" type="number" className="input" min={1} max={10} value={concurrency} onChange={(e) => setConcurrency(Number(e.target.value))} />
                </Field>
              </div>
              <label className="check">
                <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} />
                Always fetch fresh copies
              </label>
              <details className="more-opts">
                <summary>Sitemap and paths</summary>
                <Field id="csitemap" label="Sitemap" help="Optional. Use when the sitemap isn't at /sitemap.xml." error={sitemapOk ? undefined : "Start with https:// and include the domain."}>
                  <input id="csitemap" className="input" inputMode="url" placeholder="https://example.com/sitemap-docs.xml" value={sitemap} onChange={(e) => setSitemap(e.target.value)} />
                </Field>
                <div className="row-even">
                  <Field id="cinc" label="Only these paths" help="Comma separated. /blog/*">
                    <input id="cinc" className="input" placeholder="/docs/*, /blog/*" value={include} onChange={(e) => setInclude(e.target.value)} />
                  </Field>
                  <Field id="cexc" label="Skip these paths" help="Wins over the paths kept.">
                    <input id="cexc" className="input" placeholder="/tag/*, /author/*" value={exclude} onChange={(e) => setExclude(e.target.value)} />
                  </Field>
                </div>
              </details>
            </RunForm>
          ) : (
            <TaskHistoryList
              title="Recent website crawls"
              header={
                <WorkspaceTabs
                  active={history.tab}
                  newLabel="New crawl"
                  tasksLabel="Recent crawls"
                  count={history.items?.length ?? null}
                  onSelect={history.setTab}
                />
              }
              emptyTitle="No crawls yet"
              emptyText="Crawl a website to see your recent crawl tasks, inspect their pages, or re-run them."
              newLabel="New crawl"
              items={history.items}
              selectedId={history.inspectedId}
              busy={state.status === "busy"}
              onNew={() => history.setTab("new")}
              onInspect={history.inspectTask}
              onLoadTarget={(target, snapBody) => {
                if (/^https?:\/\//i.test(target)) setUrl(target);
                if (typeof snapBody?.maxPages === "number") setMaxPages(snapBody.maxPages);
                if (typeof snapBody?.concurrency === "number") setConcurrency(snapBody.concurrency);
                history.setTab("new");
              }}
              onRerunTarget={(target, snapBody) => {
                if (/^https?:\/\//i.test(target)) setUrl(target);
                history.clearInspected();
                void run("/v1/crawl", snapBody ?? { ...body, url: /^https?:\/\//i.test(target) ? target : url.trim() });
              }}
            />
          )
        }
        result={
          <ResultPanel
            state={history.effectiveState}
            endpoint="/v1/crawl"
            body={history.effectiveBody}
            idle={{ title: "Crawled pages land here", text: "Run a crawl or select a recent crawl task to see each page it reached." }}
            trace={<RunTrace trace={trace} unit={{ kind: "page", one: "Page", many: "Pages" }} />}
          >
            {(data) => <CrawlPages data={data.result ?? data} />}
          </ResultPanel>
        }
      />
    </>
  );
}

function CrawlPages({ data }: { data: Json }) {
  const pages: Json[] = Array.isArray(data.pages) ? data.pages : [];
  const [open, setOpen] = useState(0);
  if (!pages.length) return <NoRows text="The crawl didn't reach any pages. Check the address, or try a page that links to others." />;
  return (
    <>
      <Facts>
        <span className="pill">{fmtNum(data.pagesCount ?? pages.length)} pages</span>
        {data.cachedPagesCount > 0 && <span className="pill">{fmtNum(data.cachedPagesCount)} from cache</span>}
      </Facts>
      <ul className="hits" style={{ maxHeight: 260 }}>
        {pages.map((p, k) => (
          <li key={p.url ?? k} className="hit">
            <div className="hit-top">
              <Favicon src={p.url ?? ""} />
              <button type="button" className="btn-quiet" style={{ border: 0, background: "none", padding: 0, cursor: "pointer", fontWeight: 500, textAlign: "left" }} aria-pressed={open === k} onClick={() => setOpen(k)}>
                {p.title || p.url}
              </button>
              {p.cached && <span className="pill">Cached</span>}
            </div>
            <span className="hit-url">{p.url}</span>
          </li>
        ))}
      </ul>
      {pages[open]?.markdown && (
        <div style={{ borderTop: "1px solid var(--line-2)" }}>
          <MarkdownView markdown={pages[open].markdown} />
        </div>
      )}
    </>
  );
}

/* ---------- Monitor ---------- */

type WatchScopeMode = "page" | "urls" | "site";

const WATCH_PRESETS: ReadonlyArray<{
  label: string;
  watchFor: string;
  useCondition?: boolean;
  field?: string;
  op?: string;
  value?: string;
}> = [
  { label: "Any change", watchFor: "" },
  { label: "Pricing & plans", watchFor: "Pricing tiers, plan prices, and discounts", useCondition: true, field: "price", op: "lt", value: "50" },
  { label: "Stock & availability", watchFor: "Stock availability and buy button status", useCondition: true, field: "content", op: "contains", value: "In Stock" },
  { label: "Changelog & releases", watchFor: "New release notes, version numbers, and announcements", useCondition: true, field: "diff.added", op: "matches_regex", value: "v\\d+\\.\\d+" },
  { label: "New pages or posts", watchFor: "Newly published articles, blog posts, or documentation pages" },
];

const CONDITION_FIELDS: ReadonlyArray<{
  value: string;
  label: string;
  kind: "numeric" | "string";
}> = [
  { value: "price", label: "Extracted price ($)", kind: "numeric" },
  { value: "content", label: "Page content (Markdown)", kind: "string" },
  { value: "diff.added", label: "Newly added lines", kind: "string" },
  { value: "diff.removed", label: "Removed lines", kind: "string" },
  { value: "title", label: "Page title", kind: "string" },
  { value: "status", label: "HTTP status code", kind: "numeric" },
  { value: "urls.added", label: "New site URLs discovered", kind: "numeric" },
  { value: "urls.removed", label: "Site URLs removed", kind: "numeric" },
];

const NUMERIC_OPERATORS: ReadonlyArray<{ value: string; label: string; sym: string }> = [
  { value: "lt", label: "is less than (<)", sym: "<" },
  { value: "lte", label: "is at most (<=)", sym: "<=" },
  { value: "gt", label: "is greater than (>)", sym: ">" },
  { value: "gte", label: "is at least (>=)", sym: ">=" },
  { value: "eq", label: "equals (==)", sym: "==" },
  { value: "neq", label: "does not equal (!=)", sym: "!=" },
  { value: "dropped_by_pct", label: "dropped by at least (%)", sym: "dropped_by_pct" },
];

const STRING_OPERATORS: ReadonlyArray<{ value: string; label: string; sym: string }> = [
  { value: "contains", label: "contains text", sym: "contains" },
  { value: "not_contains", label: "does not contain", sym: "not_contains" },
  { value: "matches_regex", label: "matches regex", sym: "matches" },
  { value: "equals", label: "equals exact text", sym: "==" },
  { value: "changed", label: "changed from last check", sym: "changed" },
];

function fmtInterval(mins: number): string {
  if (mins < 60) return `Every ${mins}m`;
  if (mins === 60) return "Every 1h";
  if (mins < 1440) return `Every ${Math.round(mins / 60)}h`;
  return `Every ${Math.round(mins / 1440)}d`;
}

function fullUrlLabel(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const path = u.pathname === "/" ? "" : u.pathname;
    return `${u.hostname.replace(/^www\./, "")}${path}`;
  } catch {
    return rawUrl;
  }
}

export function MonitorView({ refreshUser }: ViewProps) {
  const [mode, setMode] = useState<WatchScopeMode>("page");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("https://example.com");
  const [urlsText, setUrlsText] = useState("https://example.com/pricing\nhttps://example.com/changelog");
  const [maxPages, setMaxPages] = useState(5);
  const [watchFor, setWatchFor] = useState("");
  const [useCondition, setUseCondition] = useState(false);
  const [condField, setCondField] = useState("price");
  const [condOp, setCondOp] = useState("lt");
  const [condVal, setCondVal] = useState("50");
  const [customJev, setCustomJev] = useState("");
  const [interval, setIntervalMin] = useState(60);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [list, setList] = useState<Json[] | null>(null);
  const [selectedResult, setSelectedResult] = useState<Json | null>(null);
  const [busyWatchId, setBusyWatchId] = useState<string | null>(null);
  const [tab, setTab] = useState<"new" | "watches">("new");
  const [tabTouched, setTabTouched] = useState(false);

  const load = useCallback(async () => {
    const { data } = await api("/v1/monitors");
    const monitors = data.success ? data.monitors ?? [] : [];
    setList(monitors);
    // Returning users land on their watches; first-timers land on the form.
    if (monitors.length > 0) setTab((t) => (tabTouched ? t : "watches"));
  }, [tabTouched]);

  const after = useCallback(async () => {
    setSelectedResult(null);
    setTab("watches");
    setTabTouched(true);
    await Promise.all([refreshUser(), load()]);
  }, [refreshUser, load]);

  const { state, run } = useRun(after);

  useEffect(() => {
    void load();
  }, [load]);

  const fieldMeta = CONDITION_FIELDS.find((f) => f.value === condField) || CONDITION_FIELDS[0];
  const availableOps = fieldMeta.kind === "numeric" ? NUMERIC_OPERATORS : STRING_OPERATORS;

  const handleFieldChange = (nextField: string) => {
    setCondField(nextField);
    const meta = CONDITION_FIELDS.find((f) => f.value === nextField);
    if (meta?.kind === "numeric") {
      setCondOp("lt");
      if (!condVal || Number.isNaN(Number(condVal))) setCondVal("50");
    } else {
      setCondOp("contains");
      if (!condVal || !Number.isNaN(Number(condVal))) setCondVal("In Stock");
    }
  };

  // Build typesafe condition object or JEV expression
  let conditionPayload: unknown = undefined;
  let conditionPreview = "";
  let conditionError: string | undefined;

  if (useCondition) {
    if (customJev.trim()) {
      conditionPayload = customJev.trim();
      conditionPreview = customJev.trim();
    } else if (condOp === "changed") {
      conditionPayload = { field: condField, op: "changed" };
      conditionPreview = `${condField} changed`;
    } else if (fieldMeta.kind === "numeric") {
      const n = Number(condVal);
      if (!condVal.trim() || !Number.isFinite(n)) {
        conditionError = "Enter a valid number for this condition.";
      } else {
        conditionPayload = { field: condField, op: condOp, value: n };
        const sym = NUMERIC_OPERATORS.find((o) => o.value === condOp)?.sym || condOp;
        conditionPreview =
          condOp === "dropped_by_pct"
            ? `${condField} dropped_by_pct ${n}%`
            : `${condField} ${sym} ${n}`;
      }
    } else {
      if (!condVal.trim()) {
        conditionError = "Enter text or pattern to match.";
      } else {
        conditionPayload = { field: condField, op: condOp, value: condVal.trim() };
        const sym = STRING_OPERATORS.find((o) => o.value === condOp)?.sym || condOp;
        conditionPreview =
          condOp === "matches_regex"
            ? `${condField} matches /${condVal.trim()}/i`
            : `${condField} ${sym} ${JSON.stringify(condVal.trim())}`;
      }
    }
  }

  const parsedMultiUrls = urlsText
    .split(/[\r\n]+/)
    .map((u) => u.trim())
    .filter(Boolean);
  const multiUrlsValid = parsedMultiUrls.length > 0 && parsedMultiUrls.every(isUrl);
  const targetValid = mode === "urls" ? multiUrlsValid : isUrl(url);
  const webhookError =
    webhookUrl.trim() && !isUrl(webhookUrl.trim())
      ? "Webhook must start with https://"
      : undefined;

  const estCredits =
    mode === "site" ? maxPages : mode === "urls" ? Math.max(1, parsedMultiUrls.length) : 1;

  const body: Record<string, unknown> = {
    mode,
    url: mode === "urls" ? parsedMultiUrls[0] || "" : url.trim(),
    ...(mode === "urls" ? { urls: parsedMultiUrls } : {}),
    ...(mode === "site" ? { maxPages } : {}),
    ...(name.trim() ? { name: name.trim() } : {}),
    ...(watchFor.trim() ? { watchFor: watchFor.trim() } : {}),
    ...(useCondition && conditionPayload ? { condition: conditionPayload } : {}),
    notifyEmail: emailEnabled ? notifyEmail.trim() || undefined : "off",
    ...(webhookUrl.trim() ? { webhookUrl: webhookUrl.trim() } : {}),
    intervalMinutes: interval || 60,
    checkNow: true,
  };

  const inspectWatch = (m: Json) => {
    setSelectedResult({
      success: true,
      monitor: m,
      checkResult: {
        mode: m.mode || "page",
        primaryUrl: m.url,
        trackedUrls: m.urls || [m.url],
        pagesChecked: Array.isArray(m.targetSnapshots) ? m.targetSnapshots.length : 1,
        contentHash: m.lastContentHash,
        title: m.lastTitle || m.name || m.url,
        snapshot: m.lastSnapshot || "",
        changed: Boolean(m.changeCount && m.changeCount > 0),
        triggered: Boolean(m.lastConditionMet ?? (m.changeCount && m.changeCount > 0)),
        conditionMet: m.lastConditionMet ?? null,
        conditionResult: m.conditionJev
          ? {
              matched: Boolean(m.lastConditionMet),
              jev: m.conditionJev,
              summary: m.lastDiffSummary || m.conditionJev,
              checks: [],
            }
          : null,
        diffSummary: m.lastDiffSummary || "Baseline snapshot stored.",
        changedUrls: [],
        addedUrls: [],
        removedUrls: [],
        targetSnapshots: Array.isArray(m.targetSnapshots) ? m.targetSnapshots : [],
        checkedAt: m.lastCheckedAt || m.createdAt,
      },
      snapshot: {
        title: m.lastTitle || m.url,
        contentHash: m.lastContentHash,
        markdownPreview: m.lastSnapshot || "",
      },
    });
  };

  const checkWatchNow = async (m: Json) => {
    setBusyWatchId(m.id);
    try {
      const { data } = await api(`/v1/monitors/${m.id}/check`, { method: "POST" });
      if (data.success) {
        setSelectedResult(data);
        posthog.capture("monitor_checked", { monitor_scope: m.mode });
        await Promise.all([refreshUser(), load()]);
      }
    } finally {
      setBusyWatchId(null);
    }
  };

  const togglePauseWatch = async (m: Json) => {
    setBusyWatchId(m.id);
    try {
      const nextStatus = m.status === "active" ? "paused" : "active";
      const { data } = await api(`/v1/monitors/${m.id}`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      if (data.success) {
        posthog.capture("monitor_status_changed", { monitor_status: nextStatus });
        await load();
        if (selectedResult?.monitor?.id === m.id) {
          setSelectedResult({ ...selectedResult, monitor: data.monitor });
        }
      }
    } finally {
      setBusyWatchId(null);
    }
  };

  const deleteWatch = async (m: Json) => {
    setBusyWatchId(m.id);
    try {
      const { data } = await api(`/v1/monitors/${m.id}`, { method: "DELETE" });
      if (data.success) {
        posthog.capture("monitor_deleted", { monitor_scope: m.mode });
        if (selectedResult?.monitor?.id === m.id) {
          setSelectedResult(null);
        }
        await load();
      }
    } finally {
      setBusyWatchId(null);
    }
  };

  const effectiveState: RunState =
    selectedResult && state.status !== "busy"
      ? {
          status: "done",
          data: selectedResult,
          ms: 0,
          cached: false,
        }
      : state;

  return (
    <>
      <ViewHead
        fig="monitor"
        title="Monitor the web"
        text="Watch a single page, a list of competitor URLs, or a whole website section on a schedule. Trigger Email or Webhook alerts when your condition matches."
      />
      <Work
        form={
          tab === "new" ? (
            <RunForm
              title="New watch"
              header={
                <WorkspaceTabs
                  active="new"
                  newLabel="New watch"
                  tasksLabel="Your watches"
                  count={list?.length ?? null}
                  onSelect={(next) => {
                    setTab(next === "tasks" ? "watches" : "new");
                    setTabTouched(true);
                  }}
                />
              }
              cost={`${estCredits} credit${estCredits > 1 ? "s" : ""} per check.`}
              submitLabel="Start watching"
              busy={state.status === "busy"}
              disabled={!targetValid || Boolean(conditionError) || Boolean(webhookError)}
              onRun={() => run("/v1/monitors", body)}
            >
              <Field id="mscope" label="What to watch">
                <div className="choices" role="group" aria-label="Watch scope">
                  {(
                    [
                      ["page", "Single page"],
                      ["urls", "Multiple URLs"],
                      ["site", "Whole website"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className="choice"
                      aria-pressed={mode === val}
                      onClick={() => setMode(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Field>

              {mode === "page" && (
                <Field
                  id="murl"
                  label="Page address"
                  error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}
                >
                  <input
                    id="murl"
                    className="input"
                    inputMode="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://competitor.com/pricing"
                  />
                </Field>
              )}

              {mode === "urls" && (
                <Field
                  id="murls"
                  label="Page addresses (one URL per line)"
                  help={`${parsedMultiUrls.length} URL${parsedMultiUrls.length === 1 ? "" : "s"} configured.`}
                  error={urlsText && !multiUrlsValid ? "Every line must be a valid https:// URL." : undefined}
                >
                  <textarea
                    id="murls"
                    className="textarea"
                    rows={4}
                    value={urlsText}
                    onChange={(e) => setUrlsText(e.target.value)}
                    spellCheck={false}
                    placeholder={"https://competitor-a.com/pricing\nhttps://competitor-b.com/pricing"}
                  />
                </Field>
              )}

              {mode === "site" && (
                <div className="row2">
                  <Field
                    id="msite"
                    label="Website or section URL"
                    help="Maps the site to detect new/removed URLs and page diffs."
                    error={url && !isUrl(url) ? "Start with https:// and include the domain." : undefined}
                  >
                    <input
                      id="msite"
                      className="input"
                      inputMode="url"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://competitor.com/changelog"
                    />
                  </Field>
                  <Field id="mmax" label="Max pages">
                    <select
                      id="mmax"
                      className="select"
                      value={maxPages}
                      onChange={(e) => setMaxPages(Number(e.target.value))}
                    >
                      <option value={3}>3 pages</option>
                      <option value={5}>5 pages</option>
                      <option value={10}>10 pages</option>
                      <option value={20}>20 pages</option>
                    </select>
                  </Field>
                </div>
              )}

              <div className="row2">
                <Field id="mname" label="Watch name (optional)">
                  <input
                    id="mname"
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Competitor pricing watch"
                  />
                </Field>
                <Field id="every" label="Check every">
                  <select
                    id="every"
                    className="select"
                    value={interval}
                    onChange={(e) => setIntervalMin(Number(e.target.value))}
                  >
                    <option value={15}>15 minutes</option>
                    <option value={60}>Hour</option>
                    <option value={360}>6 hours</option>
                    <option value={1440}>Day</option>
                  </select>
                </Field>
              </div>

              <Field
                id="mwatchfor"
                label="What to watch for"
                help="Pick a preset or describe the section/keywords you care about."
              >
                <div className="choices" style={{ marginBottom: 6 }}>
                  {WATCH_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className="choice"
                      aria-pressed={watchFor === p.watchFor && (!p.useCondition || useCondition)}
                      onClick={() => {
                        setWatchFor(p.watchFor);
                        if (p.useCondition && p.field && p.op && p.value) {
                          setUseCondition(true);
                          setCondField(p.field);
                          setCondOp(p.op);
                          setCondVal(p.value);
                          setCustomJev("");
                        } else if (p.label === "Any change") {
                          setUseCondition(false);
                        }
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input
                  id="mwatchfor"
                  className="input"
                  value={watchFor}
                  onChange={(e) => setWatchFor(e.target.value)}
                  placeholder="e.g. Pricing tier changes, new release notes, or leave blank for any change"
                />
              </Field>

              <div className="field">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={useCondition}
                    onChange={(e) => setUseCondition(e.target.checked)}
                  />
                  Only trigger when a specific condition matches
                </label>

                {useCondition && (
                  <div
                    className="stack"
                    style={{
                      marginTop: 8,
                      padding: 12,
                      border: "1px solid var(--line)",
                      borderRadius: 10,
                      background: "var(--bg)",
                    }}
                  >
                    <div className="row-even">
                      <Field id="cfield" label="Field">
                        <select
                          id="cfield"
                          className="select"
                          value={condField}
                          onChange={(e) => handleFieldChange(e.target.value)}
                        >
                          {CONDITION_FIELDS.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field id="cop" label="Operator">
                        <select
                          id="cop"
                          className="select"
                          value={condOp}
                          onChange={(e) => setCondOp(e.target.value)}
                        >
                          {availableOps.map((op) => (
                            <option key={op.value} value={op.value}>
                              {op.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    {condOp !== "changed" && (
                      <Field
                        id="cval"
                        label={fieldMeta.kind === "numeric" ? "Threshold number" : "Match value"}
                        error={conditionError}
                      >
                        <input
                          id="cval"
                          className="input"
                          value={condVal}
                          onChange={(e) => setCondVal(e.target.value)}
                          placeholder={fieldMeta.kind === "numeric" ? "50" : "In Stock"}
                        />
                      </Field>
                    )}

                    <Field
                      id="cjev"
                      label="Custom expression (optional override)"
                      help={`Active rule: ${conditionPreview || "none"}. Combine rules with && or ||, e.g. price < 50 && content contains "In Stock"`}
                    >
                      <input
                        id="cjev"
                        className="input mono"
                        value={customJev}
                        onChange={(e) => setCustomJev(e.target.value)}
                        placeholder={conditionPreview || 'price < 50 && content contains "In Stock"'}
                      />
                    </Field>
                  </div>
                )}
              </div>

              <div className="field">
                <span className="field-label">How to notify you when triggered</span>
                <label className="check" style={{ marginTop: 4 }}>
                  <input
                    type="checkbox"
                    checked={emailEnabled}
                    onChange={(e) => setEmailEnabled(e.target.checked)}
                  />
                  Send email alert (defaults to your signed-in account email)
                </label>
                {emailEnabled && (
                  <input
                    className="input"
                    type="email"
                    style={{ marginTop: 6 }}
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    placeholder="Custom alert email (optional — leave blank for account email)"
                  />
                )}
                <Field
                  id="mwebhook"
                  label="Webhook URL (optional)"
                  help="Receives a POST with event: monitor.triggered and diff/condition details."
                  error={webhookError}
                >
                  <input
                    id="mwebhook"
                    className="input"
                    inputMode="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://hooks.slack.com/... or https://your-api.com/webhook"
                  />
                </Field>
              </div>
            </RunForm>
          ) : (
            <WatchList
              header={
                <WorkspaceTabs
                  active="tasks"
                  newLabel="New watch"
                  tasksLabel="Your watches"
                  count={list?.length ?? null}
                  onSelect={(next) => {
                    setTab(next === "tasks" ? "watches" : "new");
                    setTabTouched(true);
                  }}
                />
              }
              onNew={() => {
                setTab("new");
                setTabTouched(true);
              }}
              list={list}
              selectedId={selectedResult?.monitor?.id ?? (state.status === "done" ? state.data?.monitor?.id : undefined)}
              busyId={busyWatchId}
              onInspect={inspectWatch}
              onCheckNow={checkWatchNow}
              onTogglePause={togglePauseWatch}
              onDelete={deleteWatch}
            />
          )
        }
        result={
          <ResultPanel
            state={effectiveState}
            endpoint="/v1/monitors"
            body={body}
            busy={<ParseLoader kind="monitor" />}
            idle={{
              title: "Your watch snapshot & condition check land here",
              text: "Start a watch or click Inspect / Check now on any existing watch to view its live content, diffs, and condition evaluation.",
            }}
          >
            {(data) => <MonitorResult data={data} />}
          </ResultPanel>
        }
      />
    </>
  );
}

function MonitorResult({ data }: { data: Json }) {
  const monitor: Json = data.monitor ?? {};
  const check: Json = data.checkResult ?? {};
  const snap: Json = data.snapshot ?? {};
  const targets: Json[] = Array.isArray(check.targetSnapshots)
    ? check.targetSnapshots
    : Array.isArray(monitor.targetSnapshots)
      ? monitor.targetSnapshots
      : [];
  const [activeTargetIdx, setActiveTargetIdx] = useState(0);

  const activeTarget = targets[activeTargetIdx] || targets[0] || null;
  const markdownToRender =
    activeTarget?.excerpt ||
    check.snapshot ||
    snap.markdownPreview ||
    monitor.lastSnapshot ||
    "";

  const condResult = check.conditionResult;
  const condJev = condResult?.jev || monitor.conditionJev;
  const condMet =
    typeof check.conditionMet === "boolean"
      ? check.conditionMet
      : typeof monitor.lastConditionMet === "boolean"
        ? monitor.lastConditionMet
        : null;

  return (
    <div className="stack">
      <Facts>
        <span className={`pill ${monitor.status === "paused" ? "" : "pill-ok"}`}>
          {monitor.status === "paused" ? "Paused" : "Watching"}
        </span>
        <span className="pill">
          {monitor.mode === "site"
            ? `Whole site · up to ${monitor.maxPages || 5} pages`
            : monitor.mode === "urls"
              ? `${(monitor.urls || []).length || 1} URLs`
              : "Single page"}
        </span>
        {monitor.intervalMinutes && (
          <span className="pill">{fmtInterval(Number(monitor.intervalMinutes))}</span>
        )}
        {monitor.watchFor && <span className="pill">Goal: {monitor.watchFor}</span>}
        {condJev && (
          <span className={`pill mono ${condMet === true ? "pill-ok" : ""}`}>
            {condMet === true ? "Matched: " : condMet === false ? "Waiting: " : "Rule: "}
            {condJev}
          </span>
        )}
        {monitor.lastNotificationStatus && (
          <span className="pill">{monitor.lastNotificationStatus}</span>
        )}
      </Facts>

      {(check.diffSummary || monitor.lastDiffSummary) && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            border: "1px solid var(--line)",
            background: "var(--bg)",
            fontSize: 13,
            color: "var(--ink-2)",
          }}
        >
          <strong style={{ color: "var(--ink)" }}>Latest check: </strong>
          {check.diffSummary || monitor.lastDiffSummary}
        </div>
      )}

      {Array.isArray(check.addedUrls) && check.addedUrls.length > 0 && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            border: "1px solid var(--line)",
            background: "var(--bg)",
            fontSize: 12.5,
          }}
        >
          <strong>New URLs discovered ({check.addedUrls.length}):</strong>{" "}
          <span className="mono">{check.addedUrls.join(", ")}</span>
        </div>
      )}

      {targets.length > 1 && (
        <div className="choices" role="tablist" aria-label="Watched pages">
          {targets.map((t, idx) => (
            <button
              key={t.url || idx}
              type="button"
              className="choice"
              aria-pressed={idx === activeTargetIdx}
              onClick={() => setActiveTargetIdx(idx)}
            >
              {fullUrlLabel(t.url)}
              {typeof t.price === "number" ? ` ($${t.price})` : ""}
              {t.changed ? " • Changed" : ""}
            </button>
          ))}
        </div>
      )}

      {activeTarget && (
        <Facts>
          <span className="pill mono">{activeTarget.url}</span>
          {typeof activeTarget.price === "number" && (
            <span className="pill">Extracted price: ${activeTarget.price}</span>
          )}
          {activeTarget.diffSummary && (
            <span className="pill">{activeTarget.diffSummary}</span>
          )}
        </Facts>
      )}

      {markdownToRender ? (
        <MarkdownView markdown={markdownToRender} />
      ) : (
        <NoRows text="No readable text captured for this snapshot yet." />
      )}
    </div>
  );
}

const WATCH_PAGE_SIZE = 8;
type WatchFilter = "all" | "triggered" | "active" | "paused";

function WatchList({
  header,
  list,
  selectedId,
  busyId,
  onInspect,
  onCheckNow,
  onTogglePause,
  onDelete,
  onNew,
}: {
  header?: ReactNode;
  list: Json[] | null;
  selectedId?: string;
  busyId?: string | null;
  onInspect: (m: Json) => void;
  onCheckNow: (m: Json) => void;
  onTogglePause: (m: Json) => void;
  onDelete: (m: Json) => void;
  onNew: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<WatchFilter>("all");
  const [page, setPage] = useState(0);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const all = list ?? [];
  const counts = {
    all: all.length,
    triggered: all.filter((m) => m.lastConditionMet === true).length,
    active: all.filter((m) => m.status === "active").length,
    paused: all.filter((m) => m.status !== "active").length,
  };

  const q = query.trim().toLowerCase();
  const filtered = all
    .filter((m) => {
      if (filter === "triggered" && m.lastConditionMet !== true) return false;
      if (filter === "active" && m.status !== "active") return false;
      if (filter === "paused" && m.status === "active") return false;
      if (!q) return true;
      return [m.name, m.url, m.watchFor, m.conditionJev]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    })
    .sort((a, b) => {
      const ta = a.lastChangeDetectedAt ? Date.parse(a.lastChangeDetectedAt) : 0;
      const tb = b.lastChangeDetectedAt ? Date.parse(b.lastChangeDetectedAt) : 0;
      return tb - ta;
    });

  const pages = Math.max(1, Math.ceil(filtered.length / WATCH_PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const rows = filtered.slice(safePage * WATCH_PAGE_SIZE, (safePage + 1) * WATCH_PAGE_SIZE);

  const filters: [WatchFilter, string][] = [
    ["all", "All"],
    ["triggered", "Triggered"],
    ["active", "Watching"],
    ["paused", "Paused"],
  ];

  return (
    <section className="card" aria-label="Your watches">
      {header ? (
        <div className="card-head-tabs">{header}</div>
      ) : (
        <div className="card-head">
          <h2 id="watch-h">Your watches</h2>
          <button type="button" className="btn" style={{ height: 28, fontSize: 12, marginLeft: "auto" }} onClick={onNew}>
            + New watch
          </button>
        </div>
      )}

      {list === null ? (
        <div className="card-body help">Loading…</div>
      ) : all.length === 0 ? (
        <div className="card-body" style={{ textAlign: "center", padding: "28px 16px" }}>
          <p style={{ margin: "0 0 4px", fontWeight: 600 }}>No watches yet</p>
          <p style={{ margin: "0 0 12px", color: "var(--ink-3)", fontSize: 13 }}>
            Watch a page, a list of URLs, or a whole site and get alerted when it changes.
          </p>
          <button type="button" className="btn btn-primary" onClick={onNew}>
            Create your first watch
          </button>
        </div>
      ) : (
        <>
          <div className="task-toolbar">
            <input
              className="input"
              type="search"
              aria-label="Search watches"
              placeholder="Search name, URL or rule…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
            <div className="task-filters" role="group" aria-label="Filter by status">
              {filters.map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className="task-filter-chip"
                  aria-selected={filter === val}
                  onClick={() => {
                    setFilter(val);
                    setPage(0);
                  }}
                >
                  {label} <span>{counts[val]}</span>
                </button>
              ))}
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="card-body" style={{ color: "var(--ink-3)", fontSize: 13 }}>
              No watches match.{" "}
              <button
                type="button"
                className="btn"
                style={{ height: 26, fontSize: 12 }}
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="hits">
              {rows.map((m) => {
                const isBusy = busyId === m.id;
                const isSelected = selectedId === m.id;
                const triggered = m.lastConditionMet === true;
                const paused = m.status !== "active";
                const scope =
                  m.mode === "site"
                    ? `Site · ${m.maxPages || 5}p`
                    : m.mode === "urls" && Array.isArray(m.urls) && m.urls.length > 1
                      ? `${m.urls.length} URLs`
                      : "1 page";
                const rule = m.conditionJev
                  ? m.conditionJev
                  : m.watchFor
                    ? m.watchFor
                    : "Any change";
                const confirming = confirmId === m.id;

                return (
                  <li
                    key={m.id}
                    className={`hit task-row${isSelected ? " is-selected" : ""}`}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <Favicon src={m.url} />
                      <button
                        type="button"
                        onClick={() => onInspect(m)}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          background: "none",
                          border: 0,
                          padding: 0,
                          font: "inherit",
                          textAlign: "left",
                          cursor: "pointer",
                          color: "var(--ink)",
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {m.name || fullUrlLabel(m.url)}
                        </div>
                        <div
                          className={m.conditionJev ? "mono" : undefined}
                          style={{
                            fontSize: 12,
                            color: "var(--ink-3)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {rule} · {scope} · {fmtInterval(Number(m.intervalMinutes || 60))}
                        </div>
                      </button>
                      <span className={`pill ${triggered ? "pill-ok" : ""}`}>
                        {paused ? "Paused" : triggered ? "Triggered" : "Watching"}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 8,
                        marginTop: 6,
                      }}
                    >
                      <span className="hit-url">
                        {m.lastCheckedAt ? `Checked ${fmtWhen(m.lastCheckedAt).toLowerCase()}` : "Not checked yet"}
                        {m.lastDiffSummary ? ` · ${m.lastDiffSummary}` : ""}
                      </span>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        {confirming ? (
                          <>
                            <button
                              type="button"
                              className="btn"
                              style={{ height: 28, padding: "0 10px", fontSize: 12, color: "#b42318" }}
                              disabled={isBusy}
                              onClick={() => {
                                setConfirmId(null);
                                onDelete(m);
                              }}
                            >
                              Confirm delete
                            </button>
                            <button
                              type="button"
                              className="btn"
                              style={{ height: 28, padding: "0 10px", fontSize: 12 }}
                              onClick={() => setConfirmId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn"
                              style={{ height: 28, padding: "0 10px", fontSize: 12 }}
                              disabled={isBusy}
                              onClick={() => onCheckNow(m)}
                            >
                              {isBusy ? "Checking…" : "Check now"}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              style={{ height: 28, padding: "0 10px", fontSize: 12 }}
                              disabled={isBusy}
                              onClick={() => onTogglePause(m)}
                            >
                              {paused ? "Resume" : "Pause"}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`Delete ${m.name || m.url}`}
                              style={{ height: 28, padding: "0 10px", fontSize: 12, color: "#b42318" }}
                              disabled={isBusy}
                              onClick={() => setConfirmId(m.id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {pages > 1 && (
            <div className="task-pager">
              <span>
                {safePage * WATCH_PAGE_SIZE + 1}–
                {Math.min((safePage + 1) * WATCH_PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <span style={{ display: "inline-flex", gap: 6 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 28, fontSize: 12 }}
                  disabled={safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 28, fontSize: 12 }}
                  disabled={safePage >= pages - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  Next
                </button>
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export type { RunState };
