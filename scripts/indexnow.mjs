#!/usr/bin/env node
/**
 * Submit sitemap URLs to IndexNow (Bing, Yandex, etc.) after a production deploy.
 * Never fails the deploy: logs status and exits 0 even on errors.
 *
 * Usage: node scripts/indexnow.mjs
 * Env: INDEXNOW_SITEMAP_URL (default https://webcrawl.app/sitemap.xml)
 */
const HOST = "webcrawl.app";
const KEY = "da0a89d50ad04be9a697106023b53be8";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const SITEMAP_URL = process.env.INDEXNOW_SITEMAP_URL || `https://${HOST}/sitemap.xml`;
const BATCH_SIZE = 10_000;

function extractLocs(xml) {
  const locs = [];
  const re = /<loc>\s*([^<]+?)\s*<\/loc>/gi;
  let match;
  while ((match = re.exec(xml))) {
    const url = match[1].trim();
    if (url) locs.push(url);
  }
  return [...new Set(locs)];
}

async function postBatch(urlList) {
  const body = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };
  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  const text = await res.text().catch(() => "");
  console.log(
    `IndexNow batch (${urlList.length} URLs) -> ${res.status} ${res.statusText}${text ? `: ${text.slice(0, 500)}` : ""}`,
  );
  return res.status;
}

async function main() {
  console.log(`Fetching sitemap: ${SITEMAP_URL}`);
  const sitemapRes = await fetch(SITEMAP_URL, {
    headers: { Accept: "application/xml,text/xml,*/*" },
  });
  if (!sitemapRes.ok) {
    throw new Error(`Sitemap fetch failed: ${sitemapRes.status} ${sitemapRes.statusText}`);
  }
  const xml = await sitemapRes.text();
  const urls = extractLocs(xml);
  console.log(`Found ${urls.length} URL(s) in sitemap`);
  if (urls.length === 0) {
    console.log("Nothing to submit");
    return;
  }

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const batch = urls.slice(i, i + BATCH_SIZE);
    await postBatch(batch);
  }
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("IndexNow failed (non-fatal):", err?.message || err);
    process.exit(0);
  });
