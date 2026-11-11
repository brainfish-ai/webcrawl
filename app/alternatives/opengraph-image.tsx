import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../src/blog/og";

export const runtime = "nodejs";
export const alt = "Webcrawl alternatives and comparisons";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return compareOgImage({
    title: "Open-source alternatives and comparisons",
    eyebrow: "webcrawl.app/alternatives",
    pathLabel: "webcrawl.app/alternatives",
  });
}