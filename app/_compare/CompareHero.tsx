import type { CSSProperties } from "react";
import { box, fit, P, path, type Pt } from "../_landing/iso";

/**
 * Lightweight isometric heroes for alternatives/compare pages.
 * Webcrawl is the violet-highlighted block; the competitor is a neutral labeled block
 * (name text only, never logos or trademark artwork).
 */

const S = 1;
const LEFT = box(-70, -18, -18, 34, 0, 46, 7, S);
const RIGHT = box(18, -18, 70, 34, 0, 30, 7, S);
const PLINTH = box(-82, -30, 82, 46, -6, 0, 12, S);
const BRIDGE = path([P(-18, 8, 18, S), P(18, 8, 18, S)]);
const LEFT_TOP = P(-44, 8, 46, S);
const RIGHT_TOP = P(44, 8, 30, S);

const ALL: Pt[] = [...LEFT.pts, ...RIGHT.pts, ...PLINTH.pts, LEFT_TOP, RIGHT_TOP];
const VIEWBOX = fit(ALL, 10, 18);

const HUB_TILES = (() => {
  const parts: { solid: ReturnType<typeof box>; hi: boolean; i: number; depth: number }[] = [];
  const T = 22;
  const G = 8;
  const layout = [
    [0, 0, 8],
    [1, 0, 14],
    [2, 0, 10],
    [0, 1, 12],
    [1, 1, 28], // center / webcrawl
    [2, 1, 11],
    [0, 2, 9],
    [1, 2, 15],
    [2, 2, 7],
  ] as const;
  for (const [gx, gy, h] of layout) {
    const x0 = gx * (T + G);
    const y0 = gy * (T + G);
    const hi = gx === 1 && gy === 1;
    parts.push({
      solid: box(x0, y0, x0 + T, y0 + T, 0, h, 4, S),
      hi,
      i: Math.abs(gx - 1) + Math.abs(gy - 1),
      depth: gx + gy + h / 100,
    });
  }
  parts.sort((a, b) => a.depth - b.depth);
  const pts = parts.flatMap((p) => p.solid.pts);
  return { parts, viewBox: fit(pts, 8, 14) };
})();

function clipLabel(name: string, max = 14): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

/** Dual-block hero for compare and alternatives detail pages. */
export function CompareHero({ competitorName }: { competitorName: string }) {
  const label = clipLabel(competitorName);
  return (
    <figure className="cmp-hero" aria-hidden="true">
      <svg viewBox={VIEWBOX} className="iso cmp-iso" focusable="false">
        <g className="iso-part" style={{ "--i": 2, "--lift": "0px" } as CSSProperties}>
          <path d={PLINTH.sil} className="iso-sil" />
          <path d={PLINTH.crease} className="iso-crease" />
        </g>
        <path d={BRIDGE} className="iso-guide" />
        <g className="iso-part is-hi" style={{ "--i": 0, "--lift": "-8px" } as CSSProperties}>
          <path d={LEFT.sil} className="iso-sil" />
          <path d={LEFT.crease} className="iso-crease" />
        </g>
        <g className="iso-part" style={{ "--i": 1, "--lift": "-4px" } as CSSProperties}>
          <path d={RIGHT.sil} className="iso-sil" />
          <path d={RIGHT.crease} className="iso-crease" />
        </g>
        <text
          x={LEFT_TOP[0]}
          y={LEFT_TOP[1] - 10}
          textAnchor="middle"
          className="cmp-iso-label cmp-iso-label-hi"
        >
          Webcrawl
        </text>
        <text
          x={RIGHT_TOP[0]}
          y={RIGHT_TOP[1] - 10}
          textAnchor="middle"
          className="cmp-iso-label"
        >
          {label}
        </text>
      </svg>
    </figure>
  );
}

/** Hub hero: a small isometric field with Webcrawl as the lifted center tile. */
export function AlternativesHubHero() {
  return (
    <figure className="cmp-hero cmp-hero-hub" aria-hidden="true">
      <svg viewBox={HUB_TILES.viewBox} className="iso cmp-iso" focusable="false">
        {HUB_TILES.parts.map((p, k) => (
          <g
            key={k}
            className={`iso-part${p.hi ? " is-hi" : ""}`}
            style={{ "--i": p.i, "--lift": p.hi ? "-10px" : `${-Math.max(0, 4 - p.i)}px` } as CSSProperties}
          >
            <path d={p.solid.sil} className="iso-sil" />
            <path d={p.solid.crease} className="iso-crease" />
          </g>
        ))}
      </svg>
      <figcaption className="cmp-hero-cap">Webcrawl among the field of web data tools</figcaption>
    </figure>
  );
}
