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
  /** Max successful tool runs per browser fingerprint per window. */
  fpMax: number;
  /** Sliding window for per-IP / per-fingerprint limit, ms. */
  ipWindowMs: number;
  /** Max successful tool runs across all IPs per UTC day (this instance). */
  dailyGlobalMax: number;
};

export function toolsRateConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env
): ToolsRateConfig {
  return {
    ipMax: positiveInt(env.WEBCRAWL_TOOLS_IP_MAX, 8),
    fpMax: positiveInt(env.WEBCRAWL_TOOLS_FP_MAX, 5),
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
  fpHits: Map<string, number[]>;
  /** UTC day key `YYYY-MM-DD` -> count */
  daily: Map<string, number>;
};

const store: HitStore = {
  ipHits: new Map(),
  fpHits: new Map(),
  daily: new Map(),
};

export function resetToolsRateLimit(): void {
  store.ipHits.clear();
  store.fpHits.clear();
  store.daily.clear();
}

function utcDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export type ToolsRateDecision = {
  allowed: boolean;
  reason?: "ip" | "fingerprint" | "daily";
  retryAfterSec: number;
  remainingIp: number;
  remainingFp: number;
  remainingDaily: number;
};

export function checkToolsRateLimit(
  ip: string,
  now = Date.now(),
  config: Partial<ToolsRateConfig> & Pick<ToolsRateConfig, "ipMax" | "ipWindowMs" | "dailyGlobalMax"> = toolsRateConfigFromEnv(),
  fingerprint?: string,
  tool = "global"
): ToolsRateDecision {
  const fpMax = config.fpMax ?? config.ipMax;
  const scope = tool.trim() || "global";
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
      remainingFp: 0,
      remainingDaily: 0,
    };
  }

  const windowStart = now - config.ipWindowMs;
  const ipKey = `${scope}:${ip}`;
  const fpRaw = fingerprint?.trim() || "";
  const fpKey = fpRaw ? `${scope}:${fpRaw}` : "";
  const fpList = fpKey ? (store.fpHits.get(fpKey) ?? []).filter((t) => t > windowStart) : [];
  if (fpKey && fpList.length >= fpMax) {
    store.fpHits.set(fpKey, fpList);
    const retryAfterSec = Math.max(1, Math.ceil((fpList[0]! + config.ipWindowMs - now) / 1000));
    return {
      allowed: false,
      reason: "fingerprint",
      retryAfterSec,
      remainingIp: Math.max(0, config.ipMax - ((store.ipHits.get(ipKey) ?? []).filter((t) => t > windowStart).length)),
      remainingFp: 0,
      remainingDaily,
    };
  }

  const list = (store.ipHits.get(ipKey) ?? []).filter((t) => t > windowStart);
  if (list.length >= config.ipMax) {
    store.ipHits.set(ipKey, list);
    const retryAfterSec = Math.max(1, Math.ceil((list[0]! + config.ipWindowMs - now) / 1000));
    return {
      allowed: false,
      reason: "ip",
      retryAfterSec,
      remainingIp: 0,
      remainingFp: fpKey ? Math.max(0, fpMax - fpList.length) : 0,
      remainingDaily,
    };
  }

  list.push(now);
  store.ipHits.set(ipKey, list);
  if (fpKey) {
    fpList.push(now);
    store.fpHits.set(fpKey, fpList);
  }
  store.daily.set(day, usedDaily + 1);

  // Opportunistic cleanup so the maps do not grow without bound.
  if (store.ipHits.size > 10_000) {
    for (const [k, v] of store.ipHits) {
      if (!v.some((t) => t > windowStart)) store.ipHits.delete(k);
    }
  }
  if (store.fpHits.size > 10_000) {
    for (const [k, v] of store.fpHits) {
      if (!v.some((t) => t > windowStart)) store.fpHits.delete(k);
    }
  }
  for (const k of store.daily.keys()) {
    if (k !== day) store.daily.delete(k);
  }

  const remainingIp = Math.max(0, config.ipMax - list.length);
  return {
    allowed: true,
    retryAfterSec: 0,
    remainingIp,
    remainingFp: fpKey ? Math.max(0, fpMax - fpList.length) : remainingIp,
    remainingDaily: Math.max(0, config.dailyGlobalMax - usedDaily - 1),
  };
}

export function toolsLimitMessage(reason: "ip" | "fingerprint" | "daily" | "unconfigured"): string {
  if (reason === "unconfigured") {
    return "This free tool is temporarily unavailable. Create a free account for 1,000 credits a month.";
  }
  if (reason === "daily") {
    return "We hit today's free tool budget. Create a free account for 1,000 credits a month, or try again tomorrow.";
  }
  if (reason === "fingerprint") {
    return "You have reached your free preview limit for this browser. Sign up for a free account to get 1,000 credits a month.";
  }
  return "You have reached your free preview limit from this IP. Sign up for a free account to get 1,000 credits a month.";
}
