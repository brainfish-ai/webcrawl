import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/app/", "/api/", "/login", "/signup", "/oauth/"],
    },
    sitemap: "https://webcrawl.app/sitemap.xml",
  };
}
