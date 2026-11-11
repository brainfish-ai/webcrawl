import type { Metadata } from "next";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { formatPostDate, formatReadingTime, getAllPosts } from "../../src/blog/posts";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { getSsrUser } from "../session";
import "../landing.css";
import "./blog.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog | Webcrawl",
  description: "Notes on open-source web crawling for agents, hosting on Vercel, and the webcrawl.app product.",
  alternates: { canonical: "https://webcrawl.app/blog" },
  openGraph: {
    title: "Blog | Webcrawl",
    description: "Notes on open-source web crawling for agents, hosting on Vercel, and the webcrawl.app product.",
    url: "https://webcrawl.app/blog",
    siteName: "Webcrawl",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog | Webcrawl",
    description: "Notes on open-source web crawling for agents, hosting on Vercel, and the webcrawl.app product.",
  },
};

export default async function BlogIndexPage() {
  const user = await getSsrUser();
  const posts = getAllPosts();

  return (
    <div className="lp">
      <SiteHeader signedIn={!!user} />
      <main className="blog">
        <header className="blog-index-head">
          <p className="blog-kicker">
            <a href="/">Webcrawl</a>
            <span aria-hidden="true">/</span>
            <span>Blog</span>
          </p>
          <h1>Blog</h1>
          <p>Updates from the team building live web access for agents.</p>
        </header>

        {posts.length === 0 ? (
          <p className="blog-empty">No posts yet.</p>
        ) : (
          <ul className="blog-list">
            {posts.map((post) => (
              <li key={post.slug} className="blog-list-item">
                <div className="blog-list-meta">
                  <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                  <span aria-hidden="true">·</span>
                  <span>{formatReadingTime(post.readingMinutes)}</span>
                </div>
                <h2>
                  <a href={`/blog/${post.slug}`}>{post.title}</a>
                </h2>
                <p>{post.description}</p>
                <a className="blog-list-more" href={`/blog/${post.slug}`}>
                  Read post <ArrowRight size={14} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
