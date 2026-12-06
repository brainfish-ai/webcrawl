import { notFound } from "next/navigation";
import {
  COMPETITORS,
  EXA_ALTERNATIVES_TITLE,
  FIRECRAWL_ALTERNATIVES_TITLE,
  JINA_ALTERNATIVES_TITLE,
  TAVILY_ALTERNATIVES_TITLE,
  getCompetitor,
  SCRAPERAPI_ALTERNATIVES_TITLE,
  SCRAPLING_ALTERNATIVES_TITLE,
  SERPAPI_ALTERNATIVES_TITLE,
} from "../../../src/content/competitors";
import { compareOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../../src/blog/og";

export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: c.slug }));
}

function alternativesOgTitle(competitor: NonNullable<ReturnType<typeof getCompetitor>>) {
  if (competitor.slug === "firecrawl") return FIRECRAWL_ALTERNATIVES_TITLE;
  if (competitor.slug === "tavily") return TAVILY_ALTERNATIVES_TITLE;
  if (competitor.slug === "serpapi") return SERPAPI_ALTERNATIVES_TITLE;
  if (competitor.slug === "scrapling") return SCRAPLING_ALTERNATIVES_TITLE;
  if (competitor.slug === "scraperapi") return SCRAPERAPI_ALTERNATIVES_TITLE;
  if (competitor.slug === "exa") return EXA_ALTERNATIVES_TITLE;
  if (competitor.slug === "jina-reader") return JINA_ALTERNATIVES_TITLE;
  return `Best open-source ${competitor.altNoun} alternative`;
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) notFound();
  return compareOgImage({
    title: alternativesOgTitle(competitor),
    eyebrow: "webcrawl.app/alternatives",
    pathLabel: `webcrawl.app/alternatives/${competitor.slug}`,
  });
}
