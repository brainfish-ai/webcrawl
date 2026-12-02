"use client";

import { DocsCtaActions } from "../docs/DocsCta";

type Placement = "top" | "end";

export default function BlogCta({
  starCount,
  slug,
  placement,
}: {
  starCount: number | null;
  slug: string;
  placement: Placement;
}) {
  return (
    <aside
      className={`blog-cta blog-cta-${placement}`}
      aria-label={placement === "top" ? "Star Webcrawl or get an API key" : "Try Webcrawl"}
    >
      <div className="blog-cta-copy">
        <p className="blog-cta-label">{placement === "top" ? "Open source" : "Next step"}</p>
        <p className="blog-cta-text">
          {placement === "top"
            ? "Star the MIT engine on GitHub, or get an API key for 1,000 free credits a month."
            : "Ready to try it? Star the repo or get an API key for hosted scrape, crawl, map, search and extract over MCP."}
        </p>
      </div>
      <DocsCtaActions
        starCount={starCount}
        layout="row"
        starEvent="blog_github_star_click"
        apiKeyEvent="blog_get_api_key_click"
        location={`blog_${placement}`}
        properties={{ post_slug: slug }}
        ariaLabel="Blog actions"
      />
    </aside>
  );
}
