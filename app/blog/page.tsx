import type { Metadata } from "next";
import { BLOG_CATEGORIES, getAllPosts } from "../../src/blog/posts";
import { breadcrumbJsonLd, itemListJsonLd } from "../../src/seo/jsonld";
import { pageMetadata } from "../../src/seo/site";
import JsonLd from "../_landing/JsonLd";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import "../landing.css";
import "./blog.css";
import { BlogFigure } from "./BlogFigures";
import BlogIndexGrid from "./BlogIndexGrid";

export const runtime = "nodejs";
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Blog | Webcrawl",
  description:
    "Guides, benchmarks, and AEO research on open-source web crawling, Markdown extraction, and live web access for AI agents.",
  path: "/blog",
  markdownAlternate: true,
});

export default function BlogIndexPage() {
  const posts = getAllPosts();

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Webcrawl Blog",
      description:
        "Guides, comparisons, and AEO playbooks from the team building live web access for agents.",
      url: "https://webcrawl.app/blog",
    },
    itemListJsonLd({
      name: "Webcrawl blog posts",
      path: "/blog",
      items: posts.map((p) => ({ name: p.title, path: `/blog/${p.slug}` })),
    }),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
    ]),
  ];

  return (
    <div className="lp">
      <JsonLd data={jsonLd} />
      <SiteHeader />
      <main className="blog blog-wide">
        <header className="blog-index-head">
          <div>
            <p className="blog-kicker">
              <a href="/">Webcrawl</a>
              <span aria-hidden="true">/</span>
              <span>Blog</span>
            </p>
            <h1>Blog</h1>
            <p>
              Field notes, comparisons, and AEO guides from the team building live web access for
              agents. Looking for side-by-side matrices? See the{" "}
              <a href="/alternatives">alternatives hub</a> or run the{" "}
              <a href="/tools/agent-readiness-checker">agent readiness checker</a>.
            </p>
          </div>
          <div className="blog-index-head-art fig" aria-hidden="true">
            <BlogFigure kind="stack" className="blog-index-head-iso" />
          </div>
        </header>

        <BlogIndexGrid posts={posts} categories={BLOG_CATEGORIES} />
      </main>
      <SiteFooter />
    </div>
  );
}
