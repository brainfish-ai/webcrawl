import type { Metadata } from "next";
import ProductLanderPage from "../_product/ProductLanderPage";
import { getProductLander } from "../../src/content/product-landers";
import { pageMetadata } from "../../src/seo/site";
import "../landing.css";
import "../_product/product-lander.css";

export const runtime = "nodejs";
export const revalidate = 3600;

const page = getProductLander("scrape")!;

export const metadata: Metadata = pageMetadata({
  title: page.title,
  description: page.description,
  path: page.href,
  markdownAlternate: true,
});

export default function ScrapeLanderPage() {
  return <ProductLanderPage page={page} />;
}
