import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../src/blog/og";

export const runtime = "nodejs";
export const alt = "Webcrawl integrations";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return compareOgImage({
    title: "Integrations for agents and automation",
    eyebrow: "webcrawl.app/integrations",
    pathLabel: "webcrawl.app/integrations",
  });
}
