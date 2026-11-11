import { notFound } from "next/navigation";
import { COMPETITORS, getCompetitor } from "../../../src/content/competitors";
import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../../src/blog/og";

export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: c.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) notFound();
  return compareOgImage({
    title: `Best open-source ${competitor.altNoun} alternative`,
    eyebrow: "webcrawl.app/alternatives",
    pathLabel: `webcrawl.app/alternatives/${competitor.slug}`,
  });
}
