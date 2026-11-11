/**
 * Rate limits for anonymous free tools (`/api/tools/*`).
 *
 * Storage is in-memory per Node process (same pattern as `src/demo.ts`). On
 * multi-instance hosts (Vercel Fluid), each instance keeps its own counters, so
 * global caps are best-effort unless you put a shared store in front. Configure
 * via env; defaults are conservative for a house key.
 */

export type ToolsRateConfig = {
  /** Max successful tool runs per IP per window. */
  ipMax: number;
  /** Sliding window for per-IP limit, ms. */
  ipWindowMs: number;
  /** Max successful tool runs across all IPs per UTC day (this instance). */
  dailyGlobalMax: number;
};

export function toolsRateConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env
): ToolsRateConfig {
  return {
    ipMax: positiveInt(env.WEBCRAWL_TOOLS_IP_MAX, 8),
    ipWindowMs: positiveInt(env.WEBCRAWL_TOOLS_IP_WINDOW_MS, 60 * 60 * 1000),
    dailyGlobalMax: positiveInt(env.WEBCRAWL_TOOLS_DAILY_CAP, 400),
  };
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

type HitStore = {
  ipHits: Map<string, number[]>;
  /** UTC day key `YYYY-MM-DD` -> count */
  daily: Map<string, number>;
};

const store: HitStore = {
  ipHits: new Map(),
  daily: new Map(),
};

export function resetToolsRateLimit(): void {
  store.ipHits.clear();
  store.daily.clear();
}

function utcDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export type ToolsRateDecision = {
  allowed: boolean;
  reason?: "ip" | "daily";
  retryAfterSec: number;
  remainingIp: number;
  remainingDaily: number;
};

export function checkToolsRateLimit(
  ip: string,
  now = Date.now(),
  config: ToolsRateConfig = toolsRateConfigFromEnv()
): ToolsRateDecision {
  const day = utcDayKey(now);
  const usedDaily = store.daily.get(day) ?? 0;
  const remainingDaily = Math.max(0, config.dailyGlobalMax - usedDaily);
  if (usedDaily >= config.dailyGlobalMax) {
    const tomorrow = Date.UTC(
      new Date(now).getUTCFullYear(),
      new Date(now).getUTCMonth(),
      new Date(now).getUTCDate() + 1
    );
    return {
      allowed: false,
      reason: "daily",
      retryAfterSec: Math.max(1, Math.ceil((tomorrow - now) / 1000)),
      remainingIp: 0,
      remainingDaily: 0,
    };
  }

  const windowStart = now - config.ipWindowMs;
  const list = (store.ipHits.get(ip) ?? []).filter((t) => t > windowStart);
  if (list.length >= config.ipMax) {
    store.ipHits.set(ip, list);
    const retryAfterSec = Math.max(1, Math.ceil((list[0]! + config.ipWindowMs - now) / 1000));
    return {
      allowed: false,
      reason: "ip",
      retryAfterSec,
      remainingIp: 0,
      remainingDaily,
    };
  }

  list.push(now);
  store.ipHits.set(ip, list);
  store.daily.set(day, usedDaily + 1);

  // Opportunistic cleanup so the maps do not grow without bound.
  if (store.ipHits.size > 10_000) {
    for (const [k, v] of store.ipHits) {
      if (!v.some((t) => t > windowStart)) store.ipHits.delete(k);
    }
  }
  for (const k of store.daily.keys()) {
    if (k !== day) store.daily.delete(k);
  }

  return {
    allowed: true,
    retryAfterSec: 0,
    remainingIp: Math.max(0, config.ipMax - list.length),
    remainingDaily: Math.max(0, config.dailyGlobalMax - usedDaily - 1),
  };
}

export function toolsLimitMessage(reason: "ip" | "daily" | "unconfigured"): string {
  if (reason === "unconfigured") {
    return "This free tool is temporarily unavailable. Create a free account for 1,000 credits a month.";
  }
  if (reason === "daily") {
    return "We hit today's free tool budget. Create a free account for 1,000 credits a month, or try again tomorrow.";
  }
  return "You have used this free tool enough for now. Create a free account for 1,000 credits a month, or try again later.";
}
