import { notFound } from "next/navigation";
import { COMPETITORS, FIRECRAWL_COMPARE_TITLE, getCompetitor } from "../../../src/content/competitors";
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
    title: competitor.slug === "firecrawl" ? FIRECRAWL_COMPARE_TITLE : `Webcrawl vs ${competitor.name}`,
    eyebrow: "webcrawl.app/compare",
    pathLabel: `webcrawl.app/compare/${competitor.slug}`,
  });
}
