import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../src/blog/og";

export const runtime = "nodejs";
export const alt = "Open-source alt to ScraperAPI, Zyte and more";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return compareOgImage({
    title: "Free open-source alternative to paid scraping APIs",
    eyebrow: "webcrawl.app/alternatives",
    pathLabel: "webcrawl.app/alternatives",
  });
}
