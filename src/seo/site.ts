/** Shared site constants for metadata, JSON-LD, llms.txt and sitemaps. */

export const SITE_URL = "https://webcrawl.app";
export const SITE_NAME = "Webcrawl";
export const SITE_ALTERNATE_NAME = "webcrawl.app";
export const ORG_NAME = "Brainfish";
export const ORG_URL = "https://www.brainfish.ai";
export const GITHUB_ENGINE = "https://github.com/brainfish-ai/webcrawl-anything";
export const GITHUB_SITE = "https://github.com/brainfish-ai/webcrawl";
export const NPM_WEBCRAWL = "https://www.npmjs.com/package/webcrawl";
export const NPM_MCP = "https://www.npmjs.com/package/@webcrawl/mcp";
export const X_PROFILE = "https://x.com/ajainvivek";
export const MCP_URL = "https://webcrawl.app/mcp";
export const OPENAPI_URL = "https://webcrawl.app/openapi.yml";
export const SUPPORT_EMAIL = "hello@ballet.dev";
export const SOFTWARE_LICENSE = "MIT";
export const TITLE_BRAND_SUFFIX = " | Webcrawl";

export const HOME_TITLE = "Webcrawl: Open-source Firecrawl alternative for AI agents";
export const HOME_DESCRIPTION =
  "webcrawl.app gives AI agents web access to scrape, crawl, map, search and extract. Open source and self-hostable.";

export function absoluteUrl(path = "/"): string {
  if (!path || path === "/") return SITE_URL;
  return path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function markdownAlternateHref(path: string): string {
  if (!path || path === "/") return absoluteUrl("/index.md");
  const clean = path.endsWith("/") && path.length > 1 ? path.slice(0, -1) : path;
  return absoluteUrl(`${clean}.md`);
}

/** Strip a trailing brand suffix so the root title template can re-apply it. */
export function stripBrandTitleSuffix(title: string): string {
  return title
    .replace(/\s*\|\s*Webcrawl Docs\s*$/i, "")
    .replace(/\s*\|\s*Webcrawl\s*$/i, "")
    .trim();
}

export function brandedPageTitle(title: string): string {
  const base = stripBrandTitleSuffix(title);
  if (!base) return SITE_NAME;
  if (base === SITE_NAME || base.startsWith(`${SITE_NAME}:`)) return base;
  return `${base}${TITLE_BRAND_SUFFIX}`;
}

export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  /** When true, advertise a text/markdown alternate at path.md */
  markdownAlternate?: boolean;
  /**
   * Use an absolute document title (skips the root "%s | Webcrawl" template).
   * Homepage should pass true so HOME_TITLE is not double-branded.
   */
  absoluteTitle?: boolean;
}) {
  const url = absoluteUrl(input.path);
  const includeMd = input.markdownAlternate === true;
  const fullTitle = input.absoluteTitle ? input.title : brandedPageTitle(input.title);
  const title = input.absoluteTitle
    ? ({ absolute: input.title } as const)
    : stripBrandTitleSuffix(input.title);

  return {
    title,
    description: input.description,
    alternates: {
      canonical: url,
      ...(includeMd
        ? {
            types: {
              "text/markdown": markdownAlternateHref(input.path),
            },
          }
        : {}),
    },
    openGraph: {
      title: fullTitle,
      description: input.description,
      url,
      siteName: SITE_NAME,
      type: input.type ?? "website",
    },
    twitter: {
      card: "summary_large_image" as const,
      title: fullTitle,
      description: input.description,
    },
  };
}
