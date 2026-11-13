import type { Metadata } from "next";
import KeywordLanderPage from "../../_product/KeywordLanderPage";
import { getKeywordLander } from "../../../src/content/keyword-landers";
import { pageMetadata } from "../../../src/seo/site";
import "../../landing.css";
import "../../_product/product-lander.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const page = getKeywordLander("mcp-web-search")!;

export const metadata: Metadata = pageMetadata({
  title: page.title,
  description: page.description,
  path: page.href,
  markdownAlternate: true,
});

export default function McpWebSearchPage() {
  return <KeywordLanderPage page={page} />;
}
