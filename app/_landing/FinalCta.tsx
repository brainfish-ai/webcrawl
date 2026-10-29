import { box, P, path, type Pt, type Solid } from "./iso";

// Closing band: the web as an isometric city of pages. A few pages are being read; their data runs along
// the grid into a stacked hub (the webcrawl mark), and a beam carries it up into the call to action.
// Server component; geometry is computed once at module load.

const PITCH = 40; // cell pitch in world units
const T = 13; // half tile size
const VB = { x: -560, y: -120, w: 1120, h: 340 };

const rand = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

const onScreen = ([x, y]: Pt, m = 40) => x > VB.x - m && x < VB.x + VB.w + m && y > VB.y - m && y < VB.y + VB.h + m;

type Piece = { solid: Solid; depth: number; cls?: string; extra?: string };

// Pages being read, with a short tag each.
const SOURCES = [
  { g: [-6, 4], tag: "store.com/sony-xm5" },
  { g: [4, -5], tag: "docs.stripe.com" },
  { g: [-1, 6], tag: "skyscanner / SYD-SIN" },
  { g: [6, 1], tag: "news / today" },
] as const;
const isSource = (gx: number, gy: number) => SOURCES.some((s) => s.g[0] === gx && s.g[1] === gy);
const SRC_H = 26;

const pieces: Piece[] = [];
for (let gx = -14; gx <= 14; gx++) {
  for (let gy = -14; gy <= 14; gy++) {
    if (Math.abs(gx) <= 1 && Math.abs(gy) <= 1) continue; // hub clearing
    const cx = gx * PITCH;
    const cy = gy * PITCH;
    if (!onScreen(P(cx, cy, 0))) continue;
    const src = isSource(gx, gy);
    if (!src && rand(gx, gy) < 0.56) continue; // empty lots keep the streets readable
    const h = src ? SRC_H : 3 + Math.floor(rand(gx, gy, 1) * 13);
    const far = Math.abs(P(cx, cy, 0)[0]) > 380;
    pieces.push({
      solid: box(cx - T, cy - T, cx + T, cy + T, 0, h, 3),
      depth: gx + gy + h / 1000,
      cls: src ? "is-hi" : far ? "is-far" : undefined,
      // page lines on the top face of the sources
      extra: src
        ? [-5, 0, 5].map((d, k) => path([P(cx - 6, cy + d, h), P(cx + (k === 1 ? 2 : 6), cy + d, h)])).join("")
        : undefined,
    });
  }
}

// Hub: three stacked plates, like the webcrawl mark. Top plate is violet.
const HUB_TOP = 30;
[
  [0, 5],
  [12, 17],
  [24, HUB_TOP],
].forEach(([z0, z1], k) =>
  pieces.push({ solid: box(-26, -26, 26, 26, z0, z1, 6), depth: 0.01 * (k + 1), cls: k === 2 ? "is-hi is-hub" : "is-hub" }),
);
pieces.sort((a, b) => a.depth - b.depth);

// Floor grid along the iso axes, on cell boundaries.
const FLOOR = (() => {
  let d = "";
  const L = 15 * PITCH;
  for (let k = -15; k <= 15; k++) {
    const c = k * PITCH + PITCH / 2;
    d += path([P(c, -L, 0), P(c, L, 0)]) + path([P(-L, c, 0), P(L, c, 0)]);
  }
  return d;
})();

// Data routes: from each source along x, then along y, into the hub. Drawn under the city so towers occlude them.
const ROUTES = SOURCES.map(({ g }) => {
  const x = g[0] * PITCH;
  const y = g[1] * PITCH;
  const mid = PITCH / 2; // run in the street between tiles
  return path([P(x, y, 0), P(x, y + (y > 0 ? -mid : mid), 0), P(0, y + (y > 0 ? -mid : mid), 0), P(0, 0, 0)]);
});

const TAGS = SOURCES.map(({ g, tag }) => {
  const [x, y] = P(g[0] * PITCH, g[1] * PITCH, SRC_H);
  return { x, y, tag };
});

const [hx, hy] = P(0, 0, HUB_TOP);
const BEAM = `M${hx} ${hy}V${VB.y}`;

export default function FinalCta({ href, label, title = "Give your agent the web." }: { href: string; label: string; title?: string }) {
  return (
    <section className="final-iso">
      <div className="frame center final-iso-copy">
        <p className="eyebrow">Every page, one tool</p>
        <h2>{title}</h2>
        <a href={href} className="btn btn-violet">{label}</a>
      </div>
      <svg
        className="final-iso-scene"
        viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
        preserveAspectRatio="xMidYMin slice"
        aria-hidden="true"
      >
        <path className="fi-floor" d={FLOOR} />
        {ROUTES.map((d, k) => (
          <path key={k} className="fi-route" d={d} />
        ))}
        {pieces.map((p, k) => (
          <g key={k} className={p.cls}>
            <path className="fi-sil" d={p.solid.sil} />
            <path className="fi-crease" d={p.solid.crease} />
            {p.extra ? <path className="fi-crease" d={p.extra} /> : null}
          </g>
        ))}
        <path className="fi-beam" d={BEAM} />
        {ROUTES.map((d, k) => (
          <circle key={k} className="fi-packet" r="3">
            <animateMotion dur="3.6s" begin={`${k * 0.9}s`} repeatCount="indefinite" path={d} />
          </circle>
        ))}
        <circle className="fi-packet" r="3.5">
          <animateMotion dur="1.4s" repeatCount="indefinite" path={BEAM} />
        </circle>
        {TAGS.map((t) => (
          <g key={t.tag} className="fi-tag" transform={`translate(${t.x} ${t.y - 14})`}>
            <path d="M0 0V-14" />
            <text y="-20" textAnchor="middle">{t.tag}</text>
          </g>
        ))}
      </svg>
    </section>
  );
}
