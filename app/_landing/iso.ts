// Isometric hairline geometry. World units in, SVG path strings out.
// x, y on the ground, z up. 30° elevation. Pure and deterministic: run at module load.

export type Pt = [number, number];

const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;

export function P(x: number, y: number, z: number, S = 1): Pt {
  return [(x - y) * COS * S, (x + y) * SIN * S - z * S];
}

/** Rounded rectangle ring on the ground, clockwise, `steps` points per corner. */
export function rrect(x0: number, y0: number, x1: number, y1: number, r: number, steps = 4): Pt[] {
  const rr = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2));
  const corners: Array<[number, number, number]> = [
    [x1 - rr, y0 + rr, -90],
    [x1 - rr, y1 - rr, 0],
    [x0 + rr, y1 - rr, 90],
    [x0 + rr, y0 + rr, 180],
  ];
  const out: Pt[] = [];
  for (const [cx, cy, a0] of corners) {
    for (let s = 0; s <= steps; s++) {
      const a = ((a0 + (90 * s) / steps) * Math.PI) / 180;
      out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
  }
  return out;
}

/** The front half of a rounded rectangle's edge: the part that faces the viewer (+x, +y). */
export function frontArc(x0: number, y0: number, x1: number, y1: number, r: number, steps = 4): Pt[] {
  const rr = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2));
  const arcs: Array<[number, number, number, number]> = [
    [x1 - rr, y0 + rr, -45, 0],
    [x1 - rr, y1 - rr, 0, 90],
    [x0 + rr, y1 - rr, 90, 135],
  ];
  const out: Pt[] = [];
  for (const [cx, cy, a0, a1] of arcs) {
    const n = Math.max(1, Math.round((steps * (a1 - a0)) / 90));
    for (let s = 0; s <= n; s++) {
      const a = ((a0 + ((a1 - a0) * s) / n) * Math.PI) / 180;
      out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
  }
  return out;
}

export function ringAt(ring: Pt[], z: number, S = 1): Pt[] {
  return ring.map(([x, y]) => P(x, y, z, S));
}

/** Convex hull, monotone chain. */
export function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Pt[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

const f = (n: number) => Math.round(n * 100) / 100;

export function path(pts: Pt[], close = false): string {
  if (!pts.length) return "";
  return pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("") + (close ? "Z" : "");
}

export type Solid = {
  /** Silhouette: closed, filled with the ground colour. */
  sil: string;
  /** Dim inner line(s). */
  crease: string;
  /** All projected points, for fitting the viewBox. */
  pts: Pt[];
};

/**
 * A rounded box from z0 to z1. Silhouette is the hull of base and top rings.
 * Crease is the front half of the top edge (thin plates read as two lines).
 */
export function box(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z0: number,
  z1: number,
  r: number,
  S = 1,
): Solid {
  const ring = rrect(x0, y0, x1, y1, r);
  const base = ringAt(ring, z0, S);
  const top = ringAt(ring, z1, S);
  const sil = path(hull(base.concat(top)), true);
  const crease = path(ringAt(frontArc(x0, y0, x1, y1, r), z1, S));
  return { sil, crease, pts: base.concat(top) };
}

/** Fit a viewBox over points, extended upward by `lift` screen units for the most extreme pose. */
export function fit(pts: Pt[], pad = 6, lift = 0): string {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  minY -= lift;
  return `${f(minX - pad)} ${f(minY - pad)} ${f(maxX - minX + pad * 2)} ${f(maxY - minY + pad * 2)}`;
}
