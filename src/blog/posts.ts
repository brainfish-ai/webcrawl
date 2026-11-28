import fs from "node:fs";
import path from "node:path";

const CONTENT_DIR = path.join(process.cwd(), "content", "blog");
const SITE = "https://webcrawl.app";

export const BLOG_FIGURES = ["stack", "pipeline", "doc", "versus", "shield", "race"] as const;
export type BlogFigureKind = (typeof BLOG_FIGURES)[number];

export const BLOG_CATEGORIES = ["Guides", "Comparisons", "Open source", "AEO"] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export type BlogPostMeta = {
  slug: string;
  title: string;
  description: string;
  date: string;
  dateModified: string;
  author: string;
  authorRole: string;
  /** Social / JSON-LD image. Defaults to the generated per-post OG image. */
  image: string;
  canonical: string;
  readingMinutes: number;
  /** 40-60 word answer-first summary shown above the body. */
  tldr: string;
  figure: BlogFigureKind;
  category: BlogCategory;
  /** Brand keys from src/blog/brands.ts, shown as a logo strip. */
  brands: string[];
  /** Explicit related post slugs (falls back to same category). */
  related: string[];
};

export type BlogFaq = {
  question: string;
  answer: string;
};

export type BlogPost = BlogPostMeta & {
  body: string;
  faqs: BlogFaq[];
};

/** Words per minute for estimated read time. */
const WPM = 230;

/** Strip markdown/video shortcodes down to roughly readable words. */
export function countWords(markdown: string): number {
  const text = markdown
    .replace(/\{\{video:[^}]+\}\}/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/<\/?[^>]+>/g, " ")
    .replace(/[#>*_~|=-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return 0;
  return text.split(/\s+/).length;
}

export function readingMinutesFromMarkdown(markdown: string): number {
  return Math.max(1, Math.ceil(countWords(markdown) / WPM));
}

export function formatReadingTime(minutes: number): string {
  return `${minutes} min read`;
}

type Frontmatter = Record<string, string>;

function parseFrontmatter(raw: string): { data: Frontmatter; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { data: {}, body: raw.trim() };
  const data: Frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return { data, body: match[2].trim() };
}

function requireField(data: Frontmatter, key: string, file: string): string {
  const value = data[key]?.trim();
  if (!value) throw new Error(`Missing frontmatter "${key}" in ${file}`);
  return value;
}

/** Extract FAQ pairs from a markdown `## FAQ` section (`###` questions). */
export function extractFaqsFromMarkdown(body: string): BlogFaq[] {
  const start = body.search(/^## FAQ\s*$/m);
  if (start === -1) return [];
  const afterHeading = body.slice(start).replace(/^## FAQ\s*\n?/, "");
  const nextH2 = afterHeading.search(/^##\s+/m);
  const section = (nextH2 === -1 ? afterHeading : afterHeading.slice(0, nextH2)).trim();
  if (!section) return [];

  const faqs: BlogFaq[] = [];
  const parts = section.split(/^### /m).map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const nl = part.indexOf("\n");
    const question = (nl === -1 ? part : part.slice(0, nl)).trim();
    const answer = (nl === -1 ? "" : part.slice(nl + 1)).trim();
    if (!question || !answer) continue;
    faqs.push({
      question,
      answer: answer
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_`]/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    });
  }
  return faqs;
}

/** Split a comma list frontmatter value (`a, b, c` or `[a, b]`). */
export function parseList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

function parseFigure(value: string | undefined): BlogFigureKind {
  const v = value?.trim() as BlogFigureKind | undefined;
  return v && (BLOG_FIGURES as readonly string[]).includes(v) ? v : "stack";
}

function parseCategory(value: string | undefined): BlogCategory {
  const v = value?.trim().toLowerCase();
  return BLOG_CATEGORIES.find((c) => c.toLowerCase() === v) ?? "Guides";
}

export function defaultOgImage(slug: string): string {
  return `/blog/${slug}/opengraph-image`;
}

function toMeta(
  data: Frontmatter,
  file: string,
  slugFallback: string,
  body: string
): BlogPostMeta {
  const slug = data.slug?.trim() || slugFallback;
  const rawImage = data.image?.trim();
  const image = !rawImage
    ? defaultOgImage(slug)
    : rawImage.startsWith("/")
      ? rawImage
      : `/blog/${slug}/${rawImage.replace(/^\.\//, "")}`;
  const date = requireField(data, "date", file);
  return {
    slug,
    title: requireField(data, "title", file),
    description: requireField(data, "description", file),
    date,
    dateModified: data.dateModified?.trim() || data.date_modified?.trim() || date,
    author: requireField(data, "author", file),
    authorRole: data.author_role?.trim() || data.authorRole?.trim() || "",
    image,
    canonical: data.canonical?.trim() || `${SITE}/blog/${slug}`,
    readingMinutes: readingMinutesFromMarkdown(body),
    tldr: data.tldr?.trim() || "",
    figure: parseFigure(data.figure),
    category: parseCategory(data.category),
    brands: parseList(data.brands),
    related: parseList(data.related),
  };
}

/** Related posts: explicit slugs first, then same category, then newest. */
export function getRelatedPosts(post: BlogPostMeta, limit = 3): BlogPostMeta[] {
  const all = getAllPosts().filter((p) => p.slug !== post.slug);
  const picked: BlogPostMeta[] = [];
  const add = (p: BlogPostMeta | undefined) => {
    if (p && !picked.some((x) => x.slug === p.slug) && picked.length < limit) picked.push(p);
  };
  for (const slug of post.related) add(all.find((p) => p.slug === slug));
  for (const p of all.filter((p) => p.category === post.category)) add(p);
  for (const p of all) add(p);
  return picked;
}

export type Heading = { depth: 2 | 3; text: string; id: string };

/** Slug used for heading anchors; must match PostBody heading ids. */
export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** H2/H3 outline for the table of contents (skips fenced code). */
export function extractHeadings(body: string): Heading[] {
  const out: Heading[] = [];
  const seen = new Map<string, number>();
  const noCode = body.replace(/```[\s\S]*?```/g, "");
  for (const line of noCode.split(/\r?\n/)) {
    const m = line.match(/^(#{2,3})\s+(.+?)\s*$/);
    if (!m) continue;
    const text = m[2].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").trim();
    const base = slugifyHeading(text);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.push({ depth: m[1].length as 2 | 3, text, id: n ? `${base}-${n}` : base });
  }
  return out;
}

/** Remove blog shortcodes for markdown mirrors / feeds. Captions are kept as text. */
export function stripShortcodes(markdown: string): string {
  return markdown
    .replace(/\{\{video:([^}|]+)(?:\|([^}]*))?\}\}/g, (_m, _file, caption) =>
      caption ? `_Video: ${String(caption).trim()}_` : ""
    )
    .replace(/\{\{logos:[^}]*\}\}\n?/g, "")
    .replace(/\n{3,}/g, "\n\n");
}

function listMarkdownFiles(): string[] {
  if (!fs.existsSync(CONTENT_DIR)) return [];
  return fs
    .readdirSync(CONTENT_DIR)
    .filter((name) => name.endsWith(".md") || name.endsWith(".mdx"))
    .sort();
}

export function getAllPosts(): BlogPostMeta[] {
  return listMarkdownFiles()
    .map((file) => {
      const raw = fs.readFileSync(path.join(CONTENT_DIR, file), "utf8");
      const { data, body } = parseFrontmatter(raw);
      const slugFallback = file.replace(/\.mdx?$/, "");
      return toMeta(data, file, slugFallback, body);
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function getPost(slug: string): BlogPost | null {
  const file = listMarkdownFiles().find((name) => {
    const stem = name.replace(/\.mdx?$/, "");
    if (stem === slug) return true;
    const raw = fs.readFileSync(path.join(CONTENT_DIR, name), "utf8");
    const { data } = parseFrontmatter(raw);
    return data.slug?.trim() === slug;
  });
  if (!file) return null;
  const raw = fs.readFileSync(path.join(CONTENT_DIR, file), "utf8");
  const { data, body } = parseFrontmatter(raw);
  const slugFallback = file.replace(/\.mdx?$/, "");
  return {
    ...toMeta(data, file, slugFallback, body),
    body,
    faqs: extractFaqsFromMarkdown(body),
  };
}

export function formatPostDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function absoluteUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) return pathOrUrl;
  return `${SITE}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}
