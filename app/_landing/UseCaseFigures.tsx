import type { CSSProperties } from "react";
import { build, Figure, type Fig, type Part } from "./Figures";
import { box, frontArc, hull, P, path, ringAt, rrect, type Pt, type Solid } from "./iso";

// One isometric hairline figure per use case. Each says one idea with geometry:
// one bright part at rest (the answer your agent gets back), everything else in two quiet tones.
// Paths are computed once at module load.

/** Paint order: centre of the footprint, nearer (larger x + y) paints later. */
const depthOf = (x0: number, y0: number, x1: number, y1: number, z = 0) => (x0 + x1 + y0 + y1) / 2 + z / 100;

/** A dashed 3D polyline. */
const line3 = (pts: Array<[number, number, number]>) => path(pts.map(([x, y, z]) => P(x, y, z)));

/** A parabolic arc from a to b that rises `h` at its middle. */
function arc(a: [number, number, number], b: [number, number, number], h: number, n = 24) {
  const pts: Array<[number, number, number]> = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    pts.push([
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t + h * Math.sin(Math.PI * t),
    ]);
  }
  return line3(pts);
}

/** Text lines drawn on a plate's top face, running along x. */
function textLines(x0: number, y0: number, z: number, lens: number[], gap = 8) {
  return lens.map((len, k) => line3([[x0, y0 + k * gap, z], [x0 + len, y0 + k * gap, z]])).join("");
}

/** A house: walls to z1, then a gable roof with its ridge along y at zr. */
function house(x0: number, y0: number, x1: number, y1: number, z1: number, zr: number): Solid {
  const ring = rrect(x0, y0, x1, y1, 1.5, 2);
  const base = ringAt(ring, 0);
  const eave = ringAt(ring, z1);
  const mx = (x0 + x1) / 2;
  const ridge: Pt[] = [P(mx, y0, zr), P(mx, y1, zr)];
  const pts = base.concat(eave, ridge);
  const front = path(ringAt(frontArc(x0, y0, x1, y1, 1.5, 2), z1));
  const roof = path([P(x0, y1, z1), P(mx, y1, zr), P(x1, y1, z1)]) + path(ridge) + path([P(x1, y0, z1), P(mx, y0, zr)]);
  return { sil: path(hull(pts), true), crease: front + roof, pts };
}


type Spec = { parts: Part[]; pad: number; lift: number };
const spec = (parts: Part[], pad = 8, lift = 0): Spec => ({ parts, pad, lift });

/** A figure plus where its beam leaves the SVG, so the page can put a socket under it. */
export type BeamFig = Fig & { beamX: number; aspect: number };

/**
 * Same figure with a beam: a dashed line from the bright part straight down (screen space)
 * to the bottom edge of the SVG, where the search bar sits. Painted first, so nearer solids hide it.
 */
function withBeam({ parts, pad, lift }: Spec): BeamFig {
  const hiPts = parts.filter((p) => p.hi).flatMap((p) => p.solid.pts);
  const allPts = parts.flatMap((p) => p.solid.pts);
  const xs = hiPts.map((q) => q[0]);
  const ys = hiPts.map((q) => q[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const bottom = Math.max(...allPts.map((q) => q[1])) + 14;
  const end: Pt = [cx, bottom];
  const beam: Part = { solid: { sil: "", crease: "", pts: [end] }, guide: path([[cx, cy], end]), beam: true, depth: -1e6 };
  const fig = build([beam, ...parts], pad, lift, true);
  const [vx, , vw, vh] = fig.viewBox.split(" ").map(Number);
  return { ...fig, beamX: (cx - vx) / vw, aspect: vw / vh };
}

/* ---------- Price comparison: a row of prices, the lowest one lifted out ---------- */

const PRICE: Spec = (() => {
  const parts: Part[] = [];
  const H = [46, 38, 56, 22, 42, 60];
  const W = 14, G = 7;
  const best = H.indexOf(Math.min(...H));
  parts.push({ solid: box(-8, -8, H.length * (W + G) + 1, W + 8, -4, 0, 6), i: 4, depth: -100 });
  H.forEach((h, k) => {
    const x0 = k * (W + G);
    const hi = k === best;
    parts.push({
      solid: box(x0, 0, x0 + W, W, 0, h, 3),
      hi,
      lift: hi ? -16 : -Math.max(0, 4 - Math.abs(k - best)) * 1.5,
      i: Math.abs(k - best),
      depth: depthOf(x0, 0, x0 + W, W),
    });
  });
  return spec(parts, 8, 18);
})();

/* ---------- Flight search: two airports, a route, the fare floating on it ---------- */

const FLIGHT: Spec = (() => {
  const parts: Part[] = [];
  const a: [number, number, number] = [14, 12, 34];
  const b: [number, number, number] = [110, 12, 20];
  parts.push({ solid: box(0, 0, 124, 24, -4, 0, 6), i: 3, depth: -100 });
  parts.push({ solid: box(6, 4, 22, 20, 0, 34, 4), i: 2, lift: -3, depth: 0 });
  parts.push({ solid: box(102, 4, 118, 20, 0, 20, 4), i: 2, lift: -3, depth: 1 });
  const mid = (a[2] + b[2]) / 2 + 42;
  parts.push({
    solid: box(50, 3, 74, 21, mid - 2, mid + 1, 3),
    hi: true,
    lift: -12,
    i: 0,
    guide: arc(a, b, 42),
    extra: textLines(54, 8, mid + 1, [12, 8], 7),
    depth: 2,
  });
  return spec(parts, 8, 16);
})();

/* ---------- Hotel search: a building, one floor pulled out like a drawer ---------- */

const HOTEL: Spec = (() => {
  const parts: Part[] = [];
  const floors = 6, pulled = 3;
  for (let k = 0; k < floors; k++) {
    const z = k * 11;
    const dx = k === pulled ? 26 : 0;
    parts.push({
      solid: box(dx, 0, dx + 60, 44, z, z + 9, 5),
      hi: k === pulled,
      lift: k === pulled ? -10 : -Math.abs(k - pulled) * 1.5,
      i: Math.abs(k - pulled),
      extra: k === pulled ? textLines(dx + 34, 10, z + 9, [16, 10, 13], 8) : undefined,
      depth: k,
    });
  }
  parts.push({ solid: box(4, 4, 56, 40, floors * 11, floors * 11 + 2, 4), i: 3, lift: -3, depth: floors });
  return spec(parts, 8, 14);
})();

/* ---------- Property listings: a street of houses, one lifted ---------- */

const PROPERTY: Spec = (() => {
  const parts: Part[] = [];
  const S = 22, G = 14;
  const walls = [
    [14, 18, 12],
    [16, 12, 18],
  ];
  const pick = [1, 1];
  parts.push({ solid: box(-8, -8, 3 * (S + G) - G + 8, 2 * (S + G) - G + 8, -4, 0, 6), i: 3, depth: -100 });
  for (let gy = 0; gy < 2; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const x0 = gx * (S + G), y0 = gy * (S + G);
      const z1 = walls[gy][gx];
      const hi = gx === pick[0] && gy === pick[1];
      const d = Math.abs(gx - pick[0]) + Math.abs(gy - pick[1]);
      parts.push({
        solid: house(x0, y0, x0 + S, y0 + S, z1, z1 + 12),
        hi,
        lift: hi ? -14 : -Math.max(0, 3 - d) * 1.5,
        i: d,
        depth: depthOf(x0, y0, x0 + S, y0 + S),
      });
    }
  }
  return spec(parts, 8, 18);
})();

/* ---------- Local business: a neighbourhood, one place pinned ---------- */

const LOCAL: Spec = (() => {
  const parts: Part[] = [];
  parts.push({ solid: box(0, 0, 104, 104, -4, 0, 8), i: 4, depth: -100 });
  const blocks: Array<[number, number, number, number, number]> = [
    [8, 8, 32, 34, 10],
    [42, 6, 64, 24, 18],
    [72, 10, 96, 40, 8],
    [6, 64, 28, 96, 14],
    [70, 66, 96, 94, 20],
  ];
  for (const [x0, y0, x1, y1, h] of blocks) {
    parts.push({ solid: box(x0, y0, x1, y1, 0, h, 4), i: 2, lift: -2, depth: depthOf(x0, y0, x1, y1) });
  }
  const cx = 50, cy = 56;
  const d = depthOf(cx - 2, cy - 2, cx + 2, cy + 2);
  parts.push({ solid: box(cx - 2, cy - 2, cx + 2, cy + 2, 0, 30, 1.5), hi: true, lift: -12, i: 0, depth: d });
  parts.push({
    solid: box(cx - 9, cy - 9, cx + 9, cy + 9, 30, 42, 9),
    hi: true,
    lift: -12,
    i: 0,
    depth: d + 0.01,
  });
  return spec(parts, 8, 16);
})();

/* ---------- News monitoring: stacks from many sources, one story on top ---------- */

const NEWS: Spec = (() => {
  const parts: Part[] = [];
  const stacks = [0, 44, 88];
  const counts = [3, 4, 2];
  stacks.forEach((x0, s) => {
    for (let k = 0; k < counts[s]; k++) {
      const z = k * 5;
      parts.push({
        solid: box(x0, 0, x0 + 32, 40, z, z + 2, 3),
        i: 1 + Math.abs(s - 1),
        lift: -k * 1.5,
        depth: depthOf(x0, 0, x0 + 32, 40, z),
      });
    }
  });
  const z0 = 54;
  const guide = stacks
    .map((x0, s) => line3([[x0 + 16, 20, counts[s] * 5 - 3], [60, 20, z0]]))
    .join("");
  parts.push({
    solid: box(36, -4, 84, 44, z0, z0 + 3, 5),
    hi: true,
    lift: -12,
    i: 0,
    guide,
    extra: textLines(44, 6, z0 + 3, [30, 22, 26, 14], 8),
    depth: 1000,
  });
  return spec(parts, 8, 16);
})();

/* ---------- Research and citations: a shelf of papers, one pulled out, linked to its source ---------- */

const RESEARCH: Spec = (() => {
  const parts: Part[] = [];
  const H = [50, 42, 58, 46, 38, 54, 44];
  const W = 7, G = 4, pulled = 4, cited = 1;
  parts.push({ solid: box(-6, -6, H.length * (W + G) + 2, 46, -4, 0, 5), i: 4, depth: -100 });
  H.forEach((h, k) => {
    const x0 = k * (W + G);
    const dy = k === pulled ? 22 : 0;
    const hi = k === pulled;
    parts.push({
      solid: box(x0, dy, x0 + W, dy + 40, 0, h, 1.5),
      hi,
      lift: hi ? -12 : k === cited ? -8 : -1,
      i: Math.abs(k - pulled),
      guide: hi
        ? arc([cited * (W + G) + W / 2, 20, H[cited]], [x0 + W / 2, dy + 20, h], 26)
        : undefined,
      depth: depthOf(x0, dy, x0 + W, dy + 40),
    });
  });
  return spec(parts, 8, 30);
})();

/* ---------- Developer docs: a code block, the line you need raised ---------- */

const DOCS: Spec = (() => {
  const parts: Part[] = [];
  parts.push({ solid: box(0, 0, 104, 74, 0, 4, 6), i: 2, lift: -2, depth: 0 });
  const indent = [0, 8, 16, 16, 8, 0];
  const len = [40, 50, 30, 42, 26, 18];
  const hiRow = 3;
  indent.forEach((ind, k) => {
    const x0 = 10 + ind, y0 = 10 + k * 9;
    const hi = k === hiRow;
    parts.push({
      solid: box(x0, y0, x0 + len[k], y0 + 4.5, 4, hi ? 12 : 6, 2),
      hi,
      lift: hi ? -12 : -2,
      i: Math.abs(k - hiRow),
      depth: 1 + k,
    });
  });
  return spec(parts, 8, 16);
})();

/* ---------- Docs for RAG: one page split into clean, readable chunks ---------- */

const RAG: Spec = (() => {
  const parts: Part[] = [];
  const n = 4, gap = 15;
  for (let k = 0; k < n; k++) {
    const z = k * gap;
    const dx = [0, 6, 2, 9][k];
    const top = k === n - 1;
    parts.push({
      solid: box(dx, 0, dx + 64, 56, z, z + 3, 5),
      hi: top,
      lift: top ? -14 : -k * 3,
      i: n - 1 - k,
      extra: textLines(dx + 9, 10, z + 3, top ? [40, 30, 44, 22, 34] : [34, 26, 38], 8),
      depth: k,
    });
  }
  return spec(parts, 8, 18);
})();

/* ---------- Site maps: a site as a tree of pages, one leaf found ---------- */

const SITEMAP: Spec = (() => {
  const parts: Part[] = [];
  const S = 20;
  const nodes: Array<[number, number, number]> = [
    [48, 0, 24], // root
    [6, 44, 16],
    [48, 44, 20],
    [90, 44, 12],
    [6, 88, 10],
    [36, 88, 14],
    [64, 88, 8],
    [96, 88, 12],
  ];
  const edges: Array<[number, number]> = [
    [0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [2, 6], [3, 7],
  ];
  const leaf = 5;
  const c = (k: number): [number, number] => [nodes[k][0] + S / 2, nodes[k][1] + S / 2];
  parts.push({
    solid: { sil: "", crease: "", pts: [] },
    guide: edges.map(([a, b]) => line3([[...c(a), 0], [...c(b), 0]])).join(""),
    depth: -100,
  });
  nodes.forEach(([x0, y0, h], k) => {
    const hi = k === leaf;
    const tier = y0 / 44;
    parts.push({
      solid: box(x0, y0, x0 + S, y0 + S, 0, h, 4),
      hi,
      lift: hi ? -14 : -(2 - tier) * 2,
      i: hi ? 0 : 1 + Math.round(Math.abs(x0 - nodes[leaf][0]) / 30),
      depth: depthOf(x0, y0, x0 + S, y0 + S),
    });
  });
  return spec(parts, 8, 18);
})();

const SPECS: Record<string, Spec> = {
  "price-comparison": PRICE,
  "flight-search": FLIGHT,
  "hotel-search": HOTEL,
  "property-listings": PROPERTY,
  "local-business": LOCAL,
  "news-monitoring": NEWS,
  research: RESEARCH,
  "developer-docs": DOCS,
  "docs-for-rag": RAG,
  "site-map": SITEMAP,
};

const PLAIN: Record<string, Fig> = Object.fromEntries(
  Object.entries(SPECS).map(([id, sp]) => [id, build(sp.parts, sp.pad, sp.lift)]),
);
const BEAMED: Record<string, BeamFig> = Object.fromEntries(
  Object.entries(SPECS).map(([id, sp]) => [id, withBeam(sp)]),
);

export function UseCaseFigure({ id, className }: { id: string; className?: string }) {
  return <Figure fig={PLAIN[id] ?? PLAIN["price-comparison"]} className={className} />;
}

/** CSS vars that place the stage and the socket on the search bar under the beam. */
export function beamVars(id: string): CSSProperties {
  const f = BEAMED[id] ?? BEAMED["price-comparison"];
  return { "--fig-aspect": f.aspect, "--beam-x": f.beamX } as CSSProperties;
}

export function UseCaseBeamFigure({ id }: { id: string }) {
  return <Figure fig={BEAMED[id] ?? BEAMED["price-comparison"]} />;
}
