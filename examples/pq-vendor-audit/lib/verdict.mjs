import { parseDate } from './claims.mjs';

// A draft verdict from the evidence. It is only a starting point: every vendor goes to a person (see review.mjs).
export function draftVerdict(claims, probes, referenced = []) {
  const ok = probes.filter((p) => !p.error);
  const hybrid = ok.filter((p) => p.hybrid), classical = ok.filter((p) => !p.hybrid);
  const comparable = claims.filter((c) => c.comparableTo443 && c.speaker === 'vendor');
  const supported = comparable.filter((c) => c.kind === 'supported' || c.kind === 'mixed');
  const planned = comparable.filter((c) => c.kind === 'planned');
  const other = claims.filter((c) => ['ssh', 'other-protocol', 'signatures'].includes(c.protocol));
  if (!ok.length) return { verdict: 'unknown', reason: 'no host completed a handshake' };
  const named = supported.filter((c) => classical.some((p) => c.quote.toLowerCase().includes(p.host)));
  if (named.length) return { verdict: 'mismatch', reason: `a claim names a host that negotiated a classical group (${named[0].url})` };
  if (supported.length && hybrid.length) return { verdict: 'match', reason: `a published TLS statement exists and ${hybrid.length} of ${ok.length} probed hosts negotiated a hybrid group` };
  if (supported.length) return { verdict: 'mismatch', reason: 'a published TLS statement exists and no probed host negotiated a hybrid group' };
  if (planned.length) {
    const dates = planned.map((c) => c.roadmapDate && parseDate(c.roadmapDate)).filter(Boolean);
    if (dates.some((d) => d <= new Date()) && classical.length) return { verdict: 'mismatch', reason: 'a published date has passed and probed hosts are still classical' };
    return { verdict: 'match', reason: `only plans published${dates.length ? ' (dated, date still ahead)' : ' (undated)'}; observation is not contradicted` };
  }
  if (referenced.length && !claims.length) return { verdict: 'unknown', reason: 'a post-quantum document is referenced but its contents are not cited here' };
  if (!claims.length) return { verdict: 'unknown', reason: hybrid.length ? `nothing published found; ${hybrid.length} of ${ok.length} hosts negotiated a hybrid group` : 'nothing published found; no hybrid group observed' };
  if (other.length === claims.length) return { verdict: 'unknown', reason: `published statements are about other protocols (${[...new Set(other.map((c) => c.protocol))].join(', ')}), which a port 443 probe cannot test` };
  return { verdict: 'unknown', reason: 'published statements are general, so there is nothing specific to compare' };
}

// Why a person has to look at this vendor before anything is published.
export function reviewReasons(rec) {
  const r = [];
  r.push('Every verdict is a draft until a person signs it off.');
  if (rec.claims.some((c) => !c.comparableTo443)) r.push('Some statements are about another protocol (SSH, Postgres, signatures) and are not comparable to a port 443 probe.');
  if (rec.claims.some((c) => c.speaker === 'parent')) r.push('A statement comes from a parent company domain; confirm it covers this vendor.');
  if (!rec.claims.length) r.push('Nothing found does not mean nothing exists; check the vendor trust center by hand.');
  if (rec.referencedDocs?.length) r.push('A referenced document was not read here; open it by hand before citing it.');
  if (rec.pages.some((p) => !p.ok)) r.push('Some pages returned no content; check them by hand.');
  if (rec.claims.length && rec.claims.every((c) => c.date?.best?.kind?.startsWith('read on'))) r.push('No publication date found for any claim; the date shown is the day we read it.');
  if (rec.probes.some((p) => p.error)) r.push('A handshake failed for at least one host; do not retry in bulk, check by hand.');
  if (rec.verdict === 'match' || rec.verdict === 'mismatch') r.push('Confirm the quoted statement covers the hosts that were probed.');
  r.push('Check that the quotes are first-party statements and not customer-config docs, forum posts or index teasers.');
  return r;
}
