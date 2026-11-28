import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { ComparePageBody, CompetitorJsonLd } from "../../_compare/CompetitorPages";
import {
  COMPETITORS,
  EXA_COMPARE_DESCRIPTION,
  EXA_COMPARE_TITLE,
  FIRECRAWL_COMPARE_DESCRIPTION,
  FIRECRAWL_COMPARE_TITLE,
  JINA_COMPARE_DESCRIPTION,
  JINA_COMPARE_TITLE,
  TAVILY_COMPARE_DESCRIPTION,
  TAVILY_COMPARE_TITLE,
  getCompetitor,
  SCRAPERAPI_COMPARE_DESCRIPTION,
  SCRAPERAPI_COMPARE_TITLE,
  SCRAPLING_COMPARE_DESCRIPTION,
  SCRAPLING_COMPARE_TITLE,
  SERPAPI_COMPARE_DESCRIPTION,
  SERPAPI_COMPARE_TITLE,
} from "../../../src/content/competitors";
import { brandedPageTitle, pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../compare.css";

export const runtime = "nodejs";
export const revalidate = 3600;

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: c.slug }));
}

function compareMeta(competitor: NonNullable<ReturnType<typeof getCompetitor>>) {
  if (competitor.slug === "firecrawl") {
    return {
      title: FIRECRAWL_COMPARE_TITLE,
      description: FIRECRAWL_COMPARE_DESCRIPTION,
    };
  }
  if (competitor.slug === "tavily") {
    return {
      title: TAVILY_COMPARE_TITLE,
      description: TAVILY_COMPARE_DESCRIPTION,
    };
  }
  if (competitor.slug === "serpapi") {
    return {
      title: SERPAPI_COMPARE_TITLE,
      description: SERPAPI_COMPARE_DESCRIPTION,
    };
  }
  if (competitor.slug === "scrapling") {
    return {
      title: SCRAPLING_COMPARE_TITLE,
      description: SCRAPLING_COMPARE_DESCRIPTION,
    };
  }
  if (competitor.slug === "scraperapi") {
    return {
      title: SCRAPERAPI_COMPARE_TITLE,
      description: SCRAPERAPI_COMPARE_DESCRIPTION,
    };
  }
  if (competitor.slug === "exa") {
    return {
      title: EXA_COMPARE_TITLE,
      description: EXA_COMPARE_DESCRIPTION,
    };
  }
  if (competitor.slug === "jina-reader") {
    return {
      title: JINA_COMPARE_TITLE,
      description: JINA_COMPARE_DESCRIPTION,
    };
  }
  return {
    title: `Webcrawl vs ${competitor.name}`,
    description: `Factual Webcrawl vs ${competitor.name} comparison: open source, self-hosting, MCP, pricing model and capabilities, with sources. Checked ${competitor.pricingChecked}.`,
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
  const { title, description } = compareMeta(competitor);
  return pageMetadata({
    title,
    description,
    path: `/compare/${competitor.slug}`,
    markdownAlternate: true,
  });
}

export default async function CompareSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = getCompetitor(slug);
  if (!competitor) notFound();

  const { title: baseTitle, description } = compareMeta(competitor);
  const title = brandedPageTitle(baseTitle);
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
