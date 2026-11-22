import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  formatPostDate,
  formatReadingTime,
  getAllPosts,
  getPost,
} from "../../../src/blog/posts";
import JsonLd from "../../_landing/JsonLd";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { blogPostingJsonLd, breadcrumbJsonLd, faqPageJsonLd } from "../../../src/seo/jsonld";
import "../../landing.css";
import "../blog.css";
import AuthorCard from "../AuthorCard";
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

  const readLabel = formatReadingTime(post.readingMinutes);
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
      <main className="blog">
        <article>
          <header className="blog-article-head">
            <p className="blog-kicker">
              <a href="/blog">Blog</a>
              <span aria-hidden="true">/</span>
              <span>
                <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                {" · "}
                {readLabel}
              </span>
            </p>
            <h1>{post.title}</h1>
            <p className="blog-article-dek">{post.description}</p>
            <p className="blog-article-links">
              <a href="/compare/firecrawl">Compare to Firecrawl</a>
              {" · "}
              <a href="/docs">Docs</a>
            </p>
          </header>

          <PostBody body={post.body} slug={post.slug} />

          <AuthorCard />

          <footer className="blog-foot">
            <a href="/blog">← All posts</a>
            <a href="https://github.com/brainfish-ai/webcrawl-anything" target="_blank" rel="noopener noreferrer">
              Star on GitHub
            </a>
          </footer>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
