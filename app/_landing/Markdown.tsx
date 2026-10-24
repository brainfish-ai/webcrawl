"use client";

import { useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Scraped page markdown, rendered. react-markdown ignores raw HTML and
 * sanitizes link/image URLs by default, so page content cannot inject markup.
 */
const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer nofollow">
      {children}
    </a>
  ),
  img: ({ src, alt }) =>
    typeof src === "string" && src.startsWith("https://") ? (
      <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
    ) : null,
};

export default function MarkdownView({ markdown }: { markdown: string }) {
  const [raw, setRaw] = useState(false);
  return (
    <div className="md-view">
      <div className="md-tabs" role="group" aria-label="Display">
        <button type="button" aria-pressed={!raw} className={raw ? "" : "on"} onClick={() => setRaw(false)}>
          Formatted
        </button>
        <button type="button" aria-pressed={raw} className={raw ? "on" : ""} onClick={() => setRaw(true)}>
          Markdown
        </button>
        <span>{markdown.length.toLocaleString("en")} chars</span>
      </div>
      {raw ? (
        <pre className="md-raw">{markdown}</pre>
      ) : (
        <div className="md">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
            {markdown}
          </ReactMarkdown>
        </div>
      )}
    </div>
  );
}
