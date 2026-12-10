// One TLS 1.3 handshake on port 443 with the client's default groups.
// Node 22.20+ / 24.5+ (OpenSSL 3.5) offers X25519MLKEM768 by default and reports the negotiated group.
import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import dns from 'node:dns/promises';
import net from 'node:net';
import { CACHE_DIR } from './webcrawl.mjs';

let reprobe = false;
export const setReprobe = (v) => { reprobe = v; };

function isPrivate(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const l = ip.toLowerCase();
  return l === '::1' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80') || l.startsWith('::ffff:127.') || l.startsWith('::ffff:10.');
}

// Results are cached for 24 hours so a re-run does not send another handshake.
export async function probeHost(host) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const pf = path.join(CACHE_DIR, `probe-${host}.json`);
  if (!reprobe && fs.existsSync(pf) && Date.now() - fs.statSync(pf).mtimeMs < 24 * 3600e3) return { ...JSON.parse(fs.readFileSync(pf, 'utf8')), fromCache: true };
  const res = await probeLive(host);
  if (!res.error) fs.writeFileSync(pf, JSON.stringify(res));
  return res;
}

async function probeLive(host) {
  const out = { host, at: new Date().toISOString() };
  try {
    const addrs = await dns.lookup(host, { all: true });
    const pub = addrs.find((a) => !isPrivate(a.address));
    if (!pub) return { ...out, error: 'no public address' };
    out.ip = pub.address; // connect to the resolved public IP, never to a name that could rebind
    return await new Promise((resolve) => {
      const s = tls.connect({ host: pub.address, port: 443, servername: host, minVersion: 'TLSv1.3', timeout: 8000 }, () => {
        const k = s.getEphemeralKeyInfo?.() || {};
        const cert = s.getPeerCertificate();
        resolve({ ...out, protocol: s.getProtocol(), group: k.name || null, groupType: k.type || null,
          certIssuerCN: cert?.issuer?.CN || null, hybrid: /MLKEM|Kyber/i.test(k.name || '') });
        s.end();
      });
      s.on('error', (e) => resolve({ ...out, error: e.code || e.message }));
      s.on('timeout', () => { resolve({ ...out, error: 'timeout' }); s.destroy(); });
    });
  } catch (e) { return { ...out, error: e.code || e.message }; }
}
