import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const VIDEO_RE = /\{\{video:([^}]+)\}\}/;

function MarkdownChunk({
  markdown,
  components,
}: {
  markdown: string;
  components: Components;
}) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {markdown}
    </ReactMarkdown>
  );
}

export default function PostBody({
  body,
  slug,
}: {
  body: string;
  slug: string;
}) {
  const components: Components = {
    a: ({ href, children }) => {
      const external = typeof href === "string" && /^https?:\/\//.test(href);
      return (
        <a
          href={href}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {children}
        </a>
      );
    },
    img: ({ src, alt }) =>
      typeof src === "string" ? (
        <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" />
      ) : null,
    code: ({ className, children, ...props }) => {
      const isBlock = typeof className === "string" && className.includes("language-");
      if (isBlock) {
        return (
          <code className={className} {...props}>
            {children}
          </code>
        );
      }
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    },
  };

  const parts: ReactNode[] = [];
  let remaining = body;
  let key = 0;

  while (remaining.length > 0) {
    const match = remaining.match(VIDEO_RE);
    if (!match || match.index === undefined) {
      parts.push(
        <MarkdownChunk key={`md-${key++}`} markdown={remaining} components={components} />
      );
      break;
    }

    const before = remaining.slice(0, match.index).trim();
    if (before) {
      parts.push(
        <MarkdownChunk key={`md-${key++}`} markdown={before} components={components} />
      );
    }

    const file = match[1].trim().replace(/^\.\//, "");
    const src = `/blog/${slug}/${file}`;
    parts.push(
      <figure key={`video-${key++}`} className="blog-video">
        <video
          src={src}
          muted
          autoPlay
          loop
          playsInline
          controls
          preload="metadata"
        >
          Your browser does not support the video tag.
        </video>
        <figcaption>webcrawl vs Firecrawl on the same 20 public pages</figcaption>
      </figure>
    );

    remaining = remaining.slice(match.index + match[0].length).trim();
  }

  return <div className="blog-md">{parts}</div>;
}
