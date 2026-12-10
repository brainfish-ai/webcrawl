#!/usr/bin/env node
// Merge the human review into the audit output and write the evidence pack.
//   node scripts/report.mjs [--in output] [--review output/review.json] [--strict]
// Without a review, or with an unsigned one, every file is stamped DRAFT: NEEDS HUMAN REVIEW. --strict exits 2 unless every vendor is signed off.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const dir = opt('in', 'output');
const res = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'));
const reviewFile = opt('review', path.join(dir, 'review.json'));
const rev = fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile, 'utf8')).vendors || {} : {};

const stateOf = (r) => !r ? 'DRAFT: NEEDS HUMAN REVIEW' : r.humanSignoff ? `Signed off by ${r.reviewedBy} on ${r.reviewedOn}` : 'Reviewed draft: AWAITING HUMAN SIGN-OFF';
const fmtDate = (d) => {
  if (/^\d{4}-\d{2}-\d{2}/.test(d.value)) return d.value.slice(0, 10);   // ISO strings: keep the date as written
  const t = new Date(d.value);                                              // "Dec 7, 2026": read in local time, print local parts
  return isNaN(t) ? d.value : `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
const dateText = (c) => c.date?.best?.kind?.startsWith('read on') ? `no publication date found; read on ${c.readOn}` : `${fmtDate(c.date.best)}, ${c.date.best.kind}; read on ${c.readOn}`;

let signed = 0;
let md = '';
const rows = [];
for (const v of res.vendors) {
  const r = rev[v.vendor];
  if (r?.humanSignoff) signed++;
  const verdict = r?.verdict || v.verdict;
  const ids = new Set(r?.keepIds || []);
  const dedupe = (arr) => arr.filter((c, i) => !arr.some((o, j) => j < i && (o.quote.includes(c.quote) || c.quote.includes(o.quote))));
  const keep = r ? dedupe(v.claims.filter((c) => ids.has(c.id) || (r.keepQuotes || []).some((k) => c.quote.toLowerCase().includes(k.toLowerCase())))) : [];
  const ok = v.probes.filter((p) => !p.error);
  rows.push({ v, r, verdict, keep, hybrid: ok.filter((p) => p.hybrid).length, ok: ok.length, total: v.probes.length });
  md += `## ${v.vendor} (${v.category})\n\n**Status: ${stateOf(r)}**\n\n`;
  md += `**Verdict: ${verdict}**${r?.verdict ? '' : ' (automatic draft)'}. ${r?.note || v.reason}\n\n`;
  if (!r) md += `Why this needs a person:\n${v.review.reasons.map((x) => `- ${x}`).join('\n')}\n\n`;
  md += keep.length ? `Cited statements:\n\n${keep.map((c) => `- "${c.quote}" (${c.url}; ${dateText(c)}; protocol: ${c.protocol}${c.comparableTo443 ? '' : ', not comparable to a port 443 probe'}${c.speaker === 'parent' ? `; parent company ${c.speakerName}` : ''}${c.roadmapDate ? `; date given in the quote: ${c.roadmapDate}` : ''})`).join('\n')}\n\n` : `Cited statements: ${r ? 'none selected' : 'not selected yet (see review.template.json)'}.\n\n`;
  md += `| Host | How found | Negotiated on port 443 | Probed |\n|---|---|---|---|\n${v.probes.map((p) => `| ${p.host} | ${p.source} | ${p.group || p.error || 'n/a'} | ${p.at?.slice(0, 10)} |`).join('\n')}\n\n`;
}
const status = signed === res.vendors.length ? 'SIGNED OFF' : 'DRAFT: NEEDS HUMAN REVIEW';
md = `# PQ vendor-readiness audit: evidence\n\n> **${status === 'SIGNED OFF' ? 'Every row was checked against the live page and signed off by the reviewer named in it.' : "DRAFT. Every row needs a person's sign-off before publication."}** Quotes are copied from the cited page on the read date. Statements change; each handshake is one TLS 1.3 connection from one network location, to one host, on one day.\n\n` + md;
let table = `Status: ${status}. Read ${res.generatedAt.slice(0, 10)}. "Hybrid" means X25519MLKEM768 was negotiated in one TLS 1.3 handshake.\n\n| Vendor | Published statements read | Hosts probed, hybrid | Verdict | Status |\n|---|---|---|---|---|\n`;
for (const x of rows) table += `| ${x.v.vendor} | ${x.keep.length ? `${x.keep.length} cited` : x.r ? 'none cited' : x.v.claims.length ? `${x.v.claims.length} candidate` : 'none found'} | ${x.hybrid} of ${x.ok} | ${x.verdict} | ${stateOf(x.r)} |\n`;
fs.writeFileSync(path.join(dir, 'evidence.md'), md);
fs.writeFileSync(path.join(dir, 'table.md'), table);
fs.writeFileSync(path.join(dir, 'results.reviewed.json'), JSON.stringify({ ...res, status, vendors: rows.map((x) => ({ ...x.v, draftVerdict: x.v.verdict, verdict: x.verdict, review: x.r || x.v.review, citedClaimIds: x.keep.map((c) => c.id) })) }, null, 2));
console.log(table);
console.log(`\nwrote ${dir}/evidence.md, table.md, results.reviewed.json (${signed} of ${res.vendors.length} signed off)`);
if (args.includes('--strict') && signed !== res.vendors.length) { console.error('Refusing: not every vendor has a human sign-off.'); process.exit(2); }
