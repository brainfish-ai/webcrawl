// Find sentences about post-quantum cryptography in a page and label what they are about.

const MONTHS = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
export const DATE_SRC = `(?:${MONTHS})\\.?\\s+\\d{1,2},?\\s+20\\d\\d|\\d{1,2}\\s+(?:${MONTHS})\\.?,?\\s+20\\d\\d|20\\d\\d-\\d\\d-\\d\\d`;
const DATE_RE = new RegExp(`(${DATE_SRC})`, 'i');
export const parseDate = (t) => { const d = new Date(String(t).replace(/(\d)(st|nd|rd|th)/, '$1')); return isNaN(d) ? null : d; };

// Bare "quantum" is not enough (product names, unrelated pages).
const PQ_RE = /post[- ]?quantum|\bPQC\b|\bPQ\b(?=[ -]?(crypto|secur|ready|TLS|key|encrypt))|quantum[- ](resistant|resilient|computer|computing|attack|threat)|harvest[- ]now|\bML-?KEM\b|\bML-?DSA\b|\bSLH-?DSA\b|kyber|dilithium|sphincs|sntrup|X25519MLKEM768|SecP256r1MLKEM768|hybrid (key|post)|CNSA 2/i;
const PLAN_RE = /\b(will|plans? to|planning|roadmap|working (on|towards)|exploring|evaluat\w+|intend\w*|in the process|upcoming|expects?|migrat\w+|prepar\w+|timeline|by (the end of )?(20\d\d|Q[1-4]))\b/i;
const DONE_RE = /\b(now|already|currently|today|has|have|is|are)\b[^.]{0,60}\b(support\w*|enabled?|available|deployed|default|rolled out|uses?|using|offers?|protected|negotiat\w+)\b|\b(supports?|enabled|uses|implements|deployed|negotiates?|by default)\b/i;

// What protocol a statement is about. Only "tls" can be compared with a port 443 handshake.
const SSH_RE = /\bSSH\b|sntrup|openssh/i;
const OTHER_RE = /\b(Postgres(?:QL)?|5432|SMTP|IMAP|WireGuard|VPN|IPsec|database connections?|poolers?|Kerberos|Bluetooth|DNSSEC)\b/i;
const SIG_RE = /ML-?DSA|dilithium|SLH|sphincs|signature|signing|certificate|PKI/i;
const TLS_RE = /\bTLS\b|key (exchange|agreement|encapsulation)|ML-?KEM|kyber|X25519|hybrid|in transit|HTTPS|handshake/i;
export function protocolOf(q) {
  if (SSH_RE.test(q)) return 'ssh';
  if (OTHER_RE.test(q)) return 'other-protocol';
  if (TLS_RE.test(q)) return 'tls';
  if (SIG_RE.test(q)) return 'signatures';
  return 'general';
}

// Pages that are not the vendor speaking, and pages that are never worth reading.
export const USER_CONTENT = /^https?:\/\/(community|jira|forum|forums|answers|gist)\.|^https?:\/\/(www\.)?github\.com\/(?!(features|security|about|resources|solutions|enterprise|pricing|topics|collections)\b)[^/]+\/[^/]+|\/browse\/[A-Z]+-\d+|\/forums?\/|\/iac_rules\/|\/default_rules\//i;
export const NOT_CONTENT = /\/(signin|sign-in|login|signup|sign-up|logout)(\/|$|\?)|\/new$/i;
export const REF_DOC_RE = /\[([^\]]*(?:whitepaper|white paper|PQC|post-quantum)[^\]]*(?:whitepaper|white paper|PQC|post-quantum|FAQ|report)[^\]]*)\]\(([^)]+)\)/gi;

const clean = (md) => md.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]{1,3}/g, '');

// A quote is at most 450 characters, windowed around the first post-quantum term so the term is always inside it.
function windowAround(s) {
  const t = s.replace(/\s+/g, ' ').replace(/^[-*•|>\s]+/, '').trim();
  if (t.length <= 450) return t;
  const m = t.search(PQ_RE);
  const start = Math.max(0, Math.min(m - 120, t.length - 450));
  return (start > 0 ? '...' : '') + t.slice(start, start + 450).trim();
}

export function extractClaims(url, title, md) {
  const lines = clean(md).split(/\n+/);
  const claims = []; const seen = new Set(); let heading = '';
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^#{1,6}\s/.test(line)) { heading = line.replace(/^#+\s*/, '').slice(0, 120); continue; }
    const sentences = line.length > 500 ? line.split(/(?<=[.!?])\s+(?=[A-Z])/) : [line];
    for (const s of sentences) {
      if (!PQ_RE.test(s)) continue;
      const quote = windowAround(s);
      if (quote.length < 25 || seen.has(quote)) continue;
      seen.add(quote);
      const plan = PLAN_RE.test(quote), done = DONE_RE.test(quote);
      let protocol = protocolOf(quote);
      // On a page about SSH, a sentence about key exchange is about SSH unless it says TLS or HTTPS.
      if (protocol === 'tls' && /ssh/i.test(`${url} ${title || ''}`) && !/\bTLS\b|HTTPS/.test(quote)) protocol = 'ssh';
      claims.push({
        quote, heading, url, pageTitle: title,
        kind: plan ? (done && /\b(already|now|currently|today)\b/i.test(quote) ? 'mixed' : 'planned') : done ? 'supported' : 'mention',
        protocol,
        comparableTo443: protocol === 'tls',
        roadmapDate: plan ? (quote.match(DATE_RE)?.[1] || quote.match(/\b((?:Q[1-4] )?20[2-4]\d)\b/)?.[1] || null) : null,
      });
    }
  }
  return claims.slice(0, 8);
}
