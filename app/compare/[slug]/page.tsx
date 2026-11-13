import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { ComparePageBody, CompetitorJsonLd } from "../../_compare/CompetitorPages";
import { COMPETITORS, getCompetitor } from "../../../src/content/competitors";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../compare.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) return {};
  const title =
    competitor.slug === "firecrawl"
      ? "Open-source Firecrawl alternative"
      : `Webcrawl vs ${competitor.name}`;
  return pageMetadata({
    title,
    description: `Factual Webcrawl vs ${competitor.name} comparison: open source, self-hosting, MCP, pricing model and capabilities, with sources. Checked ${competitor.pricingChecked}.`,
    path: `/compare/${competitor.slug}`,
    markdownAlternate: true,
  });
}

export default async function CompareSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) notFound();

  const title =
    competitor.slug === "firecrawl"
      ? "Open-source Firecrawl alternative | Webcrawl"
      : `Webcrawl vs ${competitor.name} | Webcrawl`;
  const description = `Factual Webcrawl vs ${competitor.name} comparison: open source, self-hosting, MCP, pricing model and capabilities, with sources.`;
  const path = `/compare/${competitor.slug}`;

  return (
    <div className="lp">
      <CompetitorJsonLd
        mode="compare"
        competitor={competitor}
        title={title}
        description={description}
        path={path}
      />
      <SiteHeader />
      <ComparePageBody competitor={competitor} />
      <SiteFooter />
    </div>
  );
}
