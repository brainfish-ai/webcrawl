"use client";

import { useState } from "react";
import type { DemoCard } from "../../src/demo";
import { CategoryIcon } from "../_landing/Icons";
import ResultObject from "../_landing/Objects";
import { SAMPLES } from "../_landing/samples";
import { beamVars, UseCaseBeamFigure } from "../_landing/UseCaseFigures";
import { USE_CASES, type UseCase } from "../_landing/useCases";

interface Out {
  summary: string;
  latencyMs: number;
  cards: DemoCard[];
  markdown?: string;
  title?: string;
  links?: string[];
  location?: string;
  raw: unknown;
  sample: boolean;
}

const byId = (id: string) => USE_CASES.find((u) => u.id === id) ?? USE_CASES[0];

// Saved real results let the page show something before the first run.
const sampleFor = (u: UseCase): Out | null => {
  const s = u.mode === "search" && u.category ? SAMPLES[u.category] : undefined;
  return s ? { summary: s.summary, latencyMs: s.latencyMs, cards: s.cards, raw: s, sample: true } : null;
};

const inputOf = (u: UseCase) => (u.mode === "search" ? u.query ?? "" : u.url ?? "");

export default function UseCaseRunner({ initialId }: { initialId: string }) {
  const [active, setActive] = useState<UseCase>(() => byId(initialId));
  const [input, setInput] = useState(() => inputOf(byId(initialId)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [out, setOut] = useState<Out | null>(() => sampleFor(byId(initialId)));
  const [view, setView] = useState<"preview" | "json">("preview");

  function pick(u: UseCase) {
    setActive(u);
    setInput(inputOf(u));
    setErr(null);
    setView("preview");
    setOut(sampleFor(u));
    // Keep the URL shareable without a navigation.
    window.history.replaceState(null, "", `/use-cases?case=${u.id}`);
  }

  async function run() {
    setBusy(true);
    setErr(null);
    try {
      const body =
        active.mode === "search"
          ? { mode: "search", category: active.category, query: input }
          : { mode: active.mode, url: input };
      const res = await fetch("/v1/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json();
      if (res.status === 429) {
        throw new Error(`Demo limit reached. Try again in ${j.retryAfterSec ?? 60}s, or get a free API key.`);
      }
      if (!res.ok || !j.success) {
        throw new Error(j.error || "Nothing came back. Try another query.");
      }
      setOut({
        summary: j.summary,
        latencyMs: j.latencyMs,
        cards: j.cards ?? [],
        markdown: j.markdown,
        title: j.title,
        links: j.links,
        location: j.location,
        raw: j,
        sample: false,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const isUrl = active.mode !== "search";

  return (
    <div className="uc">
      <nav className="uc-list" aria-label="Use cases">
        {USE_CASES.map((u) => (
          <button
            key={u.id}
            type="button"
            className={u.id === active.id ? "uc-item on" : "uc-item"}
            aria-current={u.id === active.id ? "true" : undefined}
            onClick={() => pick(u)}
          >
            <span className="uc-item-t">
              <CategoryIcon id={u.category ?? u.mode} size={16} />
              {u.title}
            </span>
            <span className="uc-item-d">{u.blurb}</span>
            <span className="uc-tool">{u.tool}</span>
          </button>
        ))}
      </nav>

      <div
        className="uc-run"
        style={beamVars(active.id)}
        data-state={busy ? "busy" : err ? "error" : out && !out.sample ? "done" : "idle"}
      >
        <div className="uc-run-head">
          <div className="uc-run-copy">
            <span className="fig-no">
              FIG {USE_CASES.findIndex((u) => u.id === active.id) + 1}.0
            </span>
            <h2>{active.title}</h2>
            <p>{active.blurb}</p>
          </div>
          <div className="uc-stage" key={active.id} aria-hidden="true">
            <UseCaseBeamFigure id={active.id} />
          </div>
        </div>

        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <div className="composer-field">
            <span className="composer-lead">
              <CategoryIcon id={active.category ?? active.mode} size={18} />
            </span>
            <label htmlFor="uc-input" className="sr-only">
              {isUrl ? "Page address" : "Search query"}
            </label>
            <input
              id="uc-input"
              className="composer-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isUrl ? "https://example.com" : "What should your agent look up?"}
              inputMode={isUrl ? "url" : "search"}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="composer-bar">
            <span className="uc-call">
              POST /v1/{active.mode}
              {active.category ? ` · ${active.category}` : ""}
            </span>
            <span className="spacer" />
            <button className="run uc-go" type="submit" disabled={busy || !input.trim()}>
              {busy ? <span className="spin" /> : "Run live"}
            </button>
          </div>
        </form>

        <div className="output" aria-live="polite">
          <div className="output-head">
            <span>
              {busy ? "Running…" : err ? "Error" : out ? out.summary : "Press Run live to call the API."}
            </span>
            {out && !busy && !err && (
              <span className="muted">
                {(out.latencyMs / 1000).toFixed(1)}s{out.sample ? " · saved sample" : ""}
                {out.location ? ` · ${out.location}` : ""}
                <button type="button" className="link" onClick={() => setView(view === "json" ? "preview" : "json")}>
                  {view === "json" ? "Preview" : "JSON"}
                </button>
              </span>
            )}
          </div>
          {err ? (
            <p className="output-err">{err}</p>
          ) : busy ? (
            <div className="skeleton">
              <i />
              <i />
              <i />
            </div>
          ) : !out ? (
            <p className="output-err">Nothing run yet.</p>
          ) : view === "json" ? (
            <pre className="output-pre">{JSON.stringify(out.raw, null, 2).slice(0, 6000)}</pre>
          ) : active.mode === "map" ? (
            <ol className="uc-links">
              {(out.links ?? []).map((l) => (
                <li key={l}>
                  <a href={l} target="_blank" rel="noreferrer nofollow">
                    {l.replace(/^https?:\/\//, "")}
                  </a>
                </li>
              ))}
            </ol>
          ) : (
            <div className="uc-object">
              <ResultObject
                category={active.mode === "scrape" ? "general" : active.category ?? "general"}
                query={input}
                cards={out.cards}
                markdown={out.markdown}
                title={out.title}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
