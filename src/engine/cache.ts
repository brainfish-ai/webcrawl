import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface CacheEntry {
  title: string;
  markdown: string;
  links: string[];
  statusCode: number;
  contentHash: string;
  etag?: string;
  lastModified?: string;
  cachedAt: number;
  expiresAt: number;
}

export interface MapCacheEntry {
  links: string[];
  source: string;
  pagesCrawled: number;
  cachedAt: number;
  expiresAt: number;
}

// 24-hour cache (in-memory + /tmp disk persistence on Vercel Fluid Compute)
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHE_ENTRIES = 2500;
const TMP_CACHE_DIR = "/tmp/webcrawl-cache-v1";

const pageCache = new Map<string, CacheEntry>();
const mapCache = new Map<string, MapCacheEntry>();

try {
  fs.mkdirSync(TMP_CACHE_DIR, { recursive: true });
} catch {
  // ignore if read-only filesystem
}

export function sha256(content: string): string {
  return crypto.createHash("sha256").update(content).digest("hex");
}

export function getCachedPage(
  url: string,
  retainImages: string
): CacheEntry | undefined {
  const key = `${url}::${retainImages}`;
  const entry = pageCache.get(key);
  if (entry) {
    if (Date.now() > entry.expiresAt) {
      pageCache.delete(key);
    } else {
      return entry;
    }
  }
  // Check /tmp disk cache for 24-hour persistence across warm/cold workers
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `page_${sha256(key)}.json`);
    if (fs.existsSync(diskPath)) {
      const parsed = JSON.parse(
        fs.readFileSync(diskPath, "utf8")
      ) as CacheEntry;
      if (Date.now() <= parsed.expiresAt) {
        pageCache.set(key, parsed);
        return parsed;
      }
      fs.unlinkSync(diskPath);
    }
  } catch {
    // ignore disk read errors
  }
  return undefined;
}

export function setCachedPage(
  url: string,
  retainImages: string,
  entry: Omit<CacheEntry, "expiresAt" | "cachedAt">,
  ttlMs = CACHE_TTL_MS
): void {
  const key = `${url}::${retainImages}`;
  if (pageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = pageCache.keys().next().value;
    if (oldestKey) {
      pageCache.delete(oldestKey);
    }
  }
  const now = Date.now();
  const fullEntry: CacheEntry = {
    ...entry,
    cachedAt: now,
    expiresAt: now + ttlMs,
  };
  pageCache.set(key, fullEntry);
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `page_${sha256(key)}.json`);
    fs.writeFileSync(diskPath, JSON.stringify(fullEntry));
  } catch {
    // ignore disk write errors
  }
}

export function getCachedMap(cacheKey: string): MapCacheEntry | undefined {
  const entry = mapCache.get(cacheKey);
  if (entry) {
    if (Date.now() > entry.expiresAt) {
      mapCache.delete(cacheKey);
    } else {
      return entry;
    }
  }
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `map_${sha256(cacheKey)}.json`);
    if (fs.existsSync(diskPath)) {
      const parsed = JSON.parse(
        fs.readFileSync(diskPath, "utf8")
      ) as MapCacheEntry;
      if (Date.now() <= parsed.expiresAt) {
        mapCache.set(cacheKey, parsed);
        return parsed;
      }
      fs.unlinkSync(diskPath);
    }
  } catch {
    // ignore
  }
  return undefined;
}

export function setCachedMap(
  cacheKey: string,
  entry: Omit<MapCacheEntry, "cachedAt" | "expiresAt">,
  ttlMs = CACHE_TTL_MS
): void {
  const now = Date.now();
  const fullEntry: MapCacheEntry = {
    ...entry,
    cachedAt: now,
    expiresAt: now + ttlMs,
  };
  mapCache.set(cacheKey, fullEntry);
  try {
    const diskPath = path.join(TMP_CACHE_DIR, `map_${sha256(cacheKey)}.json`);
    fs.writeFileSync(diskPath, JSON.stringify(fullEntry));
  } catch {
    // ignore
  }
}
