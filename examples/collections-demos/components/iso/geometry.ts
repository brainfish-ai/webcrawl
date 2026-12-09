export type Vec3 = [u: number, v: number, z: number];
export type Pt = [x: number, y: number];

const COS30 = Math.cos(Math.PI / 6);

/** Ground coordinates (u, v) plus height z to screen space, 30° isometric. */
export function project([u, v, z]: Vec3): Pt {
  return [(u - v) * COS30, (u + v) * 0.5 - z];
}

const fmt = (n: number) => Number(n.toFixed(2));

/** Polygon or polyline with every interior corner rounded by up to `r`. */
export function roundedPath(points: Pt[], r: number, closed = true): string {
  const n = points.length;
  if (n < 2) return '';
  const out: string[] = [];
  const corner = (i: number) => {
    const p = points[i];
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    const d1 = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    const d2 = Math.hypot(next[0] - p[0], next[1] - p[1]);
    const rr = Math.min(r, d1 / 2, d2 / 2);
    const a: Pt = [p[0] + ((prev[0] - p[0]) / d1) * rr, p[1] + ((prev[1] - p[1]) / d1) * rr];
    const b: Pt = [p[0] + ((next[0] - p[0]) / d2) * rr, p[1] + ((next[1] - p[1]) / d2) * rr];
    return { a, p, b };
  };

  if (closed) {
    const c0 = corner(0);
    out.push(`M${fmt(c0.b[0])} ${fmt(c0.b[1])}`);
    for (let i = 1; i <= n; i++) {
      const c = corner(i % n);
      out.push(`L${fmt(c.a[0])} ${fmt(c.a[1])}Q${fmt(c.p[0])} ${fmt(c.p[1])} ${fmt(c.b[0])} ${fmt(c.b[1])}`);
    }
    out.push('Z');
  } else {
    out.push(`M${fmt(points[0][0])} ${fmt(points[0][1])}`);
    for (let i = 1; i < n - 1; i++) {
      const c = corner(i);
      out.push(`L${fmt(c.a[0])} ${fmt(c.a[1])}Q${fmt(c.p[0])} ${fmt(c.p[1])} ${fmt(c.b[0])} ${fmt(c.b[1])}`);
    }
    const last = points[n - 1];
    out.push(`L${fmt(last[0])} ${fmt(last[1])}`);
  }
  return out.join('');
}

export function linePath(points: Pt[]): string {
  return points.map((p, i) => `${i ? 'L' : 'M'}${fmt(p[0])} ${fmt(p[1])}`).join('');
}

export interface SlabGeom {
  u: number;
  v: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  r?: number;
}

/** Outline, front creases and top-face corners for a rounded isometric slab. */
export function slab({ u, v, z = 0, w, d, h, r = 5 }: SlabGeom) {
  const top = z + h;
  const T = project([u, v, top]);
  const R = project([u + w, v, top]);
  const B = project([u + w, v + d, top]);
  const L = project([u, v + d, top]);
  const R0 = project([u + w, v, z]);
  const B0 = project([u + w, v + d, z]);
  const L0 = project([u, v + d, z]);

  const sil = roundedPath([T, R, R0, B0, L0, L], r);
  const crease = roundedPath([L, B, R], r, false);
  const edge = h >= 14 ? linePath([B, B0]) : '';
  const pts = [T, R, R0, B0, L0, L];
  return { sil, crease, edge, pts, top };
}

/** A line drawn on a slab's top face, from fraction a to b along u, at fraction t along v. */
export function topLine(g: SlabGeom, t: number, a = 0.18, b = 0.82): string {
  const top = (g.z ?? 0) + g.h;
  return linePath([
    project([g.u + g.w * a, g.v + g.d * t, top]),
    project([g.u + g.w * b, g.v + g.d * t, top]),
  ]);
}

/** A small tick mark on a slab's top face, centred at fractions (cu, cv). */
export function topTick(g: SlabGeom, cu: number, cv: number, size = 6): string {
  const top = (g.z ?? 0) + g.h;
  const cx = g.u + g.w * cu;
  const cy = g.v + g.d * cv;
  return linePath([
    project([cx - size * 0.6, cy, top]),
    project([cx, cy + size * 0.5, top]),
    project([cx + size, cy - size * 0.6, top]),
  ]);
}
