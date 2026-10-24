"use client";

import {
  ArrowRight,
  ArrowUpLeft,
  Globe,
  MagnifyingGlass,
} from "@phosphor-icons/react/dist/ssr";
import { useEffect, useId, useRef, useState } from "react";
import type { DemoCard } from "../../src/demo";
import { HeroFigure } from "./Figures";
import { CategoryIcon } from "./Icons";
import ResultObject from "./Objects";
import { SAMPLES } from "./samples";

const CATEGORIES = [
  { id: "general", label: "Web", query: "latest AI agent frameworks", examples: ["latest AI agent frameworks", "how does RAG work", "best open source vector database"] },
  { id: "shopping", label: "Shopping", query: "Sony WH-1000XM5", examples: ["Sony WH-1000XM5", "Dyson V15 Detect", "iPad Air M3"] },
  { id: "flights", label: "Flights", query: "Sydney to Singapore", examples: ["Sydney to Singapore", "Melbourne to Tokyo", "London to New York"] },
  { id: "hotels", label: "Hotels", query: "hotels in Shibuya Tokyo", examples: ["hotels in Shibuya Tokyo", "boutique hotels Lisbon", "hotels near Bondi Beach"] },
  { id: "real-estate", label: "Homes", query: "2 bedroom apartment Surry Hills", examples: ["2 bedroom apartment Surry Hills", "house for sale Fitzroy", "studio for rent Sydney CBD"] },
  { id: "business", label: "Local", query: "coffee roasters Melbourne", examples: ["coffee roasters Melbourne", "dentists in Brisbane", "bike repair Newtown"] },
  { id: "news", label: "News", query: "AI agents", examples: ["AI agents", "Reserve Bank rates", "Paris"] },
] as const;
type Cat = (typeof CATEGORIES)[number]["id"];
type Mode = "search" | "scrape";

interface Out {
  summary: string;
  latencyMs: number;
  cards: DemoCard[];
  markdown?: string;
  raw: unknown;
  sample: boolean;
}

interface Option {
  text: string;
  kind: "suggest" | "example";
}

const sampleFor = (c: Cat): Out | null => {
  const s = SAMPLES[c];
  return s ? { summary: s.summary, latencyMs: s.latencyMs, cards: s.cards, raw: s, sample: true } : null;
};

/** Bold the part the user has not typed yet, like most search boxes do. */
function Highlight({ text, typed }: { text: string; typed: string }) {
  const t = typed.trim().toLowerCase();
  if (t && text.toLowerCase().startsWith(t)) {
    return (
      <>
        <span className="ac-typed">{text.slice(0, t.length)}</span>
        <strong>{text.slice(t.length)}</strong>
      </>
    );
  }
  return <>{text}</>;
}

function useSuggestions(q: string, enabled: boolean): { items: string[]; loading: boolean } {
  const [items, setItems] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const term = q.trim();
    if (!enabled || term.length < 2) {
      setItems([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const j = (await res.json()) as { suggestions?: string[] };
        setItems(Array.isArray(j.suggestions) ? j.suggestions.slice(0, 6) : []);
      } catch {
        if (!ctrl.signal.aborted) {setItems([]);}
      } finally {
        if (!ctrl.signal.aborted) {setLoading(false);}
      }
    }, 140);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, enabled]);
  return { items, loading };
}

export default function HeroDemo() {
  const [mode, setMode] = useState<Mode>("search");
  const [cat, setCat] = useState<Cat>("shopping");
  const [query, setQuery] = useState<string>("Sony WH-1000XM5");
  const [url, setUrl] = useState("https://ballet.dev");
  const [busy, setBusy] = useState(false);
  const [out, setOutRaw] = useState<Out | null>(() => sampleFor("shopping"));
  const [printKey, setPrintKey] = useState(0);
  const setOut = (o: Out | null) => {
    setOutRaw(o);
    setPrintKey((k) => k + 1);
  };
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<"preview" | "json">("preview");

  // combobox state
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [typed, setTyped] = useState(false); // only suggest after the user edits
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const optId = (i: number) => `${listId}-opt-${i}`;

  const { items: suggestions, loading } = useSuggestions(query, mode === "search" && open && typed);
  const catDef = CATEGORIES.find((x) => x.id === cat)!;
  const options: Option[] =
    typed && query.trim().length >= 2
      ? suggestions.map((text) => ({ text, kind: "suggest" as const }))
      : catDef.examples
          .filter((e) => e.toLowerCase() !== query.trim().toLowerCase())
          .map((text) => ({ text, kind: "example" as const }));
  const showList = mode === "search" && open && options.length > 0;

  useEffect(() => {
    setActive(-1);
  }, [query, cat]);

  const pickCat = (c: Cat) => {
    const def = CATEGORIES.find((x) => x.id === c)!;
    setCat(c);
    setQuery(def.query);
    setTyped(false);
    setErr(null);
    setOut(sampleFor(c));
  };

  function browserTimezone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return undefined;
    }
  }

  async function run(q = query) {
    setOpen(false);
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/v1/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "scrape" ? { mode, url } : { mode, category: cat, query: q, timezone: browserTimezone() }
        ),
      });
      const j = await res.json();
      if (!res.ok || !j.success) {throw new Error(j.error || "Nothing came back. Try another.");}
      setOut({ summary: j.summary, latencyMs: j.latencyMs, cards: j.cards ?? [], markdown: j.markdown, raw: j, sample: false });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const choose = (o: Option) => {
    setQuery(o.text);
    setTyped(false);
    void run(o.text);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (mode !== "search") {return;}
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (options.length ? (i + 1) % options.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (options.length ? (i <= 0 ? options.length - 1 : i - 1) : -1));
    } else if (e.key === "Enter" && showList && active >= 0) {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === "Escape") {
      if (showList) {
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === "Tab" && showList && active >= 0) {
      // Tab accepts the highlighted text into the box without searching.
      e.preventDefault();
      setQuery(options[active].text);
      setTyped(true);
    }
  };

  const ModeIcon = mode === "search" ? MagnifyingGlass : Globe;

  return (
    <div className="demo" data-state={busy ? "busy" : err ? "error" : out && !out.sample ? "done" : "idle"}>
      <div className="demo-stage" key={`stage-${printKey}`}>
        <HeroFigure />
      </div>
      <form
        className={showList ? "composer is-open" : "composer"}
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <div className="composer-field">
          <ModeIcon className="composer-lead" size={18} aria-hidden="true" />
          <label htmlFor="demo-input" className="sr-only">
            {mode === "search" ? `Search ${catDef.label.toLowerCase()}` : "Page address"}
          </label>
          <input
            ref={inputRef}
            id="demo-input"
            className="composer-input"
            value={mode === "search" ? query : url}
            onChange={(e) => {
              if (mode === "search") {
                setQuery(e.target.value);
                setTyped(true);
                setOpen(true);
              } else {
                setUrl(e.target.value);
              }
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            placeholder={mode === "search" ? `Search ${catDef.label.toLowerCase()}` : "https://example.com"}
            autoComplete="off"
            spellCheck={false}
            {...(mode === "search"
              ? {
                  role: "combobox",
                  "aria-expanded": showList,
                  "aria-controls": listId,
                  "aria-autocomplete": "list" as const,
                  "aria-activedescendant": showList && active >= 0 ? optId(active) : undefined,
                }
              : {})}
          />
          {mode === "search" && loading && <span className="composer-wait" aria-hidden="true" />}
        </div>

        {showList && (
          <ul className="ac" id={listId} role="listbox" aria-label={typed ? "Suggestions" : `${catDef.label} examples`}>
            {!typed && <li className="ac-head" role="presentation">Try in {catDef.label}</li>}
            {options.map((o, i) => (
              <li
                key={`${o.kind}-${o.text}`}
                id={optId(i)}
                role="option"
                aria-selected={i === active}
                className={i === active ? "ac-opt on" : "ac-opt"}
                // mousedown keeps focus in the input so blur does not close first
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(o);
                }}
                onMouseMove={() => setActive(i)}
              >
                <span className="ac-ico" aria-hidden="true">
                  {o.kind === "example" ? <CategoryIcon id={cat} size={15} /> : <MagnifyingGlass size={15} />}
                </span>
                <span className="ac-text">
                  {o.kind === "suggest" ? <Highlight text={o.text} typed={query} /> : o.text}
                </span>
                {/* Mouse shortcut to edit before searching; keyboard users get the same with Tab. */}
                <span
                  className="ac-fill"
                  aria-hidden="true"
                  title="Edit this query"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setQuery(o.text);
                    setTyped(true);
                    inputRef.current?.focus();
                  }}
                >
                  <ArrowUpLeft size={14} />
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="composer-bar">
          <div className="seg" role="tablist" aria-label="Mode">
            {(["search", "scrape"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                className={mode === m ? "on" : ""}
                onClick={() => {
                  setMode(m);
                  setErr(null);
                  setOpen(false);
                  setOut(m === "search" ? sampleFor(cat) : null);
                }}
              >
                {m === "search" ? <MagnifyingGlass size={14} aria-hidden="true" /> : <Globe size={14} aria-hidden="true" />}
                {m === "search" ? "Search" : "Scrape"}
              </button>
            ))}
          </div>
          <span className="spacer" />
          {mode === "search" && <span className="composer-hint">{catDef.label}</span>}
          <button className="run" type="submit" disabled={busy} aria-label={mode === "search" ? "Search" : "Scrape"}>
            {busy ? <span className="spin" /> : <ArrowRight size={17} weight="bold" aria-hidden="true" />}
          </button>
        </div>
      </form>

      {mode === "search" && (
        <div className="chips" role="radiogroup" aria-label="Category">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={cat === c.id}
              className={cat === c.id ? "chip on" : "chip"}
              onClick={() => pickCat(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {(out || err || busy) && (
        <div className="output" aria-live="polite">
          <div className="output-head">
            <span>{busy ? "Running…" : err ? "Error" : out?.summary}</span>
            {out && !busy && !err && (
              <span className="muted">
                {(out.latencyMs / 1000).toFixed(1)}s{out.sample ? " · sample" : ""}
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
          ) : view === "json" ? (
            <pre className="output-pre">{JSON.stringify(out?.raw, null, 2).slice(0, 3000)}</pre>
          ) : out ? (
            <div className="print-slot" key={printKey}>
              <ResultObject
                category={mode === "scrape" ? "general" : cat}
                query={mode === "scrape" ? url : query}
                cards={out.cards}
                markdown={out.markdown}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
