"use client";

import { useState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import type { BlogCategory, BlogPostMeta } from "../../src/blog/posts";
import { BlogFigure } from "./BlogFigures";

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function BlogIndexGrid({
  posts,
  categories,
}: {
  posts: readonly BlogPostMeta[];
  categories: readonly BlogCategory[];
}) {
  const [active, setActive] = useState<"All" | BlogCategory>("All");
  const visible = active === "All" ? posts : posts.filter((p) => p.category === active);
  const [featured, ...rest] = visible;

  return (
    <>
      <div className="blog-filters" role="tablist" aria-label="Filter posts by category">
        <button
          type="button"
          role="tab"
          aria-selected={active === "All"}
          className={`blog-filter-chip${active === "All" ? " is-active" : ""}`}
          onClick={() => setActive("All")}
        >
          All ({posts.length})
        </button>
        {categories.map((cat) => {
          const count = posts.filter((p) => p.category === cat).length;
          if (!count) return null;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active === cat}
              className={`blog-filter-chip${active === cat ? " is-active" : ""}`}
              onClick={() => setActive(cat)}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {!featured ? (
        <p className="blog-empty">No posts in this category yet.</p>
      ) : (
        <>
          <a href={`/blog/${featured.slug}`} className="blog-featured">
            <div>
              <div className="blog-card-meta">
                <span className="blog-cat-chip">{featured.category}</span>
                <time dateTime={featured.dateModified}>{formatShortDate(featured.dateModified)}</time>
                <span aria-hidden="true">·</span>
                <span>{featured.readingMinutes} min read</span>
              </div>
              <h2>{featured.title}</h2>
              <p>{featured.description}</p>
              <span className="blog-card-more">
                Read post <ArrowRight size={14} aria-hidden="true" />
              </span>
            </div>
            <div className="blog-featured-art fig" aria-hidden="true">
              <BlogFigure kind={featured.figure} className="blog-featured-iso" />
            </div>
          </a>

          {rest.length > 0 && (
            <div className="blog-grid">
              {rest.map((post) => (
                <a key={post.slug} href={`/blog/${post.slug}`} className="blog-card">
                  <div className="blog-card-art fig" aria-hidden="true">
                    <BlogFigure kind={post.figure} className="blog-card-iso" />
                  </div>
                  <div className="blog-card-body">
                    <div className="blog-card-meta">
                      <span className="blog-cat-chip">{post.category}</span>
                      <time dateTime={post.dateModified}>{formatShortDate(post.dateModified)}</time>
                      <span aria-hidden="true">·</span>
                      <span>{post.readingMinutes} min</span>
                    </div>
                    <h2>{post.title}</h2>
                    <p>{post.description}</p>
                    <span className="blog-card-more">
                      Read post <ArrowRight size={13} aria-hidden="true" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
