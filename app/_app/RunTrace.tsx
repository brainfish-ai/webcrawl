"use client";

import { useEffect, useState, type ComponentType } from "react";
import {
  ArrowsVertical,
  Browser,
  Code,
  Coins,
  Cursor,
  CursorClick,
  DownloadSimple,
  FileText,
  Globe,
  Hourglass,
  Keyboard,
  ListChecks,
  MapTrifold,
  Scan,
  TextT,
  Timer,
  Waveform,
} from "@phosphor-icons/react/dist/ssr";
import { summarizeSpans, type Span, type SpanKind } from "../../src/interact/spans";
import type { TraceState } from "./useTraceRun";

const fmtMs = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`);

const STATUS_TEXT: Record<Span["status"], string> = {
  running: "Running",
  ok: "Done",
  failed: "Failed",
  skipped: "Not run",
};

type Icon = ComponentType<{ className?: string; size?: number; weight?: "bold"; "aria-hidden"?: boolean | "true" }>;

const KIND_ICON: Record<SpanKind, Icon> = {
  setup: Browser,
  open: Globe,
  action: Cursor,
  read: FileText,
  map: MapTrifold,
  page: FileText,
  charge: Coins,
  fetch: DownloadSimple,
  ocr: Scan,
  transcribe: Waveform,
};

/** Action spans carry their verb as the first word of the label ("Click", "Fill", "Wait 300ms"). */
const ACTION_ICON: Record<string, Icon> = {
  click: CursorClick,
  hover: Cursor,
  fill: TextT,
  type: Keyboard,
  press: Keyboard,
  select: ListChecks,
  scroll: ArrowsVertical,
  wait: Timer,
  extract: Code,
  run: Code,
};

function iconFor(s: Span): Icon {
  if (s.kind !== "action") return KIND_ICON[s.kind];
  const verb = s.label.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  return ACTION_ICON[verb] ?? (s.label.toLowerCase().includes("wait") ? Hourglass : KIND_ICON.action);
}

/**
 * Trace of an interact or crawl run: a stats row, then one timeline bar per
 * span placed by its start time and length. Running spans grow live.
 */
export function RunTrace({ trace, unit }: { trace: TraceState; unit: { kind: SpanKind; one: string; many: string } }) {
  const { spans, live, startedAt } = trace;
  const [now, setNow] = useState(() => Date.now());
  const anyRunning = live && spans.some((s) => s.status === "running");

  useEffect(() => {
    if (!anyRunning) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [anyRunning]);

  if (!spans.length) {
    return live ? (
      <div className="trace trace-wait" aria-live="polite">
        <span className="spin" aria-hidden="true" /> Starting the run
      </div>
    ) : null;
  }

  const clock = startedAt ? now - startedAt : 0;
  const endOf = (s: Span) => s.startMs + (s.status === "running" ? Math.max(0, clock - s.startMs) : (s.durationMs ?? 0));
  const total = Math.max(1, ...spans.map(endOf), live ? clock : 0);
  const all = summarizeSpans(spans);
  const units = summarizeSpans(spans, unit.kind);
  const failed = spans.find((s) => s.status === "failed");

  const stats: Array<[string, string, string?]> = [
    ["Duration", fmtMs(total)],
    [units.total === 1 ? unit.one : unit.many, `${units.ok}/${units.total}`],
    ["Failed", String(all.failed), all.failed ? "bad" : undefined],
    ["Not run", String(all.skipped), all.skipped ? "warn" : undefined],
  ];

  return (
    <div className="trace" aria-label="Run trace">
      <dl className="trace-stats">
        {stats.map(([label, value, tone]) => (
          <div key={label} className={tone ? `trace-stat ${tone}` : "trace-stat"}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {failed?.error && (
        <p className="trace-error" role="alert">
          <strong>{failed.label}</strong> failed: {failed.error}
        </p>
      )}

      <div className="trace-axis" aria-hidden="true">
        <span />
        <div>
          <span>0</span>
          <span>{fmtMs(total / 2)}</span>
          <span>{fmtMs(total)}</span>
        </div>
        <span />
      </div>

      <ol className="trace-rows">
        {spans.map((s) => {
          const end = endOf(s);
          const left = s.status === "skipped" ? 100 : (s.startMs / total) * 100;
          const Glyph = iconFor(s);
          const width = s.status === "skipped" ? 0 : Math.max(0.6, ((end - s.startMs) / total) * 100);
          return (
            <li key={s.id} className={`trace-row ${s.status}`}>
              <div className="trace-name">
                {s.status === "running" ? (
                  <span className="trace-dot" aria-hidden="true" />
                ) : (
                  <Glyph className="trace-icon" size={16} weight="bold" aria-hidden="true" />
                )}
                <span className="trace-label">{s.label}</span>
                {s.detail && <span className="trace-detail">{s.detail}</span>}
              </div>
              <div className="trace-track">
                {s.status === "skipped" ? (
                  <span className="trace-skip">Not run</span>
                ) : (
                  <span className="trace-bar" style={{ left: `${Math.min(left, 99.4)}%`, width: `${Math.min(width, 100 - Math.min(left, 99.4))}%` }} />
                )}
              </div>
              <span className="trace-ms">
                <span className="sr-only">{STATUS_TEXT[s.status]}, </span>
                {s.status === "skipped" ? "—" : fmtMs(end - s.startMs)}
              </span>
              {s.status === "failed" && s.error && <span className="sr-only">{s.error}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
