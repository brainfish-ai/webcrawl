import type { Shape, SlabShape } from './IsoScene';

const PITCH = 40;
const TILE = 32;
const TILE_H = 6;

function tile(col: number, row: number, extra: Partial<SlabShape> = {}): SlabShape {
  return {
    kind: 'slab',
    u: col * PITCH,
    v: row * PITCH,
    w: TILE,
    d: TILE,
    h: TILE_H,
    r: 5,
    ...extra,
  };
}

function centre(col: number, row: number, z = TILE_H): [number, number, number] {
  return [col * PITCH + TILE / 2, row * PITCH + TILE / 2, z];
}

/** Back-to-front tiles for a cols x rows grid, skipping `holes` ("c,r"). */
function grid(cols: number, rows: number, holes: string[] = [], hi: string[] = []): SlabShape[] {
  const cells: SlabShape[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const key = `${c},${r}`;
      if (holes.includes(key)) continue;
      cells.push(tile(c, r, hi.includes(key) ? { hi: true } : {}));
    }
  }
  return cells.sort((a, b) => a.u + a.v - (b.u + b.v));
}

function stack(
  u: number,
  v: number,
  count: number,
  size: number,
  opts: { z?: number; h?: number; gap?: number; hiTop?: boolean; lines?: number[]; lift?: number } = {},
): SlabShape[] {
  const { z = 0, h = 5, gap = 4, hiTop = true, lines, lift = -3 } = opts;
  return Array.from({ length: count }, (_, k) => {
    const isTop = k === count - 1;
    return {
      kind: 'slab' as const,
      u,
      v,
      z: z + k * (h + gap),
      w: size,
      d: size,
      h,
      r: 6,
      hi: isTop && hiTop,
      fill: isTop && hiTop,
      lines: isTop ? lines : undefined,
      i: k,
      lift: lift * (k + 1),
    };
  });
}

/** Landing hero: a crawled grid of pages, one collection stack and a page lifted out of it. */
export function heroScene(): Shape[] {
  const holes = ['0,0', '5,0', '0,5', '5,5', '0,1', '5,4', '3,0', '1,5'];
  const tiles = grid(6, 6, holes, ['1,3', '4,2']);
  const pageZ = 74;
  const page: SlabShape = {
    kind: 'slab',
    u: 1.6 * PITCH,
    v: 1.6 * PITCH,
    z: pageZ,
    w: 2.2 * PITCH,
    d: 1.6 * PITCH,
    h: 8,
    r: 9,
    hi: true,
    fill: true,
    lines: [0.28, 0.46, 0.64],
    lift: -6,
  };
  const below = centre(2.5, 2.1);
  return [
    ...tiles,
    {
      kind: 'line',
      style: 'beam',
      pts: [centre(4, 2), centre(4, 3.5), centre(2.5, 3.5), [below[0], below[1] + 14, TILE_H]],
    },
    {
      kind: 'line',
      style: 'beam',
      pts: [centre(1, 3), centre(1, 2.1), [below[0] - 18, below[1], TILE_H]],
    },
    { kind: 'dot', at: centre(4, 2) },
    { kind: 'dot', at: centre(1, 3) },
    { kind: 'line', style: 'guide', pts: [[page.u + page.w, page.v + page.d, pageZ], [page.u + page.w, page.v + page.d, TILE_H]] },
    { kind: 'line', style: 'guide', pts: [[page.u, page.v + page.d, pageZ], [page.u, page.v + page.d, TILE_H]] },
    { kind: 'line', style: 'guide', pts: [[page.u + page.w, page.v, pageZ], [page.u + page.w, page.v, TILE_H]] },
    page,
  ];
}

/** Competitor research: three pricing tiers as plate stacks of different heights. */
export function competitorScene(): Shape[] {
  const size = 46;
  return [
    { kind: 'slab', u: -12, v: -12, w: 190, d: 70, h: 4, r: 8 },
    ...stack(0, 0, 2, size, { z: 4, hiTop: false, lines: [0.35, 0.6] }),
    ...stack(64, 0, 4, size, { z: 4, lines: [0.3, 0.5, 0.7] }),
    ...stack(128, 0, 3, size, { z: 4, hiTop: false, lines: [0.35, 0.6] }),
    { kind: 'line', style: 'guide', pts: [[64 + size, size, 4 + 4 * 9 + 22], [128 + size, size, 4 + 4 * 9 + 22]] },
  ];
}

/** Compliance: a stack of guidance pages with one clause lifted out and highlighted. */
export function complianceScene(): Shape[] {
  const size = 84;
  const liftZ = 78;
  const lifted: SlabShape = {
    kind: 'slab',
    u: 14,
    v: 10,
    z: liftZ,
    w: size,
    d: size * 0.72,
    h: 6,
    r: 8,
    hi: true,
    fill: true,
    lines: [0.25, 0.45, 0.65, 0.82],
    hiLine: 1,
    lift: -6,
  };
  return [
    ...stack(0, 0, 5, size, { h: 4, gap: 5, hiTop: false, lines: [0.3, 0.5, 0.7], lift: -2 }),
    { kind: 'line', style: 'guide', pts: [[lifted.u + lifted.w, lifted.v + lifted.d, liftZ], [lifted.u + lifted.w, lifted.v + lifted.d, 45]] },
    { kind: 'line', style: 'guide', pts: [[lifted.u, lifted.v + lifted.d, liftZ], [lifted.u, lifted.v + lifted.d, 45]] },
    lifted,
  ];
}

/** Vendor diligence: a trust-centre block with a checked questionnaire page drawn out of it. */
export function vendorScene(): Shape[] {
  const pageZ = 92;
  const page: SlabShape = {
    kind: 'slab',
    u: 10,
    v: 8,
    z: pageZ,
    w: 74,
    d: 58,
    h: 6,
    r: 8,
    hi: true,
    fill: true,
    ticks: [
      [0.2, 0.28],
      [0.2, 0.52],
      [0.2, 0.76],
    ],
    lines: [0.28, 0.52, 0.76],
    lift: -6,
  };
  return [
    { kind: 'slab', u: 104, v: -6, w: 36, d: 36, h: 30, r: 6, i: 1, lift: -2 },
    { kind: 'slab', u: -6, v: 96, w: 30, d: 30, h: 22, r: 6, i: 2, lift: -2 },
    { kind: 'slab', u: 0, v: 0, w: 94, d: 78, h: 46, r: 9, lift: -2 },
    { kind: 'line', style: 'guide', pts: [[page.u + page.w / 2, page.v + page.d / 2, pageZ], [page.u + page.w / 2, page.v + page.d / 2, 46]] },
    page,
  ];
}

/** Support KB: a docs stack wired to an agent block over an MCP route. */
export function supportScene(): Shape[] {
  const size = 62;
  return [
    { kind: 'slab', u: -10, v: -10, w: 220, d: 82, h: 4, r: 8 },
    ...stack(0, 0, 4, size, { z: 4, h: 4, gap: 5, hiTop: false, lines: [0.3, 0.5, 0.7], lift: -2 }),
    {
      kind: 'line',
      style: 'beam',
      pts: [[size + 4, size / 2, 4], [150, size / 2, 4]],
    },
    { kind: 'dot', at: [size + 4, size / 2, 4] },
    { kind: 'slab', u: 150, v: 6, w: 46, d: 46, h: 40, r: 7, hi: true, fill: true, lines: [0.4, 0.6], lift: -4 },
  ];
}

/** SEO agent: a site map grid with the agent's crawl route and a page it surfaced. */
export function seoScene(): Shape[] {
  const tiles = grid(5, 4, ['4,0', '0,3'], ['0,0', '2,1', '3,3']);
  const end = centre(3, 3);
  const page: SlabShape = {
    kind: 'slab',
    u: 3 * PITCH - 6,
    v: 3 * PITCH - 6,
    z: 54,
    w: 44,
    d: 44,
    h: 6,
    r: 7,
    hi: true,
    fill: true,
    lines: [0.35, 0.55, 0.75],
    lift: -5,
  };
  return [
    ...tiles,
    { kind: 'line', style: 'beam', pts: [centre(0, 0), centre(2, 0), centre(2, 1), centre(2, 3), end] },
    { kind: 'dot', at: centre(0, 0) },
    { kind: 'dot', at: centre(2, 1) },
    { kind: 'line', style: 'guide', pts: [[end[0], end[1], 54], end] },
    page,
  ];
}

/** Empty state: one plate waiting, with ghost plates where results will land. */
export function emptyScene(): Shape[] {
  return [
    { kind: 'slab', u: 0, v: 0, w: 64, d: 64, h: 6, r: 8 },
    { kind: 'slab', u: 0, v: 0, z: 22, w: 64, d: 64, h: 5, r: 8, ghost: true },
    { kind: 'slab', u: 0, v: 0, z: 40, w: 64, d: 64, h: 5, r: 8, ghost: true },
  ];
}

/** Setup state: a base with a dashed outline where the collection should be. */
export function setupScene(): Shape[] {
  return [
    { kind: 'slab', u: -8, v: -8, w: 96, d: 80, h: 5, r: 8 },
    { kind: 'slab', u: 6, v: 6, z: 5, w: 52, d: 52, h: 34, r: 7, ghost: true },
    { kind: 'slab', u: 64, v: 40, z: 5, w: 18, d: 18, h: 18, r: 4, hi: true, fill: true },
  ];
}

/** Loading state: plates lifting in sequence while the beam runs. */
export function loadingScene(): Shape[] {
  return [
    { kind: 'line', style: 'beam', pts: [[30, 30, 0], [30, 30, -28]] },
    ...stack(0, 0, 3, 60, { h: 5, gap: 6, lines: [0.35, 0.55, 0.75], lift: -5 }),
  ];
}

/** Error state: a single page with a broken beam. */
export function errorScene(): Shape[] {
  return [
    { kind: 'slab', u: 0, v: 0, w: 92, d: 70, h: 4, r: 8 },
    { kind: 'line', style: 'beam', pts: [[46, 35, 4], [46, 35, 18]] },
    { kind: 'line', style: 'beam', pts: [[46, 35, 26], [46, 35, 34]] },
    { kind: 'slab', u: 14, v: 10, z: 34, w: 64, d: 50, h: 6, r: 7, hi: true, fill: true, lines: [0.35, 0.6] },
  ];
}

export const demoScenes = {
  'competitor-research': competitorScene,
  'compliance-risk': complianceScene,
  'vendor-diligence': vendorScene,
  'support-kb': supportScene,
  'seo-agent': seoScene,
} as const;

export type DemoId = keyof typeof demoScenes;
