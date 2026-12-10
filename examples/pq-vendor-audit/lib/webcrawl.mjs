// Webcrawl API client with an on-disk cache and a credit tally.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const BASE = process.env.WEBCRAWL_API_URL || 'https://webcrawl.app';
export const CACHE_DIR = process.env.PQ_AUDIT_CACHE || path.resolve('cache');
export const credits = { charged: 0, cachedCharged: 0, cacheHits: 0, calls: { search: 0, map: 0, scrape: 0 } };
let refresh = false;
export const setRefresh = (v) => { refresh = v; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(endpoint, body) {
  const key = process.env.WEBCRAWL_API_KEY;
  if (!key) throw new Error('Set WEBCRAWL_API_KEY (get a key at https://webcrawl.app)');
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const id = crypto.createHash('sha1').update(endpoint + JSON.stringify(body)).digest('hex');
  const file = path.join(CACHE_DIR, `${endpoint}-${id}.json`);
  if (!refresh && fs.existsSync(file)) {
    const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
    credits.cacheHits++; credits.cachedCharged += cached.charged || 0;
    return cached;
  }
  let res, json, lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      res = await fetch(`${BASE}/v1/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90000),
      });
      json = await res.json().catch(() => ({}));
      if (res.status >= 500 || res.status === 429) { lastErr = `HTTP ${res.status}`; await sleep(2000 * (attempt + 1)); continue; }
      break;
    } catch (e) { lastErr = e.message; res = undefined; await sleep(2000 * (attempt + 1)); }
  }
  if (!res) return { success: false, error: lastErr };
  const charged = json?.credits?.charged ?? Number(res.headers.get('x-credits-charged') || 0);
  credits.charged += charged;
  credits.calls[endpoint] = (credits.calls[endpoint] || 0) + 1;
  const out = { status: res.status, fetchedAt: new Date().toISOString(), charged, ...json };
  if (res.ok) fs.writeFileSync(file, JSON.stringify(out));
  return out;
}
