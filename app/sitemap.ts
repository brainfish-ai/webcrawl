import type { MetadataRoute } from "next";
import { getAllPosts } from "../src/blog/posts";
import { SITE_URL } from "../src/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/blog",
    "/pricing",
    "/agents",
    "/use-cases",
    "/support",
    "/docs",
    "/compare/firecrawl",
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === "/blog" || path === "/docs" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/blog" || path === "/docs" ? 0.8 : 0.7,
  }));

  const posts = getAllPosts().map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(`${post.date}T12:00:00.000Z`),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...posts];
}
