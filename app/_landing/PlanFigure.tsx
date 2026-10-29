import type { CSSProperties } from "react";
import { box, fit, hull, P, path, ringAt, rrect, type Pt } from "./iso";

// One credit stack per plan card, drawn in the same hairline language as the /pricing hero.
// Free is a single plate, Pro grows with its tier slider, Custom is a dashed stack with no top.
// All three share one viewBox so the stages line up across the row.

const T = 40; // plate footprint
const PLATE = 4;
const STRIDE = 7;
const MAX = 12; // plates on the largest Pro tier
const GHOST = 13;

/** Plates per Pro tier, in PRO_TIERS order (matches CreditStacks). */
export const PRO_PLATES = [2, 3, 5, 8, 12];

const plates = Array.from({ length: MAX }, (_, k) => box(0, 0, T, T, k * STRIDE, k * STRIDE + PLATE, 6));
const plinth = box(-10, -10, T + 10, T + 10, -5, 0, 10);

const ring = rrect(0, 0, T, T, 6);
const ghostTop = GHOST * STRIDE;
const ghostPts: Pt[] = ringAt(ring, 0).concat(ringAt(ring, ghostTop));
const GHOST_PATH = path(hull(ghostPts), true);
const GHOST_TICKS = Array.from({ length: Math.floor((GHOST - 1) / 2) }, (_, k) => {
  const z = (k + 1) * STRIDE * 2;
  return path([P(T, 0, z), P(T, T, z), P(0, T, z)]);
}).join("");

const VIEWBOX = fit([...plinth.pts, ...ghostPts], 8, 6);

export default function PlanFigure({ kind, plates: n = 1 }: { kind: "free" | "pro" | "custom"; plates?: number }) {
  const count = kind === "free" ? 1 : kind === "pro" ? n : 0;
  return (
    <svg viewBox={VIEWBOX} className={`iso plan-fig plan-fig-${kind}`} aria-hidden="true" focusable="false">
      <g>
        <path d={plinth.sil} className="iso-sil" />
        <path d={plinth.crease} className="iso-crease" />
      </g>
      {kind === "custom" ? (
        <g className="plan-ghost">
          <path d={GHOST_PATH} className="iso-guide" />
          <path d={GHOST_TICKS} className="iso-guide" />
        </g>
      ) : (
        plates.map((p, k) => {
          const on = k < count;
          const top = k === count - 1;
          return (
            <g
              key={k}
              className={`plan-plate${on ? "" : " is-off"}${top && kind === "pro" ? " is-hi" : ""}`}
              style={{ "--k": k } as CSSProperties}
            >
              <path d={p.sil} className="iso-sil" />
              <path d={p.crease} className="iso-crease" />
            </g>
          );
        })
      )}
    </svg>
  );
}
