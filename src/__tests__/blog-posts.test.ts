import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  BLOG_CATEGORIES,
  BLOG_FIGURES,
  defaultOgImage,
  extractHeadings,
  getAllPosts,
  getPost,
  getRelatedPosts,
  parseList,
  slugifyHeading,
  stripShortcodes,
} from "../blog/posts";
import { BRANDS, findBrandInHeading, resolveBrand } from "../blog/brands";
import { getMarkdownMirror } from "../seo/markdown-mirrors";

describe("blog frontmatter", () => {
  it("parses list values in both comma and bracket form", () => {
    assert.deepEqual(parseList("a, b ,c"), ["a", "b", "c"]);
    assert.deepEqual(parseList("[firecrawl, 'jina']"), ["firecrawl", "jina"]);
    assert.deepEqual(parseList(undefined), []);
  });

  it("gives every post a unique image, a valid figure and category, a TL;DR, and a FAQ", () => {
    const posts = getAllPosts();
    assert.ok(posts.length >= 11, `expected at least 11 posts, got ${posts.length}`);
    const images = new Set<string>();
    for (const meta of posts) {
      const post = getPost(meta.slug)!;
      assert.ok(post, meta.slug);
      assert.ok(!images.has(post.image), `${post.slug}: shared image ${post.image}`);
      images.add(post.image);
      assert.ok((BLOG_FIGURES as readonly string[]).includes(post.figure), post.slug);
      assert.ok((BLOG_CATEGORIES as readonly string[]).includes(post.category), post.slug);
      const words = post.tldr.split(/\s+/).filter(Boolean).length;
      assert.ok(words >= 25 && words <= 75, `${post.slug}: tldr ${words} words`);
      assert.ok(post.faqs.length >= 3, `${post.slug}: ${post.faqs.length} FAQs`);
      assert.ok(post.description.length <= 160, `${post.slug}: description ${post.description.length}`);
      for (const key of post.brands) assert.ok(BRANDS[key], `${post.slug}: unknown brand ${key}`);
    }
  });

  it("defaults the image to the generated OG route", () => {
    assert.equal(defaultOgImage("x"), "/blog/x/opengraph-image");
    const post = getPost("what-is-llms-txt");
    assert.ok(post);
    assert.equal(post!.image, "/blog/what-is-llms-txt/opengraph-image");
  });

  it("returns related posts without the current post", () => {
    const post = getPost("best-web-scraping-apis-for-llms")!;
    const related = getRelatedPosts(post, 3);
    assert.equal(related.length, 3);
    assert.ok(related.every((p) => p.slug !== post.slug));
  });
});

describe("blog headings and shortcodes", () => {
  it("slugifies headings and de-duplicates ids", () => {
    assert.equal(slugifyHeading("What is `llms.txt`?"), "what-is-llmstxt");
    const hs = extractHeadings("## A\n### B\n## A\n```\n## not\n```\n");
    assert.deepEqual(hs.map((h) => h.id), ["a", "b", "a-1"]);
  });

  it("strips logo and video shortcodes but keeps video captions", () => {
    const out = stripShortcodes("Hi\n\n{{logos:firecrawl,jina}}\n\n{{video:a.mp4|Race on 20 pages}}\n\nEnd");
    assert.doesNotMatch(out, /\{\{/);
    assert.match(out, /Race on 20 pages/);
  });

  it("keeps markdown mirrors free of shortcodes", () => {
    for (const meta of getAllPosts()) {
      const md = getMarkdownMirror(`/blog/${meta.slug}`);
      assert.ok(md, meta.slug);
      assert.doesNotMatch(md!, /\{\{(video|logos):/, meta.slug);
    }
  });
});

describe("blog brands", () => {
  it("resolves aliases and monogram fallbacks", () => {
    assert.equal(resolveBrand("Claude")?.key, "claude");
    assert.equal(resolveBrand("Claude Code")?.key, "anthropic");
    const fc = resolveBrand("firecrawl");
    assert.ok(fc);
    assert.ok(fc!.icon || fc!.monogram, "firecrawl has icon or monogram");
    for (const [key, b] of Object.entries(BRANDS)) {
      assert.ok(b.icon || b.logo || b.monogram, `${key} needs icon, logo, or monogram`);
      if (b.logo) {
        assert.ok(
          existsSync(join(process.cwd(), "public", b.logo)),
          `${key} logo file missing: ${b.logo}`,
        );
      }
    }
    for (const key of ["firecrawl", "apify", "tavily", "exa", "jina", "crawl4ai", "openai"]) {
      assert.ok(BRANDS[key]?.logo, `${key} should use its official logo, not a monogram`);
    }
  });

  it("finds a brand at the start of a shortlist heading", () => {
    assert.equal(findBrandInHeading("1. Firecrawl (open-core)")?.key, "firecrawl");
    assert.equal(findBrandInHeading("Jina Reader")?.key, "jina");
    assert.equal(findBrandInHeading("How we ranked"), null);
  });
});
