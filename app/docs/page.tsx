import type { Metadata } from "next";
import { getDocsPage } from "../../src/content/docs-pages";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "./docs.css";
import DocsShell from "./DocsShell";

export const runtime = "nodejs";
export const revalidate = 3600;

const page = getDocsPage("overview")!;

export const metadata: Metadata = pageMetadata({
  title: page.title,
  description: page.description,
  path: page.href,
  markdownAlternate: true,
});

export default function DocsPage() {
  return <DocsShell page={page} />;
}
