import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  absoluteUrl,
  formatPostDate,
  getAllPosts,
  getPost,
} from "../../../src/blog/posts";
import SiteFooter from "../../_landing/SiteFooter";
import SiteHeader from "../../_landing/SiteHeader";
import { getSsrUser } from "../../session";
import "../../landing.css";
import "../blog.css";
import PostBody from "../PostBody";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: "Post not found | Webcrawl" };

  const image = absoluteUrl(post.image);
  return {
    title: `${post.title} | Webcrawl`,
    description: post.description,
    authors: [{ name: post.author }],
    alternates: { canonical: post.canonical },
    openGraph: {
      title: post.title,
      description: post.description,
      url: post.canonical,
      siteName: "Webcrawl",
      type: "article",
      publishedTime: post.date,
      authors: [post.author],
      images: [{ url: image, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
      images: [image],
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const user = await getSsrUser();

  return (
    <div className="lp">
      <SiteHeader signedIn={!!user} />
      <main className="blog">
        <article>
          <header className="blog-article-head">
            <p className="blog-kicker">
              <a href="/blog">Blog</a>
              <span aria-hidden="true">/</span>
              <span>{formatPostDate(post.date)}</span>
            </p>
            <h1>{post.title}</h1>
            <p className="blog-article-dek">{post.description}</p>
            <div className="blog-byline">
              <strong>{post.author}</strong>
              {post.authorRole ? <span>{post.authorRole}</span> : null}
              <span className="sep" aria-hidden="true">
                ·
              </span>
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
            </div>
          </header>

          <PostBody body={post.body} slug={post.slug} />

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
