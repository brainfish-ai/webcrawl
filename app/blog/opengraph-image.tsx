import { blogOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../src/blog/og";

export const runtime = "nodejs";
export const alt = "Webcrawl Blog";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return blogOgImage({
    title: "Updates from the team building live web access for agents.",
    eyebrow: "webcrawl.app/blog",
  });
}
