#!/usr/bin/env node
/**
 * Datacircle-style line coverage for /v1/scrape markdown.
 *
 * For each URL: fetch static HTML, extract normalized visible text lines,
 * convert with fastHtmlToMarkdown (default options), and report how many
 * of those lines appear in the markdown.
 *
 * Usage:
 *   node --import tsx scripts/line-coverage.mjs [--out path.json]
 */
import { writeFileSync } from "node:fs";
import { fastHtmlToMarkdown } from "../src/engine/markdown.ts";

const URLS = [
  "https://avesapi.com/pricing",
  "https://scrupp.com/pricing",
  "https://enrichley.com/pricing",
  "https://www.emailverify.io/pricing/",
  "https://www.lead411.com/pricing/",
  "https://enrow.io/en/pricing",
  "https://derrick-app.com/pricing",
  "https://mrscraper.com/pricing",
  "https://pipecorn.com/pricing",
  "https://scavio.dev/pricing",
  "https://www.waterfall.io/pricing",
  "https://www.openmart.ai/pricing",
  "https://www.datamagnet.co/pricing/",
  "https://thehog.ai/pricing",
  "https://www.tinyfish.ai/pricing",
  "https://www.browserbase.com/pricing",
  "https://anvendor.com/pricing",
  "https://signalwire.com/pricing/rates",
];

/** Lowercase and strip punctuation — same spirit as Datacircle scoring. */
function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Approximate "visible text lines" from static HTML without a browser.
 * Removes non-content tags, turns block boundaries into newlines, then
 * splits into non-empty normalized lines.
 */
function visibleTextLines(html) {
  let cleaned = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|noscript|svg|canvas|template|iframe)(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1>/gi,
      ""
    )
    .replace(/<(head)(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1>/gi, "");

  // Soft-unwrap tags that often hold collapsed but still-present copy.
  cleaned = cleaned
    .replace(/<\/?(details|summary|button)(?:[^>"']|"[^"]*"|'[^']*')*>/gi, "\n")
    .replace(
      /<\/(p|div|section|article|li|tr|h[1-6]|br|td|th|header|footer|nav|aside|main|ul|ol|table|dl|dt|dd|form)>/gi,
      "\n"
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<(?:[^>"']|"[^"]*"|'[^']*')+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"');

  const lines = cleaned
    .split(/\n+/)
    .map((l) => normalize(l))
    .filter((l) => l.length >= 2);

  // Dedupe while preserving order (pricing pages repeat CTAs).
  const seen = new Set();
  const unique = [];
  for (const line of lines) {
    if (seen.has(line)) continue;
    seen.add(line);
    unique.push(line);
  }
  return unique;
}

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (compatible; WebcrawlCoverage/1.0; +https://webcrawl.app)",
      accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(25_000),
  });
  const html = await res.text();
  return { status: res.status, html, finalUrl: res.url };
}

function coverage(expectedLines, markdown) {
  const hay = normalize(markdown);
  let found = 0;
  const missing = [];
  for (const line of expectedLines) {
    if (hay.includes(line)) found += 1;
    else missing.push(line);
  }
  return {
    found,
    expected: expectedLines.length,
    ratio: expectedLines.length ? found / expectedLines.length : 0,
    missing: missing.slice(0, 25),
  };
}

async function main() {
  const outIdx = process.argv.indexOf("--out");
  const outPath = outIdx >= 0 ? process.argv[outIdx + 1] : null;
  const results = [];

  for (const url of URLS) {
    process.stderr.write(`Fetching ${url}...\n`);
    try {
      const { status, html, finalUrl } = await fetchHtml(url);
      const expected = visibleTextLines(html);
      const { markdown, title } = fastHtmlToMarkdown(html, finalUrl || url);
      const cov = coverage(expected, markdown);
      const row = {
        url,
        finalUrl,
        httpStatus: status,
        title,
        htmlBytes: html.length,
        markdownChars: markdown.length,
        ...cov,
        pct: Math.round(cov.ratio * 1000) / 10,
      };
      results.push(row);
      console.log(
        `${row.pct.toFixed(1).padStart(5)}%  ${String(row.found).padStart(3)}/${String(row.expected).padStart(3)}  ${url}`
      );
    } catch (err) {
      const row = {
        url,
        error: err instanceof Error ? err.message : String(err),
        found: 0,
        expected: 0,
        ratio: 0,
        pct: 0,
      };
      results.push(row);
      console.log(` ERR   ---/---  ${url}  ${row.error}`);
    }
  }

  const ok = results.filter((r) => r.expected > 0);
  const avg =
    ok.reduce((s, r) => s + r.ratio, 0) / (ok.length || 1);
  const avgFound = ok.reduce((s, r) => s + r.found, 0);
  const avgExpected = ok.reduce((s, r) => s + r.expected, 0);
  console.log(
    `\nAverage line coverage: ${(avg * 100).toFixed(1)}%  (${avgFound}/${avgExpected} lines across ${ok.length} URLs)`
  );

  const payload = {
    generatedAt: new Date().toISOString(),
    averageRatio: avg,
    averagePct: Math.round(avg * 1000) / 10,
    results,
  };
  if (outPath) {
    writeFileSync(outPath, JSON.stringify(payload, null, 2));
    console.log(`Wrote ${outPath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
