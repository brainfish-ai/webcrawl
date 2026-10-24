import { build, Figure, type Fig, type Part } from "../_landing/Figures";
import { box, P, path } from "../_landing/iso";

// Small isometric hairline figures for the workbench. One idea per figure, one bright part
// at rest, hover lifts with a distance stagger. Paths are computed once at module load.

const line = (a: [number, number, number], b: [number, number, number]) => path([P(...a), P(...b)]);

/** Search: a field of uneven pages, one lifted out. */
const SEARCH: Fig = (() => {
  const parts: Part[] = [];
  const H = [
    [5, 9, 4],
    [8, 3, 10],
    [4, 7, 6],
  ];
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++) {
      const hi = x === 1 && y === 1;
      const x0 = x * 26;
      const y0 = y * 26;
      parts.push({
        solid: box(x0, y0, x0 + 20, y0 + 20, hi ? 14 : 0, hi ? 17 : H[x][y], 3),
        hi,
        lift: hi ? -10 : -3,
        i: Math.max(Math.abs(x - 1), Math.abs(y - 1)),
        guide: hi ? line([x0 + 10, y0 + 10, 0], [x0 + 10, y0 + 10, 14]) : undefined,
        depth: x + y + (hi ? 10 : 0),
      });
    }
  return build(parts, 6, 10);
})();

/** Scrape: one page lifted off its own stack as a clean sheet. */
const SCRAPE: Fig = (() => {
  const parts: Part[] = [];
  for (let k = 0; k < 4; k++)
    parts.push({ solid: box(0, 0, 44, 56, k * 4, k * 4 + 2, 4), lift: -2, i: 4 - k, depth: k });
  parts.push({
    solid: box(6, 4, 50, 60, 30, 32, 4),
    hi: true,
    lift: -10,
    extra: [line([14, 14, 32], [40, 14, 32]), line([14, 22, 32], [36, 22, 32]), line([14, 30, 32], [42, 30, 32])].join(""),
    depth: 20,
  });
  return build(parts, 6, 12);
})();

/** Interact: a page with a raised control being pressed. */
const INTERACT: Fig = (() => {
  const parts: Part[] = [
    { solid: box(0, 0, 70, 54, 0, 3, 5), i: 2, lift: -2, depth: 0 },
    { solid: box(8, 8, 40, 16, 3, 5, 2), i: 1, lift: -3, depth: 1 },
    { solid: box(8, 22, 54, 30, 3, 5, 2), i: 1, lift: -3, depth: 2 },
    {
      solid: box(36, 36, 60, 46, 3, 9, 3),
      hi: true,
      lift: 3,
      guide: line([48, 41, 9], [48, 41, 26]),
      depth: 5,
    },
  ];
  return build(parts, 6, 8);
})();

/** Parse: a thick document sliced into thin, separated layers. */
const PARSE: Fig = (() => {
  const parts: Part[] = [];
  for (let k = 0; k < 5; k++) {
    const hi = k === 2;
    parts.push({
      solid: box(hi ? 6 : 0, 0, (hi ? 6 : 0) + 48, 48, k * 7, k * 7 + 2, 4),
      hi,
      lift: -(k + 1) * 2,
      i: Math.abs(k - 2),
      depth: k,
    });
  }
  return build(parts, 6, 12);
})();

/** Crawl: a root page and its children, joined by dashed links. */
const CRAWL: Fig = (() => {
  const parts: Part[] = [];
  const kids: Array<[number, number, number]> = [
    [0, 48, 5],
    [30, 54, 8],
    [60, 46, 4],
  ];
  parts.push({ solid: box(26, 0, 50, 22, 0, 10, 3), hi: true, lift: -8, depth: 0 });
  kids.forEach(([x, y, h], k) =>
    parts.push({
      solid: box(x, y, x + 20, y + 18, 0, h, 3),
      guide: line([38, 22, 0], [x + 10, y, 0]),
      lift: -3,
      i: k + 1,
      depth: x + y,
    }),
  );
  return build(parts, 6, 10);
})();

/** Monitor: two snapshots of a page side by side, the newer one marked. */
const MONITOR: Fig = (() => {
  const parts: Part[] = [
    { solid: box(0, 0, 36, 46, 0, 8, 4), lift: -3, i: 1, depth: 0 },
    {
      solid: box(46, 0, 82, 46, 0, 12, 4),
      hi: true,
      lift: -8,
      guide: line([36, 23, 4], [46, 23, 4]),
      extra: line([54, 10, 12], [74, 10, 12]),
      depth: 1,
    },
  ];
  return build(parts, 6, 10);
})();

/** Activity: a ledger of entries of uneven weight, newest on top. */
const ACTIVITY: Fig = (() => {
  const parts: Part[] = [];
  const W = [52, 38, 60, 30, 46];
  W.forEach((w, k) =>
    parts.push({ solid: box(0, k * 14, w, k * 14 + 10, 0, 3, 2), hi: k === 0, lift: k === 0 ? -8 : -2, i: k, depth: -k }),
  );
  return build(parts, 6, 10);
})();

/** Usage: a stack of credits with the top few drawn off. */
const USAGE: Fig = (() => {
  const parts: Part[] = [];
  for (let k = 0; k < 6; k++) parts.push({ solid: box(0, 0, 30, 30, k * 4, k * 4 + 3, 8), lift: -1, i: 6 - k, depth: k });
  for (let k = 0; k < 2; k++)
    parts.push({ solid: box(40, 8 + k * 2, 70, 38 + k * 2, k * 6, k * 6 + 3, 8), hi: k === 1, lift: -6, i: k, depth: 10 + k });
  return build(parts, 6, 8);
})();

/** Keys: a key-shaped bar standing over its slot. */
const KEYS: Fig = (() => {
  const parts: Part[] = [
    { solid: box(0, 0, 70, 26, 0, 4, 4), extra: line([30, 13, 4], [60, 13, 4]), i: 1, lift: -2, depth: 0 },
    { solid: box(6, 6, 22, 20, 4, 14, 3), hi: true, lift: -6, depth: 2 },
    { solid: box(22, 10, 58, 16, 9, 12, 1), hi: true, lift: -6, depth: 3 },
  ];
  return build(parts, 6, 8);
})();

/** Settings: three rails, each with a slider at a different stop. */
const SETTINGS: Fig = (() => {
  const parts: Part[] = [];
  const stops = [14, 40, 26];
  stops.forEach((s, k) => {
    parts.push({ solid: box(0, k * 18, 60, k * 18 + 6, 0, 2, 3), i: k, lift: -2, depth: k * 2 });
    parts.push({ solid: box(s, k * 18 - 2, s + 10, k * 18 + 8, 2, 8, 3), hi: k === 1, i: k, lift: -5, depth: k * 2 + 1 });
  });
  return build(parts, 6, 8);
})();

/** Result tray: an empty tray with a dashed beam above, where the answer lands. */
const TRAY: Fig = (() => {
  const parts: Part[] = [
    { solid: box(0, 0, 70, 54, 0, 6, 6), extra: box(5, 5, 65, 49, 6, 6, 4).crease, i: 1, depth: 0 },
    {
      solid: box(22, 16, 48, 38, 26, 28, 3),
      hi: true,
      lift: -6,
      beam: true,
      guide: line([35, 27, 6], [35, 27, 26]),
      depth: 5,
    },
  ];
  return build(parts, 6, 10);
})();

export const APP_FIGS = {
  search: SEARCH,
  scrape: SCRAPE,
  interact: INTERACT,
  parse: PARSE,
  crawl: CRAWL,
  monitor: MONITOR,
  activity: ACTIVITY,
  usage: USAGE,
  keys: KEYS,
  settings: SETTINGS,
  tray: TRAY,
} as const;

export type AppFigName = keyof typeof APP_FIGS;

export function AppFigure({ name }: { name: AppFigName }) {
  return <Figure fig={APP_FIGS[name]} />;
}
