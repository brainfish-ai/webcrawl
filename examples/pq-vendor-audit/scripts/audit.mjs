#!/usr/bin/env node
// PQ vendor-readiness audit.
// Webcrawl search + map + scrape collect what each vendor publicly says about post-quantum cryptography (with source links and dates),
// and one TLS handshake per customer-facing host records what it negotiates. Output is a DRAFT that needs human review.
//
//   WEBCRAWL_API_KEY=wc_live_... node scripts/audit.mjs [--vendors vendors.json] [--only Stripe,GitHub] [--out output]
//                                [--extra-host Supabase=my-ref.supabase.co] [--refresh] [--reprobe] [--no-probe] [--no-dating]
import fs from 'node:fs';
import path from 'node:path';
import { api, credits, setRefresh, sleep } from '../lib/webcrawl.mjs';
import { probeHost, setReprobe } from '../lib/probe.mjs';
import { extractClaims, USER_CONTENT, NOT_CONTENT, REF_DOC_RE } from '../lib/claims.mjs';
import { datePage } from '../lib/dating.mjs';
import { draftVerdict, reviewReasons } from '../lib/verdict.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const all = (n) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1]] : []));
const flag = (n) => args.includes(`--${n}`);
if (flag('refresh')) setRefresh(true);
if (flag('reprobe')) setReprobe(true);

const extraHosts = Object.fromEntries(all('extra-host').map((s) => { const [v, h] = s.split('='); return [v, [h]]; }));
const only = opt('only') ? opt('only').split(',') : null;
const vendors = JSON.parse(fs.readFileSync(opt('vendors', 'vendors.json'), 'utf8')).filter((v) => !only || only.includes(v.name));
const outDir = opt('out', 'output');
const MAX_SCRAPES = 5, MAX_HOSTS = 6, PROBE_DELAY_MS = 1500;

const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return null; } };
const inDomains = (h, ds) => ds.some((d) => h === d || h.endsWith('.' + d));
const PQ_TEST = /post[- ]?quantum|\bPQC\b|quantum[- ](resistant|computer|computing|threat)|\bML-?KEM\b|\bML-?DSA\b|kyber|X25519MLKEM768|hybrid (key|post)/i;

function pickHosts(v, mapLinks, pageLinks) {
  const cand = new Map();
  const add = (h, src) => { if (h && !cand.has(h)) cand.set(h, src); };
  v.seeds.forEach((h) => add(h, 'seed'));
  (extraHosts[v.name] || []).forEach((h) => add(h, 'extra'));
  mapLinks.forEach((u) => add(hostOf(u), 'map'));
  pageLinks.forEach((u) => add(hostOf(u), 'scraped-links'));
  const score = (h) => {
    const l = h.split('.')[0];
    if (/^(api|apis)\b/.test(l)) return 10;
    if (h.split('.').length === 2 || l === 'www') return 9;
    if (/^(docs?|developers?|dev)\b/.test(l)) return 8;
    if (/^(dashboard|app|login|accounts?|auth|id|sso|console)\b/.test(l)) return 7;
    if (/^(support|help|status|trust)\b/.test(l)) return 4;
    return 1;
  };
  const ok = [...cand].filter(([h, s]) => s === 'seed' || s === 'extra' || inDomains(h, v.domains))
    .filter(([h, s]) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) && (s === 'extra' || h.split('.')[0].length <= 14));
  const fixed = ok.filter(([, s]) => s === 'seed' || s === 'extra');
  const rest = ok.filter(([, s]) => s !== 'seed' && s !== 'extra').filter(([h]) => score(h) > 1)
    .sort((a, b) => score(b[0]) - score(a[0]) || a[0].localeCompare(b[0]));
  return [...fixed, ...rest].slice(0, MAX_HOSTS + (extraHosts[v.name]?.length || 0)).map(([host, source]) => ({ host, source }));
}

async function auditVendor(v) {
  const t0 = credits.charged + credits.cachedCharged;
  const readOn = new Date().toISOString().slice(0, 10);
  const rec = { vendor: v.name, category: v.category, domains: v.domains, parentDomains: v.parentDomains || [], readOn };
  const allDomains = [...v.domains, ...(v.parentDomains || [])];

  // 1. map: pages and hosts
  const mapRes = await api('map', { url: `https://${v.seeds[0]}`, limit: 500, includeSubdomains: true, maxCrawlPages: 60 });
  const mapLinks = mapRes.links || [];
  rec.map = { ok: !!mapRes.success, urls: mapLinks.length, blocked: !!mapRes.blocked };

  // 2. search, limited to the vendor's own domains (and its parent company's, labelled as such)
  const queries = [`${v.name} post-quantum cryptography`, `${v.name} ML-KEM X25519MLKEM768 hybrid key exchange TLS`, `${v.name} quantum security roadmap`];
  const results = new Map();
  for (const q of queries) {
    const r = await api('search', { query: q, limit: 8, includeDomains: allDomains });
    for (const x of r.data || []) {
      if (!x.url || !inDomains(hostOf(x.url) || '', allDomains)) continue;
      const blob = [x.title, x.description, ...(x.highlights || [])].join(' ');
      const e = results.get(x.url) || { url: x.url, title: x.title, rank: x.rank ?? 99, queries: 0, pq: false };
      e.queries++; e.pq ||= PQ_TEST.test(blob); e.rank = Math.min(e.rank, x.rank ?? 99);
      results.set(x.url, e);
    }
  }
  rec.search = { queries, uniqueResults: results.size };

  // 3. choose pages to read
  const skip = (u) => USER_CONTENT.test(u) || NOT_CONTENT.test(u);
  const cands = [...results.values()].filter((c) => !skip(c.url));
  const picks = cands.filter((c) => c.pq).sort((a, b) => b.queries - a.queries || a.rank - b.rank).map((c) => c.url);
  for (const u of mapLinks) if (/quantum|pqc|post-quantum/i.test(u) && !skip(u)) picks.push(u);
  if (!picks.length) cands.sort((a, b) => a.rank - b.rank).slice(0, 2).forEach((c) => picks.push(c.url));
  const toScrape = [...new Set(picks.map((u) => u.trim().replace(/^http:/, 'https:')))].slice(0, MAX_SCRAPES);

  // 4. scrape, extract claims, date the pages that carry them
  const pages = [], claims = [], pageLinks = [], referenced = [];
  for (const url of toScrape) {
    const r = await api('scrape', { url, retainImages: 'none' });
    if (!r.success || !r.markdown) { pages.push({ url, ok: false, status: r.status, error: r.error || r.message || null }); continue; }
    const cs = extractClaims(url, r.title, r.markdown);
    const page = { url, ok: true, title: r.title, chars: r.markdown.length, claims: cs.length, readAt: r.fetchedAt };
    if (cs.length && !flag('no-dating')) page.date = await datePage(url, r.markdown, readOn);
    pages.push(page);
    const speaker = inDomains(hostOf(url) || '', v.domains) ? 'vendor' : 'parent';
    cs.forEach((c) => claims.push({ ...c, speaker, speakerName: speaker === 'parent' ? v.parentName : v.name, readOn, date: page.date || { best: { value: readOn, kind: 'read on (no publication date found)' } } }));
    pageLinks.push(...(r.links || []));
    for (const m of r.markdown.matchAll(REF_DOC_RE)) referenced.push({ text: m[1].slice(0, 120), href: m[2], foundOn: url });
  }
  const uniq = new Map(); claims.forEach((c) => { if (!uniq.has(c.quote)) uniq.set(c.quote, c); });
  rec.claims = [...uniq.values()].map((c, i) => ({ id: `${v.name.toLowerCase()}-${i + 1}`, ...c }));
  rec.pages = pages;
  rec.referencedDocs = referenced.filter((r, i, a) => !toScrape.includes(r.href.replace(/^http:/, 'https:')) && a.findIndex((x) => x.href === r.href) === i);

  // 5. one handshake per host, sequential
  rec.hosts = pickHosts(v, mapLinks, pageLinks);
  rec.probes = [];
  if (!flag('no-probe')) for (const h of rec.hosts) { const p = await probeHost(h.host); rec.probes.push({ ...p, source: h.source }); if (!p.fromCache) await sleep(PROBE_DELAY_MS); }

  Object.assign(rec, draftVerdict(rec.claims, rec.probes, rec.referencedDocs));
  rec.review = { status: 'NEEDS_HUMAN_REVIEW', reasons: reviewReasons(rec) };
  rec.credits = credits.charged + credits.cachedCharged - t0; // cost of a fresh run
  return rec;
}

const results = [];
for (const v of vendors) { console.error(`-> ${v.name}`); results.push(await auditVendor(v)); }
fs.mkdirSync(outDir, { recursive: true });
const out = {
  generatedAt: new Date().toISOString(), node: process.version,
  status: 'DRAFT: NEEDS HUMAN REVIEW. Do not publish before every vendor has a signed-off review (see README).',
  creditsCharged: credits.charged, creditsFullRunEquivalent: credits.charged + credits.cachedCharged, apiCalls: credits.calls, cacheHits: credits.cacheHits,
  vendors: results,
};
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(out, null, 2));
const template = Object.fromEntries(results.map((r) => [r.vendor, {
  verdict: null, note: null, keepIds: [], reviewedBy: null, reviewedOn: null, humanSignoff: false,
  draftVerdict: r.verdict, reasons: r.review.reasons,
  candidates: r.claims.map((c) => ({ id: c.id, protocol: c.protocol, quote: c.quote.slice(0, 160), url: c.url })),
}]));
fs.writeFileSync(path.join(outDir, 'review.template.json'), JSON.stringify({ instructions: 'Copy to review.json. For each vendor set verdict (match, mismatch or unknown), write a neutral note, list the claim ids to cite in keepIds (or text anchors in keepQuotes), then fill reviewedBy and reviewedOn. Set humanSignoff to true only when a person has checked every quote against its page.', vendors: template }, null, 2));
console.error(`done: ${credits.charged} credits charged (${credits.charged + credits.cachedCharged} for a fresh run), calls ${JSON.stringify(credits.calls)}, cache hits ${credits.cacheHits}`);
console.error(`next: write ${outDir}/review.json (start from review.template.json), then: node scripts/report.mjs`);
