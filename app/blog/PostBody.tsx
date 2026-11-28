import { Children, isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { findBrandInHeading, resolveBrand } from "../../src/blog/brands";
import { parseList, slugifyHeading } from "../../src/blog/posts";
import { BrandLogo, BrandStrip } from "./BrandLogo";

const SHORTCODE_RE = /\{\{(video|logos):([^}]+)\}\}/;

function textFromNode(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textFromNode).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textFromNode(node.props.children);
  return "";
}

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
  const seenIds = new Map<string, number>();
  const nextId = (children: ReactNode) => {
    const base = slugifyHeading(textFromNode(children));
    const n = seenIds.get(base) ?? 0;
    seenIds.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };

  const components: Components = {
    h2: ({ children }) => {
      const id = nextId(children);
      return (
        <h2 id={id}>
          <a className="blog-anchor" href={`#${id}`} aria-label={`Link to ${textFromNode(children)}`}>
            #
          </a>
          {children}
        </h2>
      );
    },
    h3: ({ children }) => {
      const id = nextId(children);
      const brand = findBrandInHeading(textFromNode(children));
      return (
        <h3 id={id} className={brand ? "blog-h3-brand" : undefined}>
          <a className="blog-anchor" href={`#${id}`} aria-label={`Link to ${textFromNode(children)}`}>
            #
          </a>
          {brand && <BrandLogo brand={brand.key} size={18} />}
          <span>{children}</span>
        </h3>
      );
    },
    td: ({ children }) => {
      const text = textFromNode(children).trim();
      const brand = resolveBrand(text);
      if (brand && Children.count(children) <= 2) {
        return (
          <td>
            <span className="blog-td-brand">
              <BrandLogo brand={brand.key} size={15} />
              <span>{children}</span>
            </span>
          </td>
        );
      }
      return <td>{children}</td>;
    },
    th: ({ children }) => {
      const text = textFromNode(children).trim();
      const brand = resolveBrand(text);
      if (brand) {
        return (
          <th>
            <span className="blog-td-brand">
              <BrandLogo brand={brand.key} size={15} />
              <span>{children}</span>
            </span>
          </th>
        );
      }
      return <th>{children}</th>;
    },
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
    const match = remaining.match(SHORTCODE_RE);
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

    const kind = match[1];
    const arg = match[2].trim();

    if (kind === "logos") {
      parts.push(<BrandStrip key={`logos-${key++}`} keys={parseList(arg)} />);
    } else {
      const [rawFile, rawCaption] = arg.split("|");
      const file = rawFile.trim().replace(/^\.\//, "");
      const caption = rawCaption?.trim();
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
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      );
    }

    remaining = remaining.slice(match.index + match[0].length).trim();
  }

  return <div className="blog-md">{parts}</div>;
}
