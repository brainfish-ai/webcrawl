import type { CSSProperties } from "react";
import { box, fit, P, path, type Pt, type Solid } from "./iso";

// Linear-style isometric hairline figures. Paths are computed once at module load.
// One bright stroke at rest (the .is-hi part); hover lifts parts with a distance stagger.

export type Part = {
  solid: Solid;
  hi?: boolean;
  /** Hover offset in screen units (negative = up). */
  lift?: number;
  /** Stagger index (distance from the touched part). */
  i?: number;
  /** Extra dim lines drawn on top of the part. */
  extra?: string;
  /** Dashed guide drawn before the part's silhouette. */
  guide?: string;
  depth: number;
  /** Connector line to the search bar. */
  beam?: boolean;
  /** Part of the lifted answer (reacts to search state). */
  answer?: boolean;
};

export type Fig = { parts: Part[]; viewBox: string };

export function build(parts: Part[], pad = 8, lift = 0, flushBottom = false): Fig {
  const sorted = [...parts].sort((a, b) => a.depth - b.depth);
  const pts: Pt[] = sorted.flatMap((p) => p.solid.pts);
  let viewBox = fit(pts, pad, lift);
  if (flushBottom) {
    // Remove bottom padding so the beam touches the element below the SVG.
    const [x, y, w, h] = viewBox.split(" ").map(Number);
    viewBox = `${x} ${y} ${w} ${h - pad}`;
  }
  return { parts: sorted, viewBox };
}

/* ---------- Hero: a field of pages, one lifted out as clean data ---------- */

const HERO: Fig = (() => {
  const parts: Part[] = [];
  const N = 5;
  const T = 30; // tile size
  const G = 10; // gap
  const src = [3, 3];
  // deterministic uneven heights
  const H = [
    [6, 12, 4, 9, 5],
    [10, 5, 14, 6, 11],
    [4, 13, 7, 10, 6],
    [12, 6, 9, 3, 8],
    [5, 10, 4, 12, 7],
  ];
  for (let gx = 0; gx < N; gx++) {
    for (let gy = 0; gy < N; gy++) {
      const x0 = gx * (T + G);
      const y0 = gy * (T + G);
      const isSrc = gx === src[0] && gy === src[1];
      const h = isSrc ? 2 : H[gx][gy];
      const d = Math.max(Math.abs(gx - src[0]), Math.abs(gy - src[1]));
      parts.push({
        solid: box(x0, y0, x0 + T, y0 + T, 0, h, 4),
        lift: isSrc ? 0 : Math.max(0, 5 - d) * 1.2,
        i: d,
        depth: gx + gy + h / 100,
      });
    }
  }
  // The answer plate floats above the source tile.
  const cx = src[0] * (T + G) + T / 2;
  const cy = src[1] * (T + G) + T / 2;
  const w = 92, dpt = 68, z0 = 92, z1 = 97;
  const px0 = cx - w / 2, px1 = cx + w / 2, py0 = cy - dpt / 2, py1 = cy + dpt / 2;
  const guide = [
    [cx - T / 2 + 4, cy + T / 2 - 4],
    [cx + T / 2 - 4, cy + T / 2 - 4],
    [cx + T / 2 - 4, cy - T / 2 + 4],
  ]
    .map(([x, y]) => path([P(x, y, 2), P(x, y, z0)]))
    .join("");
  // Beam: from the source tile straight down (screen space) to the search bar under the figure.
  // Painted first so the tiles in front hide it honestly.
  const src0 = P(cx, cy, 0);
  const bottom = P(N * (T + G), N * (T + G), 0)[1] + 34;
  const beamEnd: Pt = [src0[0], bottom];
  parts.push({
    solid: { sil: "", crease: "", pts: [beamEnd] },
    guide: path([src0, beamEnd]),
    beam: true,
    depth: -1,
  });
  const plate = box(px0, py0, px1, py1, z0, z1, 8);
  parts.push({ solid: plate, hi: true, lift: -12, i: 0, guide, depth: 100, answer: true });
  // Rows of extracted data on the plate.
  const rows = [0.86, 0.62, 0.74, 0.48];
  rows.forEach((len, k) => {
    const ry0 = py0 + 10 + k * 13;
    const rx0 = px0 + 10;
    const rx1 = rx0 + (w - 20) * len;
    parts.push({
      solid: box(rx0, ry0, rx1, ry0 + 6, z1, z1 + 3, 2.5),
      lift: -12,
      i: 0,
      depth: 101 + k,
      answer: true,
    });
  });
  return build(parts, 10, 14, true);
})();

/* ---------- FIG 0.1 Search: a ranked stack, the best result pulled out ---------- */

const SEARCH: Fig = (() => {
  const parts: Part[] = [];
  const n = 6;
  for (let k = 0; k < n; k++) {
    const z = k * 9;
    const top = k === n - 1;
    const dx = top ? 22 : 0;
    parts.push({
      solid: box(dx, 0, dx + 76, 76, z, z + 4, 7),
      hi: top,
      lift: top ? -16 : -k * 2.2,
      i: n - 1 - k,
      depth: k,
    });
  }
  return build(parts, 8, 18);
})();

/* ---------- FIG 0.2 Scrape: a page block, its content lifted out as one clean sheet ---------- */

const SCRAPE: Fig = (() => {
  const parts: Part[] = [];
  parts.push({ solid: box(0, 0, 80, 80, 0, 30, 8), i: 1, lift: 2, depth: 0 });
  // inset tray on top of the block
  parts.push({ solid: box(10, 10, 70, 70, 30, 31, 5), i: 1, lift: 2, depth: 1 });
  const sheet = box(10, 10, 70, 70, 54, 57, 5);
  const lines = [0, 1, 2, 3]
    .map((k) => {
      const y = 22 + k * 11;
      const len = [44, 32, 40, 24][k];
      return path([P(18, y, 57), P(18 + len, y, 57)]);
    })
    .join("");
  parts.push({
    solid: sheet,
    hi: true,
    lift: -14,
    i: 0,
    extra: lines,
    guide: [
      [70, 70],
      [10, 70],
      [70, 10],
    ]
      .map(([x, y]) => path([P(x, y, 31), P(x, y, 54)]))
      .join(""),
    depth: 2,
  });
  return build(parts, 8, 16);
})();

/* ---------- FIG 0.3 Map: a site as connected blocks, one highlighted ---------- */

const MAP: Fig = (() => {
  const parts: Part[] = [];
  const S = 36, G = 8;
  const cells: Array<[number, number, number, boolean?]> = [
    [1, 0, 34],
    [0, 1, 26],
    [1, 1, 18, true],
    [2, 1, 30],
    [1, 2, 22],
    [2, 2, 12],
  ];
  for (const [gx, gy, h, hi] of cells) {
    const x0 = gx * (S + G), y0 = gy * (S + G);
    const d = Math.abs(gx - 1) + Math.abs(gy - 1);
    parts.push({
      solid: box(x0, y0, x0 + S, y0 + S, 0, h, 6),
      hi,
      lift: hi ? -14 : -(3 - d) * 3,
      i: d,
      depth: gx + gy + h / 100,
    });
  }
  return build(parts, 8, 16);
})();

/* ---------- FIG 0.4 Crawl: pages in a row, page after page ---------- */

const CRAWL: Fig = (() => {
  const parts: Part[] = [];
  const n = 9;
  for (let k = 0; k < n; k++) {
    const x0 = k * 11;
    const h = 72 - k * 6;
    parts.push({
      solid: box(x0, 0, x0 + 3, 62, 0, h, 1.4),
      hi: k === 0,
      lift: -Math.max(0, 10 - k * 1.1),
      i: k,
      depth: -k,
    });
  }
  // the base rail
  parts.push({ solid: box(-6, -6, n * 11 + 4, 68, -4, 0, 6), i: n, depth: -100 });
  return build(parts, 8, 12);
})();

export function Figure({ fig, className }: { fig: Fig; className?: string }) {
  return (
    <svg viewBox={fig.viewBox} className={`iso ${className ?? ""}`} aria-hidden="true" focusable="false">
      {fig.parts.map((p, k) => (
        <g
          key={k}
          className={`iso-part${p.hi ? " is-hi" : ""}${p.answer ? " is-answer" : ""}${p.beam ? " is-beam" : ""}`}
          style={{ "--i": p.i ?? 0, "--lift": `${p.lift ?? 0}px` } as CSSProperties}
        >
          {p.guide && <path d={p.guide} className={p.beam ? "iso-beam" : "iso-guide"} />}
          {p.solid.sil && <path d={p.solid.sil} className="iso-sil" />}
          {p.solid.crease && <path d={p.solid.crease} className="iso-crease" />}
          {p.extra && <path d={p.extra} className="iso-crease" />}
        </g>
      ))}
    </svg>
  );
}

export function HeroFigure() {
  return <Figure fig={HERO} className="iso-hero" />;
}

export const FEATURE_FIGS = { search: SEARCH, scrape: SCRAPE, map: MAP, crawl: CRAWL } as const;

export function FeatureFigure({ name }: { name: keyof typeof FEATURE_FIGS }) {
  return <Figure fig={FEATURE_FIGS[name]} />;
}
