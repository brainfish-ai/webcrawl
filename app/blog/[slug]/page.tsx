import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import {
  extractHeadings,
  formatPostDate,
  formatReadingTime,
  getAllPosts,
  getPost,
  getRelatedPosts,
} from "../../../src/blog/posts";
import JsonLd from "../../_landing/JsonLd";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { fetchGithubStarCount } from "../../../src/github-stars";
import { blogPostingJsonLd, breadcrumbJsonLd, faqPageJsonLd } from "../../../src/seo/jsonld";
import "../../landing.css";
import "../../docs/docs.css";
import "../blog.css";
import AuthorCard from "../AuthorCard";
import BlogCta from "../BlogCta";
import { BlogFigure } from "../BlogFigures";
import { BrandStrip } from "../BrandLogo";
import PostBody from "../PostBody";

export const runtime = "nodejs";
export const revalidate = 3600;

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: "Post not found" };

  const branded = `${post.title} | Webcrawl`;
  return {
    title: post.title,
    description: post.description,
    authors: [{ name: post.author }],
    alternates: {
      canonical: post.canonical,
      types: {
        "text/markdown": `${post.canonical}.md`,
      },
    },
    openGraph: {
      title: branded,
      description: post.description,
      url: post.canonical,
      siteName: "Webcrawl",
      type: "article",
      publishedTime: post.date,
      modifiedTime: post.dateModified,
      authors: [post.author],
    },
    twitter: {
      card: "summary_large_image",
      title: branded,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const starCount = await fetchGithubStarCount();
  const readLabel = formatReadingTime(post.readingMinutes);
  const headings = extractHeadings(post.body).filter((h) => h.depth === 2);
  const related = getRelatedPosts(post, 3);
  const showUpdated = post.dateModified && post.dateModified !== post.date;
  const hasInlineLogos = /\{\{logos:/.test(post.body);

  const jsonLd = [
    blogPostingJsonLd({
      title: post.title,
      description: post.description,
      canonical: post.canonical,
      date: post.date,
      dateModified: post.dateModified,
      author: post.author,
      image: post.image,
    }),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
      { name: post.title, path: `/blog/${post.slug}` },
    ]),
    ...(post.faqs.length
      ? [faqPageJsonLd(post.faqs.map((f) => [f.question, f.answer] as const))]
      : []),
  ];

  return (
    <div className="lp">
      <JsonLd data={jsonLd} />
      <SiteHeader />
      <main className="blog blog-wide">
        <article>
          <header className="blog-post-hero">
            <div className="blog-post-hero-copy">
              <p className="blog-kicker">
                <a href="/blog">Blog</a>
                <span aria-hidden="true">/</span>
                <span className="blog-cat-chip">{post.category}</span>
              </p>
              <h1>{post.title}</h1>
              <p className="blog-article-dek">{post.description}</p>
              <div className="blog-post-meta">
                <span>
                  Published <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                </span>
                {showUpdated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Checked <time dateTime={post.dateModified}>{formatPostDate(post.dateModified)}</time>
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{readLabel}</span>
              </div>
              {post.brands.length > 0 && !hasInlineLogos && (
                <div className="blog-hero-brands">
                  <BrandStrip keys={post.brands} />
                </div>
              )}
            </div>
            <div className="blog-post-hero-art fig" aria-hidden="true">
              <BlogFigure kind={post.figure} className="blog-hero-iso" />
            </div>
          </header>

          {post.tldr && (
            <aside className="blog-tldr" aria-label="TL;DR">
              <p className="blog-tldr-label">Quick answer</p>
              <p className="blog-tldr-text">{post.tldr}</p>
            </aside>
          )}

          <BlogCta starCount={starCount} slug={post.slug} placement="top" />

          <div className="blog-layout">
            <div className="blog-main-col">
              <PostBody body={post.body} slug={post.slug} />
              <BlogCta starCount={starCount} slug={post.slug} placement="end" />
              <AuthorCard />
            </div>

            {headings.length >= 2 && (
              <aside className="blog-toc" aria-label="Table of contents">
                <p className="blog-toc-title">On this page</p>
                <ol>
                  {headings.map((h) => (
                    <li key={h.id}>
                      <a href={`#${h.id}`}>{h.text}</a>
                    </li>
                  ))}
                </ol>
              </aside>
            )}
          </div>

          {related.length > 0 && (
            <section className="blog-related" aria-label="Related articles">
              <h2>More from the Webcrawl blog</h2>
              <div className="blog-related-grid">
                {related.map((item) => (
                  <a key={item.slug} href={`/blog/${item.slug}`} className="blog-card blog-card-sm">
                    <div className="blog-card-art fig" aria-hidden="true">
                      <BlogFigure kind={item.figure} className="blog-card-iso" />
                    </div>
                    <div className="blog-card-body">
                      <span className="blog-cat-chip">{item.category}</span>
                      <h3>{item.title}</h3>
                      <span className="blog-card-more">
                        Read <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}

          <footer className="blog-foot">
            <a href="/blog">← All posts</a>
            <div className="blog-foot-links">
              <a href="/tools/agent-readiness-checker">Agent readiness checker</a>
              <a
                href="https://github.com/brainfish-ai/webcrawl"
                target="_blank"
                rel="noopener noreferrer"
              >
                Star on GitHub
              </a>
            </div>
          </footer>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
