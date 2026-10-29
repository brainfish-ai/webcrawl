/**
 * webcrawl brand marks. Isometric hairline solids built with the same
 * projection as the site figures (./iso). Geometry is computed once at module
 * load; the components only pick a size and a stroke weight.
 *
 * Three concepts, each one idea:
 *  - lift:  a page plate pulled off its stack, rows of clean data on top
 *  - crawl: a path across a grid of pages, ending on the one that was fetched
 *  - drop:  a probe lowered on a thread onto a page
 */
import { box, fit, P, path, type Pt, type Solid } from "./iso";

export type MarkId = "lift" | "crawl" | "drop";

type Layer =
  | { kind: "solid"; s: Solid; hi?: boolean }
  | { kind: "line"; d: string; tone: "line" | "dim" | "hi"; dash?: boolean };

type MarkGeo = { viewBox: string; layers: Layer[] };

function geo(layers: Layer[], extra: Pt[] = [], pad = 3): MarkGeo {
  const pts = layers.flatMap((l) => (l.kind === "solid" ? l.s.pts : [])).concat(extra);
  return { viewBox: fit(pts, pad, 0), layers };
}

/* ---------- lift ---------- */
const LIFT: MarkGeo = (() => {
  const W = 40;
  const top = box(0, 0, W, W, 21, 25, 6);
  const posts = (
    [
      [W, W],
      [0, W],
      [W, 0],
    ] as const
  )
    .map(([x, y]) => path([P(x, y, 12), P(x, y, 21)]))
    .join("");
  const rows = (
    [
      [8, 31, 11],
      [8, 24, 19],
      [8, 28, 27],
    ] as const
  )
    .map(([x0, x1, y]) => path([P(x0, y, 25), P(x1, y, 25)]))
    .join("");
  return geo([
    { kind: "solid", s: box(0, 0, W, W, 0, 4, 6) },
    { kind: "solid", s: box(0, 0, W, W, 8, 12, 6) },
    { kind: "line", d: posts, tone: "dim", dash: true },
    { kind: "solid", s: top, hi: true },
    { kind: "line", d: rows, tone: "hi" },
  ]);
})();

/* ---------- crawl ---------- */
const CRAWL: MarkGeo = (() => {
  const T = 14;
  const G = 4;
  const H = [
    [4, 7, 3],
    [6, 3, 8],
    [2, 5, 0],
  ];
  const LIFT_Z = 15;
  const at = (g: number) => g * (T + G);
  const layers: Layer[] = [];
  // Back to front by grid depth; the fetched tile (front corner) is drawn last.
  for (let d = 0; d <= 3; d++) {
    for (let gx = 0; gx < 3; gx++) {
      const gy = d - gx;
      if (gy < 0 || gy > 2) continue;
      layers.push({ kind: "solid", s: box(at(gx), at(gy), at(gx) + T, at(gy) + T, 0, H[gy][gx], 3) });
    }
  }
  const c = (gx: number, gy: number, z = H[gy][gx]) => P(at(gx) + T / 2, at(gy) + T / 2, z);
  const visited: Array<[number, number]> = [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
  ];
  layers.push({ kind: "line", d: path(visited.map(([x, y]) => c(x, y))), tone: "hi" });
  layers.push({ kind: "line", d: path([c(2, 1), c(2, 2, LIFT_Z + 3)]), tone: "hi", dash: true });
  const x0 = at(2);
  layers.push({ kind: "solid", s: box(x0, x0, x0 + T, x0 + T, LIFT_Z, LIFT_Z + 3, 3), hi: true });
  return geo(layers);
})();

/* ---------- drop ---------- */
const DROP: MarkGeo = (() => {
  const W = 40;
  const cx = W / 2;
  const q = 6; // probe half-size
  const zProbe = 14;
  const zTop = 40;
  const page = box(0, 0, W, W, 0, 4, 7);
  const rows = (
    [
      [7, 17, 9],
      [24, 33, 9],
      [7, 13, 31],
      [27, 33, 31],
    ] as const
  )
    .map(([x0, x1, y]) => path([P(x0, y, 4), P(x1, y, 4)]))
    .join("");
  const target = box(cx - q - 3, cx - q - 3, cx + q + 3, cx + q + 3, 4, 4, 3).crease;
  const thread = path([P(cx, cx, zTop), P(cx, cx, zProbe + 2 * q)]);
  const probe = box(cx - q, cx - q, cx + q, cx + q, zProbe, zProbe + 2 * q, 2.5);
  return geo(
    [
      { kind: "solid", s: page },
      { kind: "line", d: rows, tone: "dim" },
      { kind: "line", d: target, tone: "hi", dash: true },
      { kind: "line", d: thread, tone: "line" },
      { kind: "solid", s: probe, hi: true },
    ],
    [P(cx, cx, zTop)],
  );
})();

export const MARKS: Record<MarkId, MarkGeo> = { lift: LIFT, crawl: CRAWL, drop: DROP };

export const MARK_NAMES: Record<MarkId, { name: string; idea: string }> = {
  lift: { name: "Lift", idea: "A page pulled off the web, with clean rows of data on top." },
  crawl: { name: "Crawl", idea: "A path across many pages, ending on the one you asked for." },
  drop: { name: "Drop", idea: "A probe lowered onto a page to read exactly what is there." },
};

/**
 * Isometric mark. Colours come from CSS custom properties so it works on any
 * ground: --mk-fill, --mk-line, --mk-dim, --mk-hi.
 */
export function LogoMark({
  id = "lift",
  size = 24,
  weight,
  className,
  title,
}: {
  id?: MarkId;
  size?: number;
  /** Stroke width in screen px. Defaults scale gently with size. */
  weight?: number;
  className?: string;
  title?: string;
}) {
  const g = MARKS[id];
  const sw = weight ?? (size <= 24 ? 1.35 : size <= 64 ? 1.25 : 1.5);
  return (
    <svg
      viewBox={g.viewBox}
      width={size}
      height={size}
      className={["wc-mark", className].filter(Boolean).join(" ")}
      style={{ ["--mk-sw" as string]: `${sw}px` }}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {g.layers.map((l, i) =>
        l.kind === "solid" ? (
          <g key={i} className={l.hi ? "mk-solid hi" : "mk-solid"}>
            <path d={l.s.sil} className="mk-sil" />
            <path d={l.s.crease} className="mk-crease" />
          </g>
        ) : (
          <path key={i} d={l.d} className={`mk-l mk-${l.tone}${l.dash ? " dash" : ""}`} />
        ),
      )}
    </svg>
  );
}

/** Wordmark: "Webcrawl", tight, set in the site sans. */
export function Wordmark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <span className={["wc-word", className].filter(Boolean).join(" ")} style={{ fontSize: size }}>
      Webcrawl
    </span>
  );
}

/** Mark + wordmark. `stacked` puts the word under the mark. */
export function Logo({
  id = "lift",
  size = 22,
  stacked = false,
  className,
}: {
  id?: MarkId;
  size?: number;
  stacked?: boolean;
  className?: string;
}) {
  return (
    <span className={["wc-logo", stacked ? "stacked" : "", className].filter(Boolean).join(" ")}>
      <LogoMark id={id} size={stacked ? size * 2.4 : size * 1.3} />
      <Wordmark size={size * (stacked ? 1.1 : 0.82)} />
    </span>
  );
}
