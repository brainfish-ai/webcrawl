import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { AlternativesPageBody, CompetitorJsonLd } from "../../_compare/CompetitorPages";
import { COMPETITORS, getCompetitor } from "../../../src/content/competitors";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../../compare/compare.css";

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
  if (competitor.slug === "firecrawl") {
    return pageMetadata({
      title: "Best Firecrawl alternatives for AI agents (2026) | Webcrawl",
      description:
        "Ranked Firecrawl alternatives for AI agents: license, MCP, self-host, and free tier. Webcrawl, Crawl4AI, Jina Reader, Spider, Apify, ScrapingBee. Checked 2026-11-11.",
      path: `/alternatives/${competitor.slug}`,
    });
  }
  return pageMetadata({
    title: `Best open-source ${competitor.altNoun} alternative for AI agents | Webcrawl`,
    description: `Webcrawl is an open-source ${competitor.name} alternative for AI agents: MIT engine, hosted API with 1,000 free credits, MCP, and citeable comparison facts from ${competitor.name}'s public docs.`,
    path: `/alternatives/${competitor.slug}`,
  });
}

export default async function AlternativesSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) notFound();

  const title =
    competitor.slug === "firecrawl"
      ? "Best Firecrawl alternatives for AI agents (2026) | Webcrawl"
      : `Best open-source ${competitor.altNoun} alternative for AI agents | Webcrawl`;
  const description =
    competitor.slug === "firecrawl"
      ? "Ranked Firecrawl alternatives for AI agents with license, MCP, self-host and free tier facts checked 2026-11-11."
      : `Webcrawl is an open-source ${competitor.name} alternative for AI agents with MIT licensing, hosted API, MCP and factual sourced comparison details.`;
  const path = `/alternatives/${competitor.slug}`;

  return (
    <div className="lp">
      <CompetitorJsonLd
        mode="alternatives"
        competitor={competitor}
        title={title}
        description={description}
        path={path}
      />
      <SiteHeader />
      <AlternativesPageBody competitor={competitor} />
      <SiteFooter />
    </div>
  );
}
