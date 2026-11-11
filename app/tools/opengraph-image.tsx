import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../src/blog/og";

export const runtime = "nodejs";
export const alt = "Free web scraping tools on Webcrawl";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return compareOgImage({
    title: "Free web scraping tools",
    eyebrow: "webcrawl.app/tools",
    pathLabel: "webcrawl.app/tools",
  });
}
