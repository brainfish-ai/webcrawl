"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { box, fit, P, path, ringAt, rrect, type Pt, type Solid } from "../_landing/iso";

// Isometric "slicer" shown while a file is parsed. The source object on the left changes with
// the file kind (a stack of pages, an equalizer of sound, a deck of video frames, a grid of
// cells); clean markdown sheets settle into a stack on the right, joined by a moving beam.
// Geometry is computed once at module load; motion is CSS only and stops under reduced motion.

export type ParseKind = "doc" | "audio" | "video" | "data";
/** Every loader scene: the four parse kinds plus one per run view that waits on a single response. */
export type LoaderKind = ParseKind | "search" | "scrape" | "monitor";

type Piece = { solid?: Solid; extra?: string; beam?: string; cls: string; style?: CSSProperties };
type Scene = { pieces: Piece[]; viewBox: string };

const line = (a: [number, number, number], b: [number, number, number]) => path([P(...a), P(...b)]);
const v = (o: Record<string, string | number>) => o as CSSProperties;

/** Markdown sheets on the right: thin plates with text lines, dropping in one by one. */
function sheets(): Piece[] {
  const out: Piece[] = [];
  for (let k = 0; k < 4; k++) {
    const z = k * 5 + 1.5;
    const w = [26, 20, 28, 16][k];
    out.push({
      solid: box(72, 6, 108, 42, k * 5, z, 3),
      extra: [line([78, 13, z], [78 + w, 13, z]), line([78, 19, z], [78 + w - 8, 19, z]), line([78, 25, z], [78 + w - 3, 25, z])].join(""),
      cls: `pl-sheet pl-sheet-${k}${k === 3 ? " is-hi" : ""}`,
    });
  }
  return out;
}

function beam(from: [number, number, number]): Piece {
  return { beam: line(from, [90, 24, 4]), cls: "pl-beam" };
}

/** Ranked results on the right: bars, longest first, rising into place in rank order. */
function ranks(): Piece[] {
  const L = [36, 28, 21, 14];
  return L.map((len, k) => ({
    solid: box(72, 4 + k * 11, 72 + len, 4 + k * 11 + 8, 0, 6 - k * 1.2, 2),
    cls: `pl-rank${k === 0 ? " is-hi" : ""}`,
    style: v({ "--k": k }),
  }));
}

const SOURCES: Record<LoaderKind, () => Piece[]> = {
  /** A stack of pages with a scanning plane travelling up through it. */
  doc: () => {
    const out: Piece[] = [];
    for (let k = 0; k < 6; k++) out.push({ solid: box(0, 0, 36, 44, k * 4, k * 4 + 2.5, 4), cls: "pl-page", style: v({ "--k": k }) });
    out.push(beam([18, 22, 22.5]));
    out.push({ beam: path(ringAt(rrect(-4, -4, 40, 48, 6), 0), true), cls: "pl-scan" });
    return out;
  },
  /** Seven columns of sound, built from cubes that rise and fall like a level meter. */
  audio: () => {
    const out: Piece[] = [];
    for (let c = 0; c < 7; c++) {
      const x = c * 7;
      for (let j = 0; j < 6; j++)
        out.push({
          solid: box(x, 14, x + 5, 24, j * 5, j * 5 + 4, 1),
          cls: `pl-vox pl-vox-${j}${c === 3 ? " is-hi" : ""}`,
          style: v({ "--c": c }),
        });
    }
    out.push(beam([24, 19, 2]));
    return out;
  },
  /** A deck of frames; the top one carries a play mark and a sweeping playhead. */
  video: () => {
    const out: Piece[] = [];
    for (let k = 0; k < 3; k++) out.push({ solid: box(0, 4, 46, 36, k * 7, k * 7 + 2, 3), cls: `pl-frame${k === 2 ? " pl-frame-top" : ""}`, style: v({ "--k": k }) });
    const zt = 16;
    out.push({ beam: path([P(17, 14, zt), P(17, 26, zt), P(29, 20, zt)], true), cls: "pl-play" });
    out.push({ beam: line([2, 6, zt], [2, 34, zt]), cls: "pl-playhead" });
    out.push(beam([23, 20, zt]));
    return out;
  },
  /** A grid of cells read one after another. */
  data: () => {
    const out: Piece[] = [];
    const H = [3, 6, 2, 5, 4, 2, 7, 3, 5, 3, 4, 6, 2, 5, 3, 4];
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const k = y * 4 + x;
        out.push({ solid: box(x * 11, y * 11, x * 11 + 9, y * 11 + 9, 0, H[k], 2), cls: "pl-cell", style: v({ "--k": k }) });
      }
    out.push(beam([22, 22, 8]));
    return out;
  },
  /** A small city of pages from many sites; a lens hops between them picking the best. */
  search: () => {
    const out: Piece[] = [];
    const H = [8, 4, 11, 5, 14, 6, 3, 9, 7];
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 3; x++) {
        const k = y * 3 + x;
        out.push({ solid: box(x * 15, y * 15, x * 15 + 11, y * 15 + 11, 0, H[k], 2.5), cls: "pl-site", style: v({ "--k": k }) });
      }
    out.push({ beam: path(ringAt(rrect(-2, -2, 13, 13, 4), 0), true), cls: "pl-lens" });
    out.push(beam([22, 22, 14]));
    return out;
  },
  /** A browser window with its layout blocks; a read line moves down the page. */
  scrape: () => {
    const out: Piece[] = [];
    const zt = 3;
    out.push({
      solid: box(0, 0, 46, 42, 0, zt, 3),
      extra: [line([0, 8, zt], [46, 8, zt]), ...[4, 8, 12].map((x) => path(ringAt(rrect(1.5, x - 1.2, 4, x + 1.2, 1.2, 2), zt), true))].join(""),
      cls: "pl-window",
    });
    out.push({ solid: box(6, 12, 40, 18, zt, zt + 3, 1.5), cls: "pl-block", style: v({ "--k": 0 }) });
    out.push({ solid: box(6, 21, 20, 37, zt, zt + 6, 1.5), cls: "pl-block", style: v({ "--k": 1 }) });
    for (let r = 0; r < 4; r++)
      out.push({ solid: box(24, 21 + r * 4.4, 40 - (r % 2) * 5, 23.5 + r * 4.4, zt, zt + 1.5, 0.8), cls: "pl-block", style: v({ "--k": 2 + r }) });
    out.push({ beam: line([-3, 10, zt + 7], [49, 10, zt + 7]), cls: "pl-readline" });
    out.push(beam([23, 21, zt + 6]));
    return out;
  },
  /** One page with a pulse radiating from it: each ring is a check on schedule. */
  monitor: () => {
    const out: Piece[] = [];
    for (let k = 0; k < 3; k++) out.push({ beam: path(ringAt(rrect(-6, -6, 46, 46, 14, 6), 0), true), cls: "pl-ping", style: v({ "--k": k }) });
    const zt = 8;
    out.push({
      solid: box(8, 8, 32, 32, 0, zt, 3),
      extra: [line([12, 14, zt], [28, 14, zt]), line([12, 19, zt], [24, 19, zt]), line([12, 24, zt], [27, 24, zt])].join(""),
      cls: "pl-watched is-hi",
    });
    out.push(beam([20, 20, zt]));
    return out;
  },
};

/** What lands on the right: ranked bars for search, markdown sheets for everything else. */
const OUTPUT: Partial<Record<LoaderKind, () => Piece[]>> = { search: ranks };

const SCENES: Record<LoaderKind, Scene> = Object.fromEntries(
  (Object.keys(SOURCES) as LoaderKind[]).map((kind) => {
    const pieces = [...SOURCES[kind](), ...(OUTPUT[kind] ?? sheets)()];
    const pts: Pt[] = pieces.flatMap((p) => p.solid?.pts ?? []);
    // Room for the scan plane and dropping sheets at their highest pose.
    pts.push(P(-4, -4, 30), P(40, 48, 0), P(108, 42, 0));
    return [kind, { pieces, viewBox: fit(pts, 6, 12) }];
  }),
) as Record<LoaderKind, Scene>;

const PHASES: Record<LoaderKind, Array<[number, string]>> = {
  search: [[0, "Asking search engines"], [1.5, "Fetching the top pages"], [4, "Ranking by relevance"], [8, "Pulling out the answers"]],
  scrape: [[0, "Fetching the page"], [1.2, "Opening a browser if it needs one"], [3.5, "Clearing out the clutter"], [6, "Writing markdown"]],
  monitor: [[0, "Fetching the page"], [1.5, "Taking a snapshot"], [3.5, "Comparing with the last check"], [6, "Scheduling the next check"]],
  doc: [[0, "Fetching the file"], [1.5, "Reading the pages"], [4, "Finding headings and tables"], [9, "Writing markdown"]],
  data: [[0, "Fetching the file"], [1.2, "Reading rows and fields"], [3.5, "Shaping it into tables"], [8, "Writing markdown"]],
  audio: [[0, "Downloading the audio"], [2, "Listening"], [5, "Transcribing speech"], [14, "Adding timestamps"]],
  video: [[0, "Downloading the video"], [3, "Pulling out the soundtrack"], [6, "Transcribing speech"], [16, "Adding timestamps"]],
};

const HINT: Record<LoaderKind, string> = {
  search: "Searches that read more pages take a little longer.",
  scrape: "Pages behind bot checks take a few seconds more.",
  monitor: "Later checks run on schedule in the background.",
  doc: "Long PDFs and scans take a little longer.",
  data: "Data files usually finish in a second or two.",
  audio: "Transcription runs at many times real speed.",
  video: "Longer videos take longer to transcribe.",
};

/** Guess what a URL points at so the loader and cost hint match before the server answers. */
export function kindOfUrl(url: string): ParseKind {
  const u = url.trim().toLowerCase();
  if (/(youtube\.com\/(watch|shorts|embed)|youtu\.be\/)/.test(u)) return "video";
  const ext = /\.([a-z0-9]{2,5})(?:[?#]|$)/.exec(u.replace(/^https?:\/\/[^/]+/, ""))?.[1] ?? "";
  if (["mp3", "wav", "m4a", "ogg", "oga", "flac", "opus", "aac"].includes(ext)) return "audio";
  if (["mp4", "m4v", "mov", "webm", "mkv", "ogv"].includes(ext)) return "video";
  if (["json", "xml", "csv", "tsv", "txt", "xlsx", "rss"].includes(ext)) return "data";
  return "doc";
}

export function ParseLoader({ kind }: { kind: LoaderKind }) {
  const scene = SCENES[kind];
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = setInterval(() => setSecs((performance.now() - t0) / 1000), 250);
    return () => clearInterval(id);
  }, [kind]);
  const phases = PHASES[kind];
  const at = phases.reduce((n, [t], i) => (secs >= t ? i : n), 0);

  return (
    <div className="empty pl" data-kind={kind}>
      <div className="pl-art">
        <svg viewBox={scene.viewBox} className="iso" aria-hidden="true" focusable="false">
          {scene.pieces.map((p, i) => (
            <g key={i} className={`pl-part ${p.cls}`} style={p.style}>
              {p.beam && <path d={p.beam} className="iso-beam" />}
              {p.solid && <path d={p.solid.sil} className="iso-sil" />}
              {p.solid && <path d={p.solid.crease} className="iso-crease" />}
              {p.extra && <path d={p.extra} className="iso-crease" />}
            </g>
          ))}
        </svg>
      </div>
      <h3 aria-live="polite">{phases[at][1]}</h3>
      <ol className="pl-steps" aria-hidden="true">
        {phases.map(([, label], i) => (
          <li key={label} data-on={i <= at || undefined} />
        ))}
      </ol>
      <p>
        {Math.floor(secs)} s so far. {HINT[kind]}
      </p>
    </div>
  );
}
