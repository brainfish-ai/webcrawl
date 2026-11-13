/** Canonical list of marketing SEO routes for sitemap + llms.txt sync helpers. */

import { TOOLS } from "../content/tools";
import { INTEGRATIONS } from "../content/integrations";
import { GLOSSARY } from "../content/glossary";
import { USE_CASE_PAGES } from "../content/use-case-pages";
import { DOCS_PAGES } from "../content/docs-pages";
import { PRODUCT_LANDERS } from "../content/product-landers";
import { KEYWORD_LANDERS } from "../content/keyword-landers";

export const SEO_STATIC_ROUTES = [
  "/tools",
  ...TOOLS.map((t) => t.href),
  "/integrations",
  ...INTEGRATIONS.map((i) => i.href),
  ...USE_CASE_PAGES.map((u) => u.href),
  "/glossary",
  ...GLOSSARY.map((g) => g.href),
  ...PRODUCT_LANDERS.map((p) => p.href),
  ...KEYWORD_LANDERS.map((p) => p.href),
  ...DOCS_PAGES.filter((p) => p.href !== "/docs").map((p) => p.href),
] as const;

export const SEO_BLOG_SLUGS = [
  "best-open-source-web-scraping-tools",
  "best-mcp-servers-for-web-scraping",
  "how-to-give-ai-agent-web-access",
  "best-web-scraping-apis-for-llms",
] as const;
