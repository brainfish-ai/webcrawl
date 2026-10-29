import { box, fit, P, path, type Pt, type Solid } from "./iso";

// Agents page hero: one isometric row that reads left to right.
// 01 your agent asks -> 02 webcrawl browses -> 03 the live web is read -> 04 a clean answer lands back on the agent.
// Stations sit on the x = -y diagonal so they line up horizontally on screen. Paths are computed at module load.

type Piece = { solid: Solid; hi?: boolean; extra?: string };

const C = [0, 92, 184] as const; // station centres (world x; y = -x)
const at = (c: number, dx: number, dy: number, z: number): Pt => P(c + dx, -c + dy, z);
const sx = (c: number) => at(c, 0, 0, 0)[0];

function station(c: number, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, r = 4): Solid {
  return box(c + x0, -c + y0, c + x1, -c + y1, z0, z1, r);
}

// 01 Agent: a desk plate, a screen, and a prompt line on the screen.
const AGENT: Piece[] = [
  { solid: station(C[0], -28, -28, 28, 28, 0, 5, 6) },
  {
    solid: station(C[0], -22, -4, 22, 2, 5, 40, 3),
    hi: true,
    extra: path([at(C[0], -14, 2, 30), at(C[0], 12, 2, 30)]) + path([at(C[0], -14, 2, 22), at(C[0], 4, 2, 22)]),
  },
];

// 02 webcrawl: a stepped engine with three ports on top (MCP, API, CLI).
const CORE: Piece[] = [
  { solid: station(C[1], -32, -32, 32, 32, 0, 10, 6) },
  { solid: station(C[1], -24, -24, 24, 24, 10, 30, 5), hi: true },
  ...[-14, 0, 14].map((d) => ({ solid: station(C[1], d - 4, -4 - d, d + 4, 4 - d, 30, 36, 2) })),
];

// 03 Live web: a block of pages with uneven heights; the one being read is highlighted.
const H = [
  [12, 6, 16],
  [8, 20, 10],
  [14, 9, 5],
];
const WEB: Piece[] = [];
for (let gx = 0; gx < 3; gx++) {
  for (let gy = 0; gy < 3; gy++) {
    const x0 = -36 + gx * 25;
    const y0 = -36 + gy * 25;
    WEB.push({ solid: station(C[2], x0, y0, x0 + 21, y0 + 21, 0, H[gx][gy], 3), hi: gx === 1 && gy === 1 });
  }
}

// 04 Answer: a clean data plate floating above the agent, with three rows of fields.
const AZ = 66;
const ANSWER: Piece = {
  solid: station(C[0], -24, -18, 24, 18, AZ - 3, AZ, 4),
  hi: true,
  extra: [-9, 0, 9].map((y, k) => path([at(C[0], -16, y, AZ), at(C[0], k === 1 ? 6 : 14, y, AZ)])).join(""),
};

const PIECES = [...AGENT, ...CORE, ...WEB, ANSWER];
const PTS = PIECES.flatMap((p) => p.solid.pts);
const [vx, vy, vw, vh] = fit(PTS, 30).split(" ").map(Number);
// Extra room above for the 04 tag and below for the step labels.
const VIEWBOX = `${vx - 20} ${vy - 62} ${vw + 40} ${vh + 114}`;

// Request runs along the ground under the stations; the answer arcs back from the web to the floating plate.
const GROUND = `M${sx(C[0])} 0H${sx(C[2])}`;
const [ax, ay] = at(C[0], 0, 0, AZ + 6);
const [wx, wy] = at(C[2], 0, 0, 26);
const RETURN = `M${wx} ${wy}Q${(ax + wx) / 2} ${Math.min(ay, wy) - 70} ${ax + 22} ${ay - 2}`;

const LABEL_Y = 52;
const LABELS = [
  { x: sx(C[0]), no: "01", title: "Your agent asks", sub: "\u201cCheapest Sony XM5?\u201d" },
  { x: sx(C[1]), no: "02", title: "webcrawl browses", sub: "MCP \u00b7 API \u00b7 CLI" },
  { x: sx(C[2]), no: "03", title: "Reads the live web", sub: "Renders, unblocks, extracts" },
];

function Solids({ list }: { list: Piece[] }) {
  return (
    <>
      {list.map((p, k) => (
        <g key={k} className={p.hi ? "is-hi" : undefined}>
          <path className="story-sil" d={p.solid.sil} />
          <path className="story-crease" d={p.solid.crease} />
          {p.extra ? <path className="story-extra" d={p.extra} /> : null}
        </g>
      ))}
    </>
  );
}

export default function AgentStory() {
  return (
    <svg
      className="agents-story"
      viewBox={VIEWBOX}
      role="img"
      aria-label="Your agent asks a question, webcrawl browses the live web for it, and a clean structured answer comes back to the agent."
    >
      <path className="story-flow" d={GROUND} />
      <path className="story-return" d={RETURN} />
      <circle className="story-packet" r="3.5">
        <animateMotion dur="3.2s" repeatCount="indefinite" path={GROUND} />
      </circle>
      <circle className="story-packet story-packet-back" r="3.5">
        <animateMotion dur="3.2s" begin="1.6s" repeatCount="indefinite" path={RETURN} />
      </circle>

      <Solids list={AGENT} />
      <Solids list={CORE} />
      <Solids list={WEB} />
      <Solids list={[ANSWER]} />

      <g className="story-tag story-tag-answer" transform={`translate(${ax} ${ay - 62})`} textAnchor="middle">
        <text className="story-no">04</text>
        <text className="story-title" y="15">Clean answer</text>
        <text className="story-sub" y="29">Structured JSON, with sources</text>
      </g>

      {LABELS.map((l) => (
        <g key={l.no} className="story-tag" transform={`translate(${l.x} ${LABEL_Y})`} textAnchor="middle">
          <text className="story-no">{l.no}</text>
          <text className="story-title" y="15">{l.title}</text>
          <text className="story-sub" y="29">{l.sub}</text>
        </g>
      ))}
    </svg>
  );
}
