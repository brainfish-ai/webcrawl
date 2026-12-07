import { isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import JsonLd from "../_landing/JsonLd";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { CodeSnippetEditor } from "../tools/_components/CodeSnippetEditor";
import type { MonacoLanguage } from "../tools/_components/MonacoEditorClient";
import { DOCS_NAV, type DocsPage } from "../../src/content/docs-pages";
import { INTEGRATIONS } from "../../src/content/integrations";
import { fetchGithubStarCount } from "../../src/github-stars";
import { breadcrumbJsonLd } from "../../src/seo/jsonld";
import { DocsCtaActions } from "./DocsCta";
import { DocsTabs, DocsTab } from "./DocsTabs";

function resolveCodeLang(className?: string): { language: MonacoLanguage; label: string } {
  const raw = (className ?? "").replace(/^language-/, "").toLowerCase();
  switch (raw) {
    case "ts":
    case "tsx":
    case "typescript":
      return { language: "typescript", label: "TypeScript" };
    case "js":
    case "jsx":
    case "javascript":
      return { language: "javascript", label: "JavaScript" };
    case "py":
    case "python":
      return { language: "python", label: "Python" };
    case "json":
    case "jsonc":
      return { language: "json", label: "JSON" };
    case "html":
      return { language: "html", label: "HTML" };
    case "xml":
      return { language: "xml", label: "XML" };
    case "md":
    case "markdown":
      return { language: "markdown", label: "Markdown" };
    case "bash":
    case "sh":
    case "zsh":
    case "shell":
      return { language: "shell", label: "Shell" };
    default:
      return { language: "shell", label: raw ? raw.toUpperCase() : "Code" };
  }
}

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return extractText(node.props.children);
  return "";
}

const mdComponents: Partial<Components> & Record<string, any> = {
  a: ({ href, children }) => {
    const external = typeof href === "string" && /^https?:\/\//.test(href);
    return (
      <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  },
  h1: () => null,
  pre: ({ children }: { children?: ReactNode }) => {
    const child = Array.isArray(children) ? children[0] : children;
    const className = isValidElement<{ className?: string; children?: ReactNode }>(child)
      ? child.props.className
      : undefined;
    const rawCode = extractText(
      isValidElement<{ children?: ReactNode }>(child) ? child.props.children : children,
    ).replace(/\n$/, "");
    const { language, label } = resolveCodeLang(className);
    return <CodeSnippetEditor code={rawCode} language={language} label={label} />;
  },
  Tabs: DocsTabs,
  Tab: DocsTab,
};

/** Drop the leading H1 so the HTML shell owns the page title. */
function bodyMarkdown(markdown: string): string {
  return markdown.replace(/^#\s+[^\n]+\n+/, "").trim();
}

type MarkdownSegment =
  | { type: "markdown"; content: string }
  | { type: "tabs"; tabs: Array<{ label: string; content: string }> };

function splitTabsBlocks(markdown: string): MarkdownSegment[] {
  const segments: MarkdownSegment[] = [];
  const tabsRegex = /<Tabs>([\s\S]*?)<\/Tabs>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tabsRegex.exec(markdown)) !== null) {
    const before = markdown.slice(lastIndex, match.index).trim();
    if (before) {
      segments.push({ type: "markdown", content: before });
    }

    const inner = match[1];
    const tabs: Array<{ label: string; content: string }> = [];
    const tabRegex = /<Tab\s+label="([^"]+)">([\s\S]*?)<\/Tab>/g;
    let tabMatch: RegExpExecArray | null;
    while ((tabMatch = tabRegex.exec(inner)) !== null) {
      tabs.push({
        label: tabMatch[1],
        content: tabMatch[2].trim(),
      });
    }

    if (tabs.length > 0) {
      segments.push({ type: "tabs", tabs });
    } else {
      segments.push({ type: "markdown", content: match[0] });
    }

    lastIndex = match.index + match[0].length;
  }

  const after = markdown.slice(lastIndex).trim();
  if (after) {
    segments.push({ type: "markdown", content: after });
  }

  return segments;
}

function DocsMarkdown({ markdown }: { markdown: string }) {
  const segments = splitTabsBlocks(bodyMarkdown(markdown));
  return (
    <>
      {segments.map((seg, idx) =>
        seg.type === "markdown" ? (
          <ReactMarkdown key={idx} remarkPlugins={[remarkGfm]} components={mdComponents}>
            {seg.content}
          </ReactMarkdown>
        ) : (
          <DocsTabs key={idx}>
            {seg.tabs.map((tab, tIdx) => (
              <DocsTab key={tIdx} label={tab.label}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                  {tab.content}
                </ReactMarkdown>
              </DocsTab>
            ))}
          </DocsTabs>
        ),
      )}
    </>
  );
}

export function DocsSidebar({
  activeHref,
  starCount,
  starEvent,
  location,
}: {
  activeHref: string;
  starCount: number | null;
  starEvent?: string;
  location?: string;
}) {
  return (
    <nav className="docs-side" aria-label="Docs">
      <div className="docs-side-group">
        <p className="docs-side-label">Docs</p>
        <DocsCtaActions starCount={starCount} starEvent={starEvent} location={location} />
        <ul>
          {DOCS_NAV.map((item) => (
            <li key={item.href}>
              <a href={item.href} aria-current={item.href === activeHref ? "page" : undefined}>
                {item.nav}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="docs-side-group">
        <p className="docs-side-label">Integrations</p>
        <ul>
          <li>
            <a href="/integrations" aria-current={activeHref === "/integrations" ? "page" : undefined}>
              All integrations
            </a>
          </li>
          {INTEGRATIONS.map((item) => (
            <li key={item.href}>
              <a href={item.href} aria-current={item.href === activeHref ? "page" : undefined}>
                {item.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

export default async function DocsShell({
  page,
  eyebrow = "Docs",
  crumbs,
  extraJsonLd = [],
  children,
}: {
  page: Pick<DocsPage, "href" | "heading" | "description"> & { slug?: string; markdown?: string };
  eyebrow?: string;
  crumbs?: Array<{ name: string; path: string }>;
  extraJsonLd?: Record<string, unknown>[];
  children?: ReactNode;
}) {
  const starCount = await fetchGithubStarCount();
  const isMcpQuickstart = page.slug === "mcp";
  const starEvent = isMcpQuickstart ? "mcp_quickstart_star_click" : undefined;
  const location = isMcpQuickstart ? "docs_mcp_quickstart" : undefined;
  const resolvedCrumbs = crumbs ?? [
    { name: "Home", path: "/" },
    { name: "Docs", path: "/docs" },
    ...(page.href === "/docs" ? [] : [{ name: page.heading, path: page.href }]),
  ];

  return (
    <div className="lp">
      <JsonLd data={breadcrumbJsonLd(resolvedCrumbs)} />
      {extraJsonLd.map((entry, idx) => (
        <JsonLd key={idx} data={entry} />
      ))}
      <SiteHeader />
      <div className="docs-layout">
        <DocsSidebar
          activeHref={page.href}
          starCount={starCount}
          starEvent={starEvent}
          location={location}
        />
        <main className="docs docs-main">
          <header className="docs-head">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{page.heading}</h1>
            <p>
              {page.description}{" "}
              <a href={`${page.href}.md`}>View as Markdown</a>
            </p>
          </header>
          <div className="docs-body">
            {children ?? <DocsMarkdown markdown={page.markdown ?? ""} />}
          </div>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
