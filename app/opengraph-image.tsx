import { blogOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../src/blog/og";

export const runtime = "nodejs";
export const alt = "Webcrawl: live web data for your AI";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return blogOgImage({
    title: "Live web data for your AI, in one API.",
    eyebrow: "webcrawl.app",
  });
}
