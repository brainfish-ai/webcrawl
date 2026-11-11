import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../src/blog/og";

export const runtime = "nodejs";
export const alt = "Webcrawl glossary";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return compareOgImage({
    title: "Web crawling glossary",
    eyebrow: "webcrawl.app/glossary",
    pathLabel: "webcrawl.app/glossary",
  });
}
