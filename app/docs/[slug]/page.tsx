import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DOCS_PAGES, getDocsPage } from "../../../src/content/docs-pages";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../docs.css";
import DocsShell from "../DocsShell";

export const runtime = "nodejs";
export const revalidate = 3600;

export function generateStaticParams() {
  return DOCS_PAGES.filter((p) => p.slug !== "overview").map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = getDocsPage(slug);
  if (!page || page.slug === "overview") return {};
  return pageMetadata({
    title: page.title,
    description: page.description,
    path: page.href,
    markdownAlternate: true,
  });
}

export default async function DocsSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = getDocsPage(slug);
  if (!page || page.slug === "overview") notFound();
  return <DocsShell page={page} />;
}
