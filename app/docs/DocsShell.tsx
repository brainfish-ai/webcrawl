import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import JsonLd from "../_landing/JsonLd";
import SiteFooter from "../_landing/SiteFooter";
import SiteHeader from "../_landing/SiteHeader";
import { DOCS_NAV, type DocsPage } from "../../src/content/docs-pages";
import { fetchGithubStarCount } from "../../src/github-stars";
import { breadcrumbJsonLd } from "../../src/seo/jsonld";
import { DocsCode } from "./DocsCode";
import { DocsCtaActions } from "./DocsCta";
import { DocsTabs, DocsTab } from "./DocsTabs";

function makeMdComponents(copyEvent: string, copyProperties?: Record<string, string>): Partial<Components> & Record<string, any> {
  return {
    a: ({ href, children }) => {
      const external = typeof href === "string" && /^https?:\/\//.test(href);
      return (
        <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {children}
        </a>
      );
    },
    h1: () => null,
    pre: ({ children }) => (
      <DocsCode copyEvent={copyEvent} copyProperties={copyProperties}>
        {children}
      </DocsCode>
    ),
    Tabs: DocsTabs,
    Tab: DocsTab,
  };
}

/** Drop the leading H1 so the HTML shell owns the page title. */
function bodyMarkdown(markdown: string): string {
  return markdown.replace(/^#\s+[^\n]+\n+/, "").trim();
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
    </nav>
  );
}

export default async function DocsShell({
  page,
  children,
}: {
  page: DocsPage;
  children?: ReactNode;
}) {
  const starCount = await fetchGithubStarCount();
  const isMcpQuickstart = page.slug === "mcp";
  const starEvent = isMcpQuickstart ? "mcp_quickstart_star_click" : undefined;
  const location = isMcpQuickstart ? "docs_mcp_quickstart" : undefined;
  const copyEvent = isMcpQuickstart ? "mcp_quickstart_copy" : "docs_code_copy";
  const mdComponents = makeMdComponents(copyEvent, { location: location ?? "docs_body", page: page.slug });
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Docs", path: "/docs" },
    ...(page.href === "/docs" ? [] : [{ name: page.heading, path: page.href }]),
  ];

  return (
    <div className="lp">
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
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
            <p className="eyebrow">Docs</p>
            <h1>{page.heading}</h1>
            <p>
              {page.description}{" "}
              <a href={`${page.href}.md`}>View as Markdown</a>
            </p>
          </header>
          <div className="docs-body">
            {children ?? (
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                {bodyMarkdown(page.markdown)}
              </ReactMarkdown>
            )}
          </div>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
