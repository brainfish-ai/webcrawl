/** Client-safe XML sitemap builder and shared broken-link types. */

export type SitemapChangeFreq = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never" | "";

export type BrokenLinkEntry = {
  url: string;
  status: number | null;
  ok: boolean;
  category: "ok" | "redirect" | "broken";
  redirectTo?: string;
  error?: string;
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSitemapXml(
  urls: string[],
  opts: { lastmod?: string; changefreq?: SitemapChangeFreq } = {}
): string {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of urls) {
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
  }
  const lastmod = opts.lastmod?.trim() || "";
  const changefreq = opts.changefreq?.trim() || "";
  const rows = unique
    .map((u) => {
      const lines = [`  <url>`, `    <loc>${escapeXml(u)}</loc>`];
      if (lastmod) lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
      if (changefreq) lines.push(`    <changefreq>${escapeXml(changefreq)}</changefreq>`);
      lines.push(`  </url>`);
      return lines.join("\n");
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows ? `${rows}\n` : ""}</urlset>\n`;
}
