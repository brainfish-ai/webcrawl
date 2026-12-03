import type { MetadataRoute } from "next";
import { getAllPosts } from "../src/blog/posts";
import { COMPETITORS } from "../src/content/competitors";
import { SEO_STATIC_ROUTES } from "../src/seo/marketing-routes";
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
    "/alternatives",
    ...SEO_STATIC_ROUTES,
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency:
      path === "/blog" ||
      path === "/docs" ||
      path === "/alternatives" ||
      path === "/tools" ||
      path === "/integrations" ||
      path === "/crawl"
        ? "weekly"
        : "monthly",
    priority:
      path === ""
        ? 1
        : path === "/blog" ||
            path === "/docs" ||
            path === "/alternatives" ||
            path === "/tools" ||
            path === "/crawl"
          ? 0.8
          : 0.7,
  }));

  const compareRoutes: MetadataRoute.Sitemap = COMPETITORS.flatMap((c) => {
    const contentChecked = new Date(`${c.pricingChecked}T12:00:00.000Z`);
    const lastModified = contentChecked > now ? now : contentChecked;
    return [
      {
        url: `${SITE_URL}/compare/${c.slug}`,
        lastModified,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      },
      {
        url: `${SITE_URL}/alternatives/${c.slug}`,
        lastModified,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      },
    ];
  });

  const posts = getAllPosts().map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(`${post.dateModified}T12:00:00.000Z`),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...compareRoutes, ...posts];
}
