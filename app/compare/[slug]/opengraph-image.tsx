import { notFound } from "next/navigation";
import {
  COMPETITORS,
  EXA_COMPARE_TITLE,
  FIRECRAWL_COMPARE_TITLE,
  JINA_COMPARE_TITLE,
  TAVILY_COMPARE_TITLE,
  getCompetitor,
  SCRAPERAPI_COMPARE_TITLE,
  SCRAPLING_COMPARE_TITLE,
  SERPAPI_COMPARE_TITLE,
} from "../../../src/content/competitors";
import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../../src/blog/og";

export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: c.slug }));
}

function compareOgTitle(competitor: NonNullable<ReturnType<typeof getCompetitor>>) {
  if (competitor.slug === "firecrawl") return FIRECRAWL_COMPARE_TITLE;
  if (competitor.slug === "tavily") return TAVILY_COMPARE_TITLE;
  if (competitor.slug === "serpapi") return SERPAPI_COMPARE_TITLE;
  if (competitor.slug === "scrapling") return SCRAPLING_COMPARE_TITLE;
  if (competitor.slug === "scraperapi") return SCRAPERAPI_COMPARE_TITLE;
  if (competitor.slug === "exa") return EXA_COMPARE_TITLE;
  if (competitor.slug === "jina-reader") return JINA_COMPARE_TITLE;
  return `Webcrawl vs ${competitor.name}`;
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) notFound();
  return compareOgImage({
    title: compareOgTitle(competitor),
    eyebrow: "webcrawl.app/compare",
    pathLabel: `webcrawl.app/compare/${competitor.slug}`,
  });
}
