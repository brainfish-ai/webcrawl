/**
 * Renders the sign-in isometric figure to a PNG for emails.
 * Email clients (Gmail, Outlook) strip inline SVG, so the figure ships as a hosted image.
 *
 *   npx tsx scripts/render-email-figure.ts
 *
 * Output: public/email/otp-figure.png (2x, displayed at WIDTH css px).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { AUTH } from "../app/_landing/AuthFigure";

const WIDTH = 480; // css px in the email
const SCALE = 2; // retina
const LINE = "#7d7690";
const DIM = "#c4bdd0";
const HI = "#6236e8";
const GROUND = "#ffffff";

const [, , vbW] = AUTH.viewBox.split(" ").map(Number);
// 1 css px hairline, expressed in viewBox units.
const sw = (vbW / WIDTH).toFixed(3);

const body = AUTH.parts
  .map((p) => {
    const stroke = p.hi ? HI : LINE;
    return [
      p.guide && `<path d="${p.guide}" fill="none" stroke="${DIM}" stroke-width="${sw}" stroke-dasharray="${(+sw * 3).toFixed(2)} ${(+sw * 3).toFixed(2)}"/>`,
      p.solid.sil && `<path d="${p.solid.sil}" fill="${GROUND}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
      p.solid.crease && `<path d="${p.solid.crease}" fill="none" stroke="${p.hi ? HI : DIM}" stroke-width="${sw}" stroke-linecap="round" opacity="${p.hi ? 0.55 : 1}"/>`,
      p.extra && `<path d="${p.extra}" fill="none" stroke="${p.hi ? HI : DIM}" stroke-width="${sw}" stroke-linecap="round"/>`,
    ]
      .filter(Boolean)
      .join("");
  })
  .join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${AUTH.viewBox}">${body}</svg>`;

const out = path.join(process.cwd(), "public/email/otp-figure.png");
fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp(Buffer.from(svg), { density: 72 * ((WIDTH * SCALE) / vbW) })
  .resize({ width: WIDTH * SCALE })
  .flatten({ background: GROUND })
  .png({ compressionLevel: 9, palette: true })
  .toFile(out);

const meta = await sharp(out).metadata();
console.log(`wrote ${out} ${meta.width}x${meta.height} (${fs.statSync(out).size} bytes)`);
