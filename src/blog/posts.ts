import fs from "node:fs";
import path from "node:path";

const CONTENT_DIR = path.join(process.cwd(), "content", "blog");
const SITE = "https://webcrawl.app";

export type BlogPostMeta = {
  slug: string;
  title: string;
  description: string;
  date: string;
  dateModified: string;
  author: string;
  authorRole: string;
  image: string;
  canonical: string;
  readingMinutes: number;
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

function toMeta(
  data: Frontmatter,
  file: string,
  slugFallback: string,
  body: string
): BlogPostMeta {
  const slug = data.slug?.trim() || slugFallback;
  const image = requireField(data, "image", file);
  const date = requireField(data, "date", file);
  return {
    slug,
    title: requireField(data, "title", file),
    description: requireField(data, "description", file),
    date,
    dateModified: data.dateModified?.trim() || data.date_modified?.trim() || date,
    author: requireField(data, "author", file),
    authorRole: data.author_role?.trim() || data.authorRole?.trim() || "",
    image: image.startsWith("/") ? image : `/blog/${slug}/${image.replace(/^\.\//, "")}`,
    canonical: data.canonical?.trim() || `${SITE}/blog/${slug}`,
    readingMinutes: readingMinutesFromMarkdown(body),
  };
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
