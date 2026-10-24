import { box, P, path } from "./iso";
import { build, Figure, type Fig, type Part } from "./Figures";

// Isometric figure for sign in / sign up: a vault whose lid lifts out (violet) above a stack of credit tiles.
// The still frame is the thumbnail: the lid is already lifted and the tiles are staggered.

export const AUTH: Fig = (() => {
  const parts: Part[] = [];
  parts.push({ solid: box(-10, -10, 150, 100, -4, 0, 10), i: 4, depth: -100 });
  // the vault
  parts.push({ solid: box(8, 8, 88, 88, 0, 34, 9), i: 1, lift: 2, depth: 0 });
  parts.push({ solid: box(18, 18, 78, 78, 34, 35, 6), i: 1, lift: 2, depth: 1 });
  // the lid, pulled up out of the vault, held by four dashed posts
  const guide = [
    [78, 78],
    [18, 78],
    [78, 18],
  ]
    .map(([x, y]) => path([P(x, y, 35), P(x, y, 62)]))
    .join("");
  // a keyhole on the lid: a short bar and a dot
  const key = path([P(48, 42, 66), P(48, 56, 66)]) + path([P(41, 56, 66), P(55, 56, 66)]);
  parts.push({
    solid: box(18, 18, 78, 78, 62, 66, 7),
    hi: true,
    lift: -16,
    i: 0,
    guide,
    extra: key,
    depth: 5,
  });
  // credit tiles, stacked unevenly beside the vault
  const counts = [4, 3, 2];
  counts.forEach((n, s) => {
    const x0 = 100;
    const y0 = 8 + s * 30;
    for (let k = 0; k < n; k++) {
      parts.push({
        solid: box(x0, y0, x0 + 40, y0 + 24, k * 6, k * 6 + 4, 3),
        i: 2 + s,
        lift: -k * 1.5,
        depth: 10 + s * 3 + k,
      });
    }
  });
  return build(parts, 10, 18);
})();

export default function AuthFigure() {
  return <Figure fig={AUTH} className="iso-auth" />;
}
