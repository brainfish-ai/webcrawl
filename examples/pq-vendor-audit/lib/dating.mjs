// Best-effort date for a page that carries claims. Order of preference:
//   1. published date in the page's own metadata (meta tags or JSON-LD)
//   2. a date shown in the page text (top of page, or next to "Published/Updated")
//   3. modified date in metadata
//   4. the sitemap's lastmod for that URL
//   5. the HTTP Last-Modified header (ignored when it equals the day we read the page, which means a dynamic page)
//   6. otherwise: "read on <date>"
// One GET per page and a few sitemap files, sequential, with a descriptive User-Agent. Nothing is sent to the vendor beyond ordinary page requests.
import { DATE_SRC, parseDate } from './claims.mjs';
import { sleep } from './webcrawl.mjs';

const UA = 'webcrawl-pq-vendor-audit-example (+https://webcrawl.app)';
const NOW = () => new Date();

async function getText(url, cap = 1_500_000) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xml;q=0.9,*/*;q=0.5' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    const reader = res.body?.getReader(); let size = 0; const chunks = [];
    while (reader) { const { done, value } = await reader.read(); if (done) break; size += value.length; chunks.push(value); if (size > cap) { await reader.cancel(); break; } }
    return { ok: res.ok, status: res.status, lastModified: res.headers.get('last-modified'), text: Buffer.concat(chunks).toString('utf8') };
  } catch (e) { return { ok: false, error: e.message, text: '' }; }
}

const metaDates = (html) => {
  const head = html.slice(0, 400_000);
  const pick = (names) => {
    for (const n of names) {
      const a = head.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']+)["']`, 'i'));
      const b = head.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, 'i'));
      const v = a?.[1] || b?.[1]; if (v) return v;
    }
    return head.match(new RegExp(`"${names.find((x) => /^date/i.test(x)) || '__none__'}"\\s*:\\s*"([^"]+)"`))?.[1] || null;
  };
  return {
    published: pick(['article:published_time', 'og:article:published_time', 'datePublished', 'date', 'DC.date.issued', 'dcterms.created', 'publish-date', 'pubdate']),
    modified: pick(['article:modified_time', 'og:updated_time', 'dateModified', 'last-modified', 'dcterms.modified']),
  };
};

const sitemapCache = new Map();
async function sitemapLastmod(pageUrl) {
  const u = new URL(pageUrl);
  const host = u.origin;
  if (!sitemapCache.has(host)) {
    const robots = await getText(`${host}/robots.txt`, 200_000);
    const lines = [...robots.text.matchAll(/^\s*Sitemap:\s*(\S+)/gim)].map((m) => m[1]);
    sitemapCache.set(host, [...new Set([...lines, `${host}/sitemap.xml`])].slice(0, 4));
  }
  const seen = new Set();
  const queue = [...sitemapCache.get(host)];
  const want = pageUrl.replace(/\/$/, '');
  let fetched = 0;
  while (queue.length && fetched < 6) {
    const sm = queue.shift(); if (seen.has(sm)) continue; seen.add(sm);
    await sleep(800); const r = await getText(sm, 4_000_000); fetched++;
    if (!r.ok) continue;
    if (/<sitemapindex/i.test(r.text)) {
      // follow only children whose name suggests the page's section (for example "blog" for /blog/...)
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      const kids = [...r.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map((m) => m[1]);
      kids.filter((k) => (seg && k.toLowerCase().includes(seg.toLowerCase())) || kids.length <= 3).slice(0, 3).forEach((k) => queue.push(k));
      continue;
    }
    for (const m of r.text.matchAll(/<url>([\s\S]*?)<\/url>/gi)) {
      const loc = m[1].match(/<loc>\s*([^<]+?)\s*<\/loc>/i)?.[1]?.replace(/\/$/, '');
      if (loc === want) { const lm = m[1].match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/i)?.[1]; if (lm) return { value: lm, source: sm }; }
    }
  }
  return null;
}

export async function datePage(url, markdown, readOn) {
  const found = { readOn };
  await sleep(1000);
  const page = await getText(url);
  const meta = page.ok ? metaDates(page.text) : {};
  const ok = (v) => { const d = v && parseDate(v); return d && d <= NOW() ? d : null; };
  if (ok(meta.published)) found.published = meta.published;
  // A modified date within a day and a half of the read is a dynamic page, not a real change date.
  if (ok(meta.modified) && NOW() - parseDate(meta.modified) > 36 * 3600e3) found.modified = meta.modified;
  const head = markdown.slice(0, 6000);
  const label = head.match(new RegExp(`(?:published|posted|updated|last updated|date)\\W{0,6}(${DATE_SRC})`, 'i'))?.[1];
  const top = head.slice(0, 1500).match(new RegExp(DATE_SRC, 'i'))?.[0];
  const vis = [label, top].find((c) => ok(c));
  if (vis) found.visible = vis;
  if (!found.published && !found.visible) {
    const sm = await sitemapLastmod(url).catch(() => null);
    if (sm && ok(sm.value)) found.sitemapLastmod = sm.value;
  }
  if (page.lastModified && ok(page.lastModified) && NOW() - new Date(page.lastModified) > 36 * 3600e3) found.lastModifiedHeader = page.lastModified;
  const order = [['published', 'published (page metadata)'], ['visible', 'date shown on page'], ['modified', 'modified (page metadata)'], ['sitemapLastmod', 'sitemap lastmod'], ['lastModifiedHeader', 'HTTP Last-Modified']];
  const best = order.find(([k]) => found[k]);
  found.best = best ? { value: found[best[0]], kind: best[1] } : { value: readOn, kind: 'read on (no publication date found)' };
  return found;
}
