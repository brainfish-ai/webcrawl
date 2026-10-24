/**
 * Regenerate app/icon.svg (favicon) from the Lift mark geometry in
 * app/_landing/Logo.tsx, so the favicon never drifts from the site mark.
 *
 *   npx tsx scripts/render-icon.ts
 *
 * Favicons can't use CSS variables or non-scaling strokes reliably, so colours
 * and stroke width are baked in. Ink tile, light lines, violet lifted plate.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MARKS } from "../app/_landing/Logo";

const INK = "#1b1631";
const LINE = "#d6d0e6";
const DIM = "#5a5274";
const HI = "#a98bff";

const g = MARKS.lift;
const [vx, vy, vw, vh] = g.viewBox.split(" ").map(Number);
// Square tile with the mark centred and ~16% padding.
const side = Math.max(vw, vh) * 1.32;
const ox = vx - (side - vw) / 2;
const oy = vy - (side - vh) / 2;
const SW = (side / 64) * 2.2; // ≈ 2.2px at 64px, still visible at 16px
const r = side * 0.22;

const layers = g.layers
  .map((l) => {
    if (l.kind === "solid") {
      const stroke = l.hi ? HI : LINE;
      return (
        `<path d="${l.s.sil}" fill="${INK}" stroke="${stroke}"/>` +
        `<path d="${l.s.crease}" fill="none" stroke="${l.hi ? HI : DIM}"${l.hi ? ' opacity=".5"' : ""}/>`
      );
    }
    const stroke = l.tone === "hi" ? HI : l.tone === "dim" ? DIM : LINE;
    return `<path d="${l.d}" fill="none" stroke="${stroke}"${l.dash ? ` stroke-dasharray="${SW} ${SW * 1.2}"` : ""}/>`;
  })
  .join("");

const f = (n: number) => +n.toFixed(2);
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(ox)} ${f(oy)} ${f(side)} ${f(side)}">` +
  `<rect x="${f(ox)}" y="${f(oy)}" width="${f(side)}" height="${f(side)}" rx="${f(r)}" fill="${INK}"/>` +
  `<g stroke-width="${f(SW)}" stroke-linejoin="round" stroke-linecap="round">${layers}</g></svg>\n`;

const out = fileURLToPath(new URL("../app/icon.svg", import.meta.url));
writeFileSync(out, svg);
console.log(`wrote ${out} (${svg.length} bytes)`);
