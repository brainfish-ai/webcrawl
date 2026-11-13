/** Shared site constants for metadata, JSON-LD, llms.txt and sitemaps. */

export const SITE_URL = "https://webcrawl.app";
export const SITE_NAME = "Webcrawl";
export const ORG_NAME = "Brainfish";
export const GITHUB_ENGINE = "https://github.com/brainfish-ai/webcrawl-anything";
export const GITHUB_SITE = "https://github.com/brainfish-ai/webcrawl";
export const NPM_WEBCRAWL = "https://www.npmjs.com/package/webcrawl";
export const MCP_URL = "https://webcrawl.app/mcp";
export const OPENAPI_URL = "https://webcrawl.app/openapi.yml";
export const SUPPORT_EMAIL = "hello@ballet.dev";

export const HOME_TITLE = "Webcrawl: open-source Firecrawl alternative for AI agents";
export const HOME_DESCRIPTION =
  "MIT-licensed web access for AI agents. Search, scrape, crawl, map, extract and connect over MCP. Hosted API with 1,000 free credits a month, or self-host the open-source engine.";

export function absoluteUrl(path = "/"): string {
  if (!path || path === "/") return SITE_URL;
  return path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function markdownAlternateHref(path: string): string {
  if (!path || path === "/") return absoluteUrl("/index.md");
  const clean = path.endsWith("/") && path.length > 1 ? path.slice(0, -1) : path;
  return absoluteUrl(`${clean}.md`);
}

export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  /** When true, advertise a text/markdown alternate at path.md */
  markdownAlternate?: boolean;
}) {
  const url = absoluteUrl(input.path);
  const includeMd = input.markdownAlternate === true;
  return {
    title: input.title,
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
      title: input.title,
      description: input.description,
      url,
      siteName: SITE_NAME,
      type: input.type ?? "website",
    },
    twitter: {
      card: "summary_large_image" as const,
      title: input.title,
      description: input.description,
    },
  };
}
