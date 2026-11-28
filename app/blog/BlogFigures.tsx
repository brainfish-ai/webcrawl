import { build, Figure, type Fig, type Part } from "../_landing/Figures";
import { box, P, path } from "../_landing/iso";
import type { BlogFigureKind } from "../../src/blog/posts";

/* ---------- stack: ranked sheets, the cleanest answer pulled out ---------- */

const STACK: Fig = (() => {
  const parts: Part[] = [];
  const n = 5;
  for (let k = 0; k < n; k++) {
    const z = k * 10;
    const top = k === n - 1;
    const dx = top ? 18 : 0;
    parts.push({
      solid: box(dx, 0, dx + 76, 68, z, z + 4, 7),
      hi: top,
      lift: top ? -14 : -k * 2,
      i: n - 1 - k,
      depth: k,
      extra: top
        ? [
            path([P(dx + 12, 18, z + 4), P(dx + 60, 18, z + 4)]),
            path([P(dx + 12, 32, z + 4), P(dx + 46, 32, z + 4)]),
            path([P(dx + 12, 46, z + 4), P(dx + 54, 46, z + 4)]),
          ].join("")
        : undefined,
    });
  }
  return build(parts, 8, 16);
})();

/* ---------- pipeline: source -> parse -> clean chunked blocks ---------- */

const PIPELINE: Fig = (() => {
  const parts: Part[] = [];
  const xs = [0, 56, 112];
  const hs = [22, 14, 34];
  xs.forEach((x, idx) => {
    const hi = idx === 2;
    parts.push({
      solid: box(x, 0, x + 36, 48, 0, hs[idx], 5),
      hi,
      lift: hi ? -12 : -(2 - idx) * 3,
      i: 2 - idx,
      depth: idx * 2,
      guide:
        idx < 2
          ? path([P(x + 36, 24, hs[idx] / 2), P(xs[idx + 1], 24, hs[idx + 1] / 2)])
          : undefined,
    });
  });
  // Floating output chunk above the final stage
  parts.push({
    solid: box(116, 6, 144, 42, 48, 52, 4),
    hi: true,
    lift: -16,
    i: 0,
    depth: 10,
    guide: path([P(130, 24, 34), P(130, 24, 48)]),
  });
  return build(parts, 8, 18);
})();

/* ---------- doc: llms.txt index card lifted above a site grid ---------- */

const DOC: Fig = (() => {
  const parts: Part[] = [];
  const S = 28;
  const G = 8;
  for (let gx = 0; gx < 3; gx++) {
    for (let gy = 0; gy < 3; gy++) {
      const x0 = gx * (S + G);
      const y0 = gy * (S + G);
      const h = ((gx + gy) % 3) * 4 + 4;
      parts.push({
        solid: box(x0, y0, x0 + S, y0 + S, 0, h, 4),
        lift: 2,
        i: gx + gy,
        depth: gx + gy,
      });
    }
  }
  const z0 = 36;
  const lines = [16, 28, 40, 52].map((y, k) => {
    const len = [54, 40, 48, 30][k];
    return path([P(20, y, z0 + 4), P(20 + len, y, z0 + 4)]);
  });
  parts.push({
    solid: box(10, 8, 90, 68, z0, z0 + 4, 6),
    hi: true,
    lift: -14,
    i: 0,
    depth: 20,
    extra: lines.join(""),
    guide: [
      [14, 64],
      [86, 64],
      [86, 12],
    ]
      .map(([x, y]) => path([P(x, y, 8), P(x, y, z0)]))
      .join(""),
  });
  return build(parts, 8, 16);
})();

/* ---------- versus: two competing towers bridged by a clean baseline ---------- */

const VERSUS: Fig = (() => {
  const parts: Part[] = [];
  parts.push({
    solid: box(0, 8, 42, 54, 0, 32, 6),
    hi: true,
    lift: -10,
    i: 0,
    depth: 1,
    extra: path([P(10, 22, 32), P(32, 22, 32)]) + path([P(10, 34, 32), P(26, 34, 32)]),
  });
  parts.push({
    solid: box(68, 8, 110, 54, 0, 22, 6),
    lift: -4,
    i: 1,
    depth: 2,
  });
  parts.push({
    solid: box(44, 24, 66, 38, 12, 15, 3),
    lift: -6,
    i: 1,
    depth: 0,
    guide: path([P(42, 31, 13.5), P(68, 31, 13.5)]),
  });
  return build(parts, 8, 12);
})();

/* ---------- shield: an inspected site framed by a readiness gate ---------- */

const SHIELD: Fig = (() => {
  const parts: Part[] = [];
  parts.push({ solid: box(0, 0, 88, 88, 0, 6, 8), lift: 2, i: 2, depth: 0 });
  parts.push({ solid: box(14, 14, 74, 74, 6, 18, 6), lift: -4, i: 1, depth: 1 });
  const check =
    path([P(28, 48, 40), P(40, 60, 40)]) + path([P(40, 60, 40), P(62, 32, 40)]);
  parts.push({
    solid: box(22, 22, 66, 66, 36, 40, 6),
    hi: true,
    lift: -12,
    i: 0,
    depth: 2,
    extra: check,
    guide: [
      [24, 64],
      [64, 64],
      [64, 24],
    ]
      .map(([x, y]) => path([P(x, y, 18), P(x, y, 36)]))
      .join(""),
  });
  return build(parts, 8, 14);
})();

/* ---------- race: parallel tracks, one runner ahead ---------- */

const RACE: Fig = (() => {
  const parts: Part[] = [];
  parts.push({ solid: box(0, 0, 118, 56, -4, 0, 6), lift: 0, i: 2, depth: 0 });
  // Track A (faster, further along +x)
  parts.push({
    solid: box(72, 6, 108, 24, 0, 14, 4),
    hi: true,
    lift: -10,
    i: 0,
    depth: 2,
    guide: path([P(8, 15, 6), P(72, 15, 6)]),
  });
  // Track B
  parts.push({
    solid: box(38, 32, 74, 50, 0, 10, 4),
    lift: -4,
    i: 1,
    depth: 3,
    guide: path([P(8, 41, 6), P(38, 41, 6)]),
  });
  return build(parts, 8, 12);
})();

export const BLOG_FIGS: Record<BlogFigureKind, Fig> = {
  stack: STACK,
  pipeline: PIPELINE,
  doc: DOC,
  versus: VERSUS,
  shield: SHIELD,
  race: RACE,
};

export function BlogFigure({
  kind,
  className,
}: {
  kind: BlogFigureKind;
  className?: string;
}) {
  return <Figure fig={BLOG_FIGS[kind] ?? STACK} className={className} />;
}
