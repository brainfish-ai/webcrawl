"use client";

import { Check, Copy } from "@phosphor-icons/react/dist/ssr";
import { useState, type ReactNode } from "react";
import { AppFigure } from "./AppFigures";
import { CodeView, LANGS, snippet, type Lang } from "./CodeView";
import { JsonView } from "./JsonView";
import type { Json } from "./types";
import type { RunState } from "./useRun";

type Tab = "result" | "json" | "code";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {done ? "Copied" : label}
    </button>
  );
}

/**
 * Right-hand panel for every tool: a readable result, the raw JSON, and the same
 * request as curl. Idle, busy and error states share one isometric tray figure.
 */
export default function ResultPanel({
  state,
  endpoint,
  body,
  idle,
  trace,
  busy,
  children,
}: {
  state: RunState;
  endpoint: string;
  body: Json;
  idle: { title: string; text: string };
  /** Run trace shown above the result while running, on success and on failure. */
  trace?: ReactNode;
  /** Replaces the default tray figure while the request runs. */
  busy?: ReactNode;
  /** Readable view of a successful response. */
  children?: (data: Json) => ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("result");
  const [lang, setLang] = useState<Lang>("curl");
  const code = snippet(lang, endpoint, body);
  const data = state.status === "done" ? state.data : state.status === "error" ? state.data : undefined;
  const json = data ? JSON.stringify(data, null, 2) : "";

  return (
    <section className="card result" aria-label="Result" aria-busy={state.status === "busy"}>
      <div className="result-bar">
        <div className="tabs" role="tablist" aria-label="Result view">
          {(
            [
              ["result", "Result"],
              ["json", "JSON"],
              ["code", "Code"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="result-meta" aria-live="polite">
          {state.status === "done" && (
            <>
              <span className="pill pill-ok">
                <span className="dot" />
                Done in {state.ms.toLocaleString("en")} ms
              </span>
              {state.cached && <span className="pill">From cache</span>}
              {state.credits !== undefined && (
                <span className="pill pill-violet">
                  {state.credits} {state.credits === 1 ? "credit" : "credits"}
                </span>
              )}
            </>
          )}
          {state.status === "error" && (
            <span className="pill pill-bad">
              <span className="dot" />
              Failed
            </span>
          )}
          {tab === "json" && json && <CopyButton text={json} />}
          {tab === "code" && <CopyButton text={code} />}
        </div>
      </div>

      <div className="result-body">
        {tab === "code" ? (
          <div className="cv-wrap">
            <div className="cv-langs" role="group" aria-label="Language">
              {LANGS.map(([id, label]) => (
                <button key={id} type="button" className="cv-lang" aria-pressed={lang === id} onClick={() => setLang(id)}>
                  {label}
                </button>
              ))}
            </div>
            <CodeView code={code} lang={lang} />
          </div>
        ) : tab === "json" ? (
          json ? (
            <JsonView value={data} />
          ) : (
            <Empty state={state} idle={{ title: "No response yet", text: "Run the request to see the raw JSON here." }} />
          )
        ) : trace && state.status !== "idle" ? (
          <>
            {trace}
            {state.status === "done" && children ? (
              children(state.data)
            ) : state.status === "error" ? (
              <p className="trace-fail" role="alert">
                {state.message}
              </p>
            ) : null}
          </>
        ) : state.status === "busy" && busy ? (
          busy
        ) : state.status === "done" && children ? (
          children(state.data)
        ) : state.status === "done" ? (
          <JsonView value={data} />
        ) : (
          <Empty state={state} idle={idle} />
        )}
      </div>
    </section>
  );
}

function Empty({ state, idle }: { state: RunState; idle: { title: string; text: string } }) {
  const s = state.status === "done" ? "idle" : state.status;
  return (
    <div className="empty" data-state={s}>
      <div className="empty-art">
        <AppFigure name="tray" />
      </div>
      {s === "busy" ? (
        <>
          <h3>Working on it</h3>
          <p>Most requests finish in a few seconds. Sites that block bots can take longer.</p>
        </>
      ) : s === "error" && state.status === "error" ? (
        <>
          <h3>That didn&apos;t work</h3>
          <p>{state.message}</p>
        </>
      ) : (
        <>
          <h3>{idle.title}</h3>
          <p>{idle.text}</p>
        </>
      )}
    </div>
  );
}
