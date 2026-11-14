import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { fastHtmlToMarkdown, keepElements, removeElements } from "../engine/markdown.js";

const filler = "Lorem ipsum dolor sit amet. ".repeat(20);
const page = `<html><head><title>T</title></head><body>
<header>SITE HEADER</header>
<nav>NAV LINKS</nav>
<main><h1>Main</h1><p>${filler}</p>
<div class="cookie-banner"><div>inner</div>COOKIE TEXT</div>
<div id="related"><p>RELATED POSTS</p></div>
</main>
<footer>SITE FOOTER</footer>
</body></html>`;

const fixturesDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures"
);

describe("fastHtmlToMarkdown content options", () => {
  it("defaults to the full page body (nav/header/footer kept)", () => {
    const { markdown } = fastHtmlToMarkdown(page, "https://x.test/");
    assert.match(markdown, /Main/);
    assert.match(markdown, /SITE HEADER/);
    assert.match(markdown, /SITE FOOTER/);
    assert.match(markdown, /NAV LINKS/);
  });
  it("onlyMainContent:true trims to main and drops chrome", () => {
    const { markdown } = fastHtmlToMarkdown(page, "https://x.test/", {
      onlyMainContent: true,
    });
    assert.match(markdown, /Main/);
    assert.doesNotMatch(markdown, /SITE HEADER|SITE FOOTER|NAV LINKS/);
  });
  it("onlyMainContent:false keeps the whole body without a main landmark", () => {
    const html = page.replace(/<main>[\s\S]*<\/main>/, `<p>${filler}</p>`);
    const { markdown } = fastHtmlToMarkdown(html, "https://x.test/", {
      onlyMainContent: false,
    });
    assert.match(markdown, /SITE HEADER/);
    assert.match(markdown, /SITE FOOTER/);
  });
  it("excludeTags removes nested elements by class and id", () => {
    const { markdown } = fastHtmlToMarkdown(page, "https://x.test/", {
      excludeTags: [".cookie-banner", "#related"],
    });
    assert.doesNotMatch(markdown, /COOKIE TEXT|inner|RELATED POSTS/);
    assert.match(markdown, /Main/);
  });
  it("includeTags keeps only matching elements", () => {
    const { markdown } = fastHtmlToMarkdown(page, "https://x.test/", {
      includeTags: ["#related"],
    });
    assert.match(markdown, /RELATED POSTS/);
    assert.doesNotMatch(markdown, /Main|SITE FOOTER/);
  });
});

describe("full-page pricing fixture coverage", () => {
  it("keeps nav, footer, table rows, buttons, and accordion bodies", () => {
    const html = readFileSync(
      path.join(fixturesDir, "pricing-full-page.html"),
      "utf8"
    );
    const { markdown } = fastHtmlToMarkdown(html, "https://example.test/pricing");
    // (a) chrome / boilerplate
    assert.match(markdown, /Skip to content/i);
    assert.match(markdown, /Get a demo/i);
    assert.match(markdown, /Terms of Service/i);
    assert.match(markdown, /2026 DataMagnet Inc/i);
    assert.match(markdown, /All systems operational/i);
    assert.match(markdown, /ProntoHQ is now PipeCorn/i);
    // (b) pricing table + CTAs
    assert.match(markdown, /Our API Pricing/i);
    assert.match(markdown, /500K real-time searches/i);
    assert.match(markdown, /Pay per usage pricing model/i);
    assert.match(markdown, /30,000 credits/i);
    assert.match(markdown, /500,000 credits/i);
    assert.match(markdown, /Start free verification/i);
    assert.match(markdown, /Total credits needed/i);
    assert.match(markdown, /Includes 200 credits\/month/i);
    // (c) FAQ / accordion body present in static HTML
    assert.match(markdown, /Unused credits roll over for 90 days/i);
    assert.match(markdown, /Credits expire at the end of each billing cycle/i);
  });

  it("onlyMainContent:true can still trim chrome when callers want it", () => {
    const html = readFileSync(
      path.join(fixturesDir, "pricing-full-page.html"),
      "utf8"
    );
    const { markdown } = fastHtmlToMarkdown(html, "https://example.test/pricing", {
      onlyMainContent: true,
    });
    assert.match(markdown, /Our API Pricing/i);
    assert.doesNotMatch(markdown, /Skip to content/i);
    assert.doesNotMatch(markdown, /Terms of Service/i);
  });
});

describe("element helpers", () => {
  it("removeElements balances nested same-tag elements", () => {
    const out = removeElements('<div class="a"><div>x</div>y</div><div>keep</div>', [
      ".a",
    ]);
    assert.equal(out, "<div>keep</div>");
  });
  it("ignores invalid selectors", () => {
    assert.equal(removeElements("<p>a</p>", ["div > p", "[x]"]), "<p>a</p>");
    assert.equal(keepElements("<p>a</p>", ["???"]), "<p>a</p>");
  });
});
