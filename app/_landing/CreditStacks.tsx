import type { CSSProperties } from "react";
import { box, fit, P, path, hull, ringAt, rrect, type Pt, type Solid } from "./iso";

// Isometric "credit stacks": a staircase of exploded plate stacks, one per plan size.
// Front-left is Free, then the five Pro tiers rising to the back-right, then a dashed
// ghost for Custom. Paths are built once at module load; the selected stack is a class.

const T = 24; // footprint
const D = 34; // pitch along y (screen: up-right as y decreases)
const PLATE = 3;
const STRIDE = 5.5;

/** Plate counts: Free, then Pro tiers in PRO_TIERS order. */
const COUNTS = [1, 2, 3, 5, 8, 12];
const GHOST = 17;
const MAX_SPREAD = 2.2; // extra px per plate when a stack is selected
const SEL_LIFT = 8;

type Plate = { solid: Solid; k: number };
type Stack = { idx: number; plates: Plate[] };

const STEPS = COUNTS.length;
const yOf = (s: number) => (STEPS - 1 - s) * D; // s=0 (Free) nearest/left, last farthest/right

const stacks: Stack[] = COUNTS.map((n, s) => {
  const y0 = yOf(s);
  const plates: Plate[] = [];
  for (let k = 0; k < n; k++) {
    const z0 = k * STRIDE;
    plates.push({ solid: box(0, y0, T, y0 + T, z0, z0 + PLATE, 3.5), k });
  }
  return { idx: s, plates };
});

// Custom: dashed ghost silhouette one step behind the largest stack.
const ghostY = -D;
const ghostRing = rrect(0, ghostY, T, ghostY + T, 3.5);
const ghostTop = GHOST * STRIDE;
const ghostPts: Pt[] = ringAt(ghostRing, 0).concat(ringAt(ghostRing, ghostTop));
const GHOST_PATH = path(hull(ghostPts), true);
const GHOST_TICKS = Array.from({ length: GHOST - 1 }, (_, k) => {
  const z = (k + 1) * STRIDE;
  return path([P(T, ghostY, z), P(T, ghostY + T, z), P(0, ghostY + T, z)]);
}).join("");

// Plinth under everything.
const plinth = box(-8, ghostY - 8, T + 8, yOf(0) + T + 8, -5, 0, 8);

const allPts: Pt[] = [
  ...plinth.pts,
  ...ghostPts,
  ...stacks.flatMap((s) => s.plates.flatMap((p) => p.solid.pts)),
];
const maxRise = SEL_LIFT + (COUNTS[COUNTS.length - 1] - 1) * MAX_SPREAD;
const VIEWBOX = fit(allPts, 10, maxRise);

/**
 * @param selected index into the stacks: 0 = Free, 1..5 = Pro tiers, 6 = Custom.
 * @param onPick optional pointer shortcut; keyboard users use the plan slider.
 */
export default function CreditStacks({
  selected,
  onPick,
  className,
}: {
  selected: number;
  onPick?: (idx: number) => void;
  className?: string;
}) {
  // Paint far to near: ghost (farthest), then stacks from the back (largest) to the front (Free).
  const order = [...stacks].reverse();
  return (
    <svg viewBox={VIEWBOX} className={`iso stacks ${className ?? ""}`} aria-hidden="true" focusable="false">
      <g className="iso-part">
        <path d={plinth.sil} className="iso-sil" />
        <path d={plinth.crease} className="iso-crease" />
      </g>
      <g className={`stack-ghost${selected === STEPS ? " is-on" : ""}`} onClick={onPick ? () => onPick(STEPS) : undefined}>
        <path d={GHOST_PATH} className="iso-guide" />
        <path d={GHOST_TICKS} className="iso-guide" />
      </g>
      {order.map((s) => {
        const on = s.idx === selected;
        return (
          <g
            key={s.idx}
            className={`stack${on ? " is-on is-hi" : ""}`}
            onClick={onPick ? () => onPick(s.idx) : undefined}
          >
            {s.plates.map((p) => (
              <g
                key={p.k}
                className="iso-part stack-plate"
                style={{ "--k": p.k, "--i": Math.abs(s.idx - selected) } as CSSProperties}
              >
                <path d={p.solid.sil} className="iso-sil" />
                <path d={p.solid.crease} className="iso-crease" />
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
