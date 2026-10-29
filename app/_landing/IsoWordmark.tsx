/**
 * Isometric wordmark. "webcrawl" set in a monoline hairline face standing on
 * the x–z plane, with a back face for depth. The last letter is pulled forward
 * out of the line: one page extracted from the web. Same projection and
 * colour tokens as the marks (./Logo, ./iso); geometry is built once at load.
 */
import { fit, P, path, type Pt } from "./iso";

type UV = [number, number];
type Glyph = { w: number; strokes: UV[][] };

/** Arc on the letter plane, angles in degrees (0 = right, 90 = up). */
function arc(cx: number, cv: number, r: number, a0: number, a1: number): UV[] {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 15));
  const out: UV[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push([cx + r * Math.cos(a), cv + r * Math.sin(a)]);
  }
  return out;
}

// x-height 10, ascender 15, bowls r = 5.
const GLYPHS: Record<string, Glyph> = {
  W: { w: 17, strokes: [[[0, 15], [4, 0], [8.5, 11], [13, 0], [17, 15]]] },
  w: { w: 13, strokes: [[[0, 10], [3, 0], [6.5, 7.5], [10, 0], [13, 10]]] },
  e: { w: 10, strokes: [[[0, 5], [10, 5], ...arc(5, 5, 5, 0, 318)]] },
  b: { w: 10, strokes: [[[0, 15], [0, 0]], arc(5, 5, 5, 0, 360)] },
  c: { w: 10, strokes: [arc(5, 5, 5, 42, 318)] },
  r: { w: 8.5, strokes: [[[0, 10], [0, 0]], arc(5, 5, 5, 180, 50)] },
  a: { w: 10, strokes: [arc(5, 5, 5, 0, 360), [[10, 10], [10, 0]]] },
  l: { w: 0, strokes: [[[0, 15], [0, 0]]] },
};

const WORD = "Webcrawl";
const GAP = 3.6;
const DEPTH = 2.6; // extrusion toward the back plane
const PULL = 9; // how far the last letter comes forward

type Layer = { d: string; cls: string };

const GEO = (() => {
  const back: string[] = [];
  const front: string[] = [];
  const ties: string[] = [];
  const pts: Pt[] = [];
  const pulled: Layer[] = [];

  let u = 0;
  const chars = [...WORD];
  chars.forEach((ch, i) => {
    const g = GLYPHS[ch];
    const isPulled = i === chars.length - 1;
    const y0 = isPulled ? PULL : 0;
    for (const s of g.strokes) {
      const bk = s.map(([x, v]) => P(u + x, y0, v));
      const fr = s.map(([x, v]) => P(u + x, y0 + DEPTH, v));
      pts.push(...bk, ...fr);
      const ends = [s[0], s[s.length - 1]];
      const tie = ends.map(([x, v]) => path([P(u + x, y0, v), P(u + x, y0 + DEPTH, v)])).join("");
      if (isPulled) {
        pulled.push({ d: path(bk), cls: "mk-l mk-hi soft" });
        pulled.push({ d: tie, cls: "mk-l mk-hi soft" });
        pulled.push({ d: path(fr), cls: "mk-l mk-hi" });
        // Guides from the letter's place in the line to where it now stands.
        const guide = ends.map(([x, v]) => path([P(u + x, 0, v), P(u + x, y0, v)])).join("");
        pulled.unshift({ d: guide, cls: "mk-l mk-dim dash" });
        pts.push(...ends.map(([x, v]) => P(u + x, 0, v)));
      } else {
        back.push(path(bk));
        ties.push(tie);
        front.push(path(fr));
      }
    }
    u += g.w + GAP;
  });

  // The line the word stands on: a hairline on the back plane's baseline.
  const ground = path([P(-3, 0, 0), P(u - GAP + 3, 0, 0)]);
  pts.push(P(-3, 0, 0), P(u - GAP + 3, 0, 0));

  const layers: Layer[] = [
    { d: ground, cls: "mk-l mk-dim" },
    { d: back.join(""), cls: "mk-l mk-dim" },
    { d: ties.join(""), cls: "mk-l mk-dim" },
    { d: front.join(""), cls: "mk-l mk-line" },
    ...pulled,
  ];
  const vb = fit(pts, 3, 0);
  const [, , w, h] = vb.split(" ").map(Number);
  return { viewBox: vb, ratio: h / w, layers };
})();

/** Isometric wordmark. `width` in px; height follows the drawing. */
export function IsoWordmark({
  width = 240,
  weight,
  className,
  title = "Webcrawl",
}: {
  width?: number;
  weight?: number;
  className?: string;
  title?: string;
}) {
  const sw = weight ?? (width < 160 ? 1.2 : 1.45);
  return (
    <svg
      viewBox={GEO.viewBox}
      width={width}
      height={Math.round(width * GEO.ratio)}
      className={["wc-mark wc-isoword", className].filter(Boolean).join(" ")}
      style={{ ["--mk-sw" as string]: `${sw}px` }}
      role="img"
      aria-label={title}
    >
      {GEO.layers.map((l, i) => (
        <path key={i} d={l.d} className={l.cls} />
      ))}
    </svg>
  );
}
