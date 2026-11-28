import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { AlternativesPageBody, CompetitorJsonLd } from "../../_compare/CompetitorPages";
import {
  COMPETITORS,
  EXA_ALTERNATIVES_DESCRIPTION,
  EXA_ALTERNATIVES_TITLE,
  JINA_ALTERNATIVES_DESCRIPTION,
  JINA_ALTERNATIVES_TITLE,
  TAVILY_ALTERNATIVES_DESCRIPTION,
  TAVILY_ALTERNATIVES_TITLE,
  getCompetitor,
  SCRAPERAPI_ALTERNATIVES_DESCRIPTION,
  SCRAPERAPI_ALTERNATIVES_TITLE,
  SCRAPLING_ALTERNATIVES_DESCRIPTION,
  SCRAPLING_ALTERNATIVES_TITLE,
  SERPAPI_ALTERNATIVES_DESCRIPTION,
  SERPAPI_ALTERNATIVES_TITLE,
} from "../../../src/content/competitors";
import { brandedPageTitle, pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../../compare/compare.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: c.slug }));
}

function alternativesMeta(competitor: NonNullable<ReturnType<typeof getCompetitor>>) {
  if (competitor.slug === "firecrawl") {
    return {
      title: "Best Firecrawl alternatives for AI agents (2026)",
      description:
        "Ranked Firecrawl alternatives for AI agents: license, MCP, self-host, and free tier. Webcrawl, Crawl4AI, Jina Reader, Spider, Apify, ScrapingBee. Checked 2026-11-13.",
    };
  }
  if (competitor.slug === "tavily") {
    return {
      title: TAVILY_ALTERNATIVES_TITLE,
      description: TAVILY_ALTERNATIVES_DESCRIPTION,
    };
  }
  if (competitor.slug === "serpapi") {
    return {
      title: SERPAPI_ALTERNATIVES_TITLE,
      description: SERPAPI_ALTERNATIVES_DESCRIPTION,
    };
  }
  if (competitor.slug === "scrapling") {
    return {
      title: SCRAPLING_ALTERNATIVES_TITLE,
      description: SCRAPLING_ALTERNATIVES_DESCRIPTION,
    };
  }
  if (competitor.slug === "scraperapi") {
    return {
      title: SCRAPERAPI_ALTERNATIVES_TITLE,
      description: SCRAPERAPI_ALTERNATIVES_DESCRIPTION,
    };
  }
  if (competitor.slug === "exa") {
    return {
      title: EXA_ALTERNATIVES_TITLE,
      description: EXA_ALTERNATIVES_DESCRIPTION,
    };
  }
  if (competitor.slug === "jina-reader") {
    return {
      title: JINA_ALTERNATIVES_TITLE,
      description: JINA_ALTERNATIVES_DESCRIPTION,
    };
  }
  return {
    title: `Best open-source ${competitor.altNoun} alternative for AI agents`,
    description: `Webcrawl is an open-source ${competitor.name} alternative for AI agents: MIT engine, hosted API with 1,000 free credits, MCP, and citeable comparison facts from ${competitor.name}'s public docs.`,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) return {};
  const { title, description } = alternativesMeta(competitor);
  return pageMetadata({
    title,
    description,
    path: `/alternatives/${competitor.slug}`,
  });
}

export default async function AlternativesSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) notFound();

  const { title: baseTitle, description } = alternativesMeta(competitor);
  const title = brandedPageTitle(baseTitle);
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
