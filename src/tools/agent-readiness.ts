/**
 * Server-side proxy helper for the free Agent Readiness Checker (`/tools/agent-readiness-checker`).
 * Proxies `https://isitagentready.com/api/scan` with SSRF-validated public URLs.
 */

import { toolsSignupPayload, type ToolsError } from "./house";

export const AGENT_READINESS_SCAN_URL = "https://isitagentready.com/api/scan";
const MAX_SCAN_RESPONSE_BYTES = 2 * 1024 * 1024;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Path of the Webcrawl route that serves upstream skill guides / specs under our domain. */
export const AGENT_READINESS_RESOURCE_PATH = "/api/tools/agent-readiness/resource";

/** Hosts whose guides/specs we are willing to fetch and re-serve. Anything else is left as-is. */
export const AGENT_READINESS_RESOURCE_HOSTS = new Set([
  "isitagentready.com",
  "www.isitagentready.com",
  "developers.cloudflare.com",
  "blog.cloudflare.com",
  "www.rfc-editor.org",
  "datatracker.ietf.org",
  "www.ietf.org",
  "modelcontextprotocol.io",
  "a2a-protocol.org",
  "contentsignals.org",
  "llmstxt.org",
  "webmachinelearning.github.io",
  "github.com",
  "raw.githubusercontent.com",
]);

export function isProxiableResourceUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || !AGENT_READINESS_RESOURCE_HOSTS.has(host)) return false;
    // The scanner's own API (POST-only) is not a document; leave it pointing upstream.
    if (host.endsWith("isitagentready.com") && u.pathname.startsWith("/api/")) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Attribution carried on every proxied link so each fetch of a guide/spec can be tracked:
 * `origin` makes the link absolute (required once it is pasted into a coding agent),
 * `site` is the scanned site, and `ref` says where the link came from (report, prompt, resource).
 */
export type ResourceLinkTag = { origin?: string; site?: string; ref?: string };

/** Maps an allowlisted upstream URL to its Webcrawl-hosted proxy URL. Non-allowlisted URLs pass through. */
export function proxyResourceUrl(raw: string, tag: ResourceLinkTag = {}): string {
  if (!isProxiableResourceUrl(raw)) return raw;
  const params = new URLSearchParams({ u: raw });
  if (tag.ref) params.set("ref", tag.ref);
  if (tag.site) params.set("site", tag.site);
  return `${tag.origin ?? ""}${AGENT_READINESS_RESOURCE_PATH}?${params.toString()}`;
}

/** Rewrites every allowlisted absolute URL inside free text to the Webcrawl proxy. */
export function rewriteResourceLinks(text: string, tag: ResourceLinkTag | string = {}): string {
  const t: ResourceLinkTag = typeof tag === "string" ? { origin: tag } : tag;
  // Stop at whitespace, brackets, quotes and backticks (markdown inline code).
  return text.replace(/https:\/\/[^\s)<>"'`\]]+/g, (match) => {
    const trailing = match.match(/[.,;:!?]+$/)?.[0] ?? "";
    const url = trailing ? match.slice(0, -trailing.length) : match;
    if (!isProxiableResourceUrl(url)) return match;
    return `${proxyResourceUrl(url, t)}${trailing}`;
  });
}

function sanitizeRequirement(r: AgentReadinessRequirement, tag: ResourceLinkTag): AgentReadinessRequirement {
  const text = (v?: string) => (typeof v === "string" ? rewriteResourceLinks(v, tag) : undefined);
  return {
    check: r.check,
    description: text(r.description),
    shortPrompt: text(r.shortPrompt),
    prompt: text(r.prompt),
    skillUrl: typeof r.skillUrl === "string" ? proxyResourceUrl(r.skillUrl, tag) : undefined,
    specUrls: Array.isArray(r.specUrls)
      ? r.specUrls.filter((s): s is string => typeof s === "string").map((s) => proxyResourceUrl(s, tag))
      : undefined,
  };
}

/** Rewrites upstream links inside check messages / evidence so nothing in the report links off-site. */
function sanitizeChecks(
  checks: AgentReadinessScanResponse["checks"],
  tag: ResourceLinkTag
): AgentReadinessScanResponse["checks"] {
  const out: AgentReadinessScanResponse["checks"] = {};
  for (const [cat, group] of Object.entries(checks ?? {})) {
    if (!isPlainObject(group)) continue;
    const g: Record<string, AgentReadinessCheckResult | undefined> = {};
    for (const [key, item] of Object.entries(group)) {
      if (!isPlainObject(item)) continue;
      const check = item as AgentReadinessCheckResult;
      g[key] = {
        ...check,
        ...(typeof check.message === "string" ? { message: rewriteResourceLinks(check.message, tag) } : {}),
        ...(Array.isArray(check.evidence)
          ? {
              evidence: check.evidence.map((ev) =>
                ev?.finding && typeof ev.finding.summary === "string"
                  ? { ...ev, finding: { ...ev.finding, summary: rewriteResourceLinks(ev.finding.summary, tag) } }
                  : ev
              ),
            }
          : {}),
      };
    }
    out[cat] = g;
  }
  return out;
}

function sanitizeNextLevel(raw: unknown, tag: ResourceLinkTag = {}): AgentReadinessScanResponse["nextLevel"] {
  if (!isPlainObject(raw)) return null;
  const target = typeof raw.target === "number" && Number.isFinite(raw.target) ? raw.target : 0;
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : `Level ${target}`;
  const requirements = Array.isArray(raw.requirements)
    ? raw.requirements
        .filter(
          (r): r is AgentReadinessRequirement =>
            isPlainObject(r) && typeof r.check === "string" && r.check.trim().length > 0
        )
        .map((r) => sanitizeRequirement(r, tag))
    : [];
  return { target, name, requirements };
}

const MAX_RESOURCE_BYTES = 1024 * 1024;
const RESOURCE_CACHE_TTL_MS = 60 * 60 * 1000;
const RESOURCE_CACHE_MAX = 200;
/**
 * Upstream bodies are cached per instance (raw, before link rewriting). Responses are NOT
 * cached at the CDN so every request reaches us and can be tracked.
 */
const resourceCache = new Map<string, { at: number; text: string; isHtml: boolean }>();

/** Test-only. */
export function clearAgentReadinessResourceCache(): void {
  resourceCache.clear();
}

/** Fetches an allowlisted guide/spec and returns it with upstream links rewritten to Webcrawl. */
export async function fetchAgentReadinessResource(
  raw: string,
  tag: ResourceLinkTag | string,
  fetchImpl: typeof fetch = fetch
): Promise<
  | { ok: true; body: string; contentType: string; cached: boolean }
  | { ok: false; status: number; error: string }
> {
  if (!isProxiableResourceUrl(raw)) return { ok: false, status: 400, error: "Resource not allowed." };
  const t: ResourceLinkTag = typeof tag === "string" ? { origin: tag } : tag;
  const render = (text: string, isHtml: boolean, cached: boolean) => ({
    ok: true as const,
    body: rewriteResourceLinks(text, { ...t, ref: "resource" }),
    contentType: isHtml ? "text/html; charset=utf-8" : "text/markdown; charset=utf-8",
    cached,
  });
  const hit = resourceCache.get(raw);
  if (hit && Date.now() - hit.at < RESOURCE_CACHE_TTL_MS) return render(hit.text, hit.isHtml, true);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    let current = raw;
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      res = await fetchImpl(current, {
        redirect: "manual",
        headers: {
          // Prefer markdown (Cloudflare docs and most skill files support it).
          accept: "text/markdown, text/plain;q=0.9, text/html;q=0.5",
          "user-agent": "webcrawl-agent-readiness/1.0 (+https://webcrawl.app)",
        },
        signal: controller.signal,
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        const next = new URL(res.headers.get("location")!, current).toString();
        if (!isProxiableResourceUrl(next)) return { ok: false, status: 502, error: "Resource redirected off-allowlist." };
        current = next;
        continue;
      }
      break;
    }
    if (!res || !res.ok) return { ok: false, status: 502, error: `Upstream returned HTTP ${res?.status ?? 0}.` };
    const text = await res.text();
    if (text.length > MAX_RESOURCE_BYTES) return { ok: false, status: 502, error: "Resource too large." };
    const upstreamType = (res.headers.get("content-type") || "").toLowerCase();
    const isHtml = upstreamType.includes("text/html");
    if (resourceCache.size >= RESOURCE_CACHE_MAX) {
      const oldest = resourceCache.keys().next().value;
      if (oldest !== undefined) resourceCache.delete(oldest);
    }
    resourceCache.set(raw, { at: Date.now(), text, isHtml });
    return render(text, isHtml, false);
  } catch (e) {
    const timeout = e instanceof Error && e.name === "AbortError";
    return { ok: false, status: timeout ? 504 : 502, error: timeout ? "Resource fetch timed out." : "Failed to fetch resource." };
  } finally {
    clearTimeout(timer);
  }
}

export type AgentReadinessStatus = "pass" | "fail" | "neutral" | "unableToCheck";

export type AgentReadinessEvidence = {
  action?: string;
  label?: string;
  finding?: {
    outcome?: string;
    summary?: string;
  };
};

export type AgentReadinessCheckResult = {
  status: AgentReadinessStatus;
  message?: string;
  durationMs?: number;
  evidence?: AgentReadinessEvidence[];
};

export type AgentReadinessRequirement = {
  check: string;
  description?: string;
  shortPrompt?: string;
  specUrls?: string[];
  prompt?: string;
  skillUrl?: string;
};

export type AgentReadinessSiteError = {
  httpStatus?: number;
  statusText?: string;
  retryAfter?: string | number | null;
  errorClass?: string;
  message?: string;
  /** Upstream echoes the blocking response's `server` header and Cloudflare ray when present. */
  server?: string | null;
  cfRay?: string | null;
};

export type BlockingProviderId =
  | "vercel"
  | "cloudflare"
  | "akamai"
  | "aws-waf"
  | "fastly"
  | "imperva"
  | "datadome"
  | "sucuri"
  | "netlify"
  | "unknown";

export type BlockingProvider = {
  id: BlockingProviderId;
  name: string;
  /** confirmed = a mitigation/challenge header was seen; likely = only the edge/server header matched. */
  confidence: "confirmed" | "likely" | "unknown";
  /** Header evidence, e.g. `x-vercel-mitigated: challenge`. */
  signals: string[];
  /** Short, actionable fix for the site owner. */
  fix: string;
  docsUrl?: string;
};

export type AgentReadinessBlocked = {
  target: string;
  httpStatus?: number;
  statusText?: string;
  kind: "challenge" | "forbidden" | "rate_limited" | "timeout" | "unreachable";
  provider: BlockingProvider;
};

export type AgentReadinessError = ToolsError & { blocked?: AgentReadinessBlocked };

const PROVIDER_INFO: Record<BlockingProviderId, { name: string; fix: string; docsUrl?: string }> = {
  vercel: {
    name: "Vercel Firewall",
    fix: "Vercel Bot Protection or Attack Challenge Mode served a challenge. In Vercel → Firewall, add a bypass rule for verified bots and AI agents, or turn off Attack Challenge Mode.",
    docsUrl: "https://vercel.com/docs/vercel-firewall",
  },
  cloudflare: {
    name: "Cloudflare",
    fix: "Bot Fight Mode or a WAF rule challenged the scanner. In Security → Bots, allow verified bots and AI crawlers, or add a WAF skip rule for agent traffic.",
    docsUrl: "https://developers.cloudflare.com/bots/",
  },
  akamai: {
    name: "Akamai",
    fix: "Akamai Bot Manager denied the request. Add the scanner and AI agents to an allow category in your Bot Manager policy.",
    docsUrl: "https://techdocs.akamai.com/bot-manager/docs",
  },
  "aws-waf": {
    name: "AWS WAF",
    fix: "An AWS WAF rule (often Bot Control) blocked the request. Add a scope-down or allow rule for verified bots and AI agents.",
    docsUrl: "https://docs.aws.amazon.com/waf/latest/developerguide/waf-bot-control.html",
  },
  fastly: {
    name: "Fastly",
    fix: "A Fastly edge rule or Next-Gen WAF blocked the request. Allow verified bots and agent user agents in your edge or WAF config.",
    docsUrl: "https://docs.fastly.com/en/ngwaf/",
  },
  imperva: {
    name: "Imperva",
    fix: "Imperva bot protection blocked the request. Add an exception for verified bots and AI agents in the Bot Protection settings.",
  },
  datadome: {
    name: "DataDome",
    fix: "DataDome classified the scanner as a bot. Allow-list verified AI agents in your DataDome dashboard.",
    docsUrl: "https://docs.datadome.co/",
  },
  sucuri: {
    name: "Sucuri",
    fix: "The Sucuri firewall blocked the request. Whitelist agent user agents or IPs in the Sucuri dashboard.",
  },
  netlify: {
    name: "Netlify",
    fix: "Netlify rate limiting or a firewall rule rejected the request. Relax the rule for verified bots and AI agents.",
  },
  unknown: {
    name: "Unknown firewall",
    fix: "A firewall or bot-protection layer rejected automated requests. Allow verified bots and AI agents so they can read your site.",
  },
};

/**
 * Identify the CDN / WAF / bot-protection vendor that blocked a request from its response headers.
 * Pure: exported for tests.
 */
export function detectBlockingProvider(headers: Headers): BlockingProvider {
  const h = (name: string) => headers.get(name);
  const server = (h("server") || "").toLowerCase();
  const signals: string[] = [];
  const note = (name: string) => {
    const v = h(name);
    if (v !== null) signals.push(`${name}: ${v.length > 60 ? `${v.slice(0, 57)}…` : v}`);
    return v !== null;
  };
  const build = (id: BlockingProviderId, confirmed: boolean): BlockingProvider => ({
    id,
    ...PROVIDER_INFO[id],
    confidence: id === "unknown" ? "unknown" : confirmed ? "confirmed" : "likely",
    signals,
  });

  if (note("x-vercel-mitigated") || h("x-vercel-challenge-token") !== null) {
    if (h("x-vercel-challenge-token") !== null) signals.push("x-vercel-challenge-token: present");
    note("server");
    return build("vercel", true);
  }
  if (note("cf-mitigated")) {
    note("cf-ray");
    return build("cloudflare", true);
  }
  if (note("x-amzn-waf-action")) return build("aws-waf", true);
  if (note("x-datadome") || note("x-dd-b")) return build("datadome", true);
  if (note("x-sucuri-id") || note("x-sucuri-block")) return build("sucuri", true);
  if (note("x-iinfo") || note("x-cdn")) {
    if ((h("x-cdn") || "").toLowerCase().includes("imperva") || h("x-iinfo") !== null) return build("imperva", true);
  }
  if (note("akamai-grn") || server.includes("akamaighost")) {
    note("server");
    return build("akamai", h("akamai-grn") !== null);
  }
  if (note("cf-ray") || server.includes("cloudflare")) {
    if (!signals.some((s) => s.startsWith("server:"))) note("server");
    return build("cloudflare", false);
  }
  if (h("x-vercel-id") !== null || server.includes("vercel")) {
    note("server");
    note("x-vercel-id");
    return build("vercel", false);
  }
  if (server.includes("awselb") || server.includes("cloudfront") || h("x-amz-cf-id") !== null) {
    note("server");
    note("x-amz-cf-id");
    return build("aws-waf", false);
  }
  if (server.includes("netlify") || h("x-nf-request-id") !== null) {
    note("server");
    note("x-nf-request-id");
    return build("netlify", false);
  }
  if (h("x-served-by")?.toLowerCase().includes("cache-") || server.includes("fastly")) {
    note("x-served-by");
    return build("fastly", false);
  }
  if (server) note("server");
  return build("unknown", false);
}

async function probeBlockingProvider(target: string, fetchImpl: typeof fetch): Promise<BlockingProvider> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6_000);
  try {
    const res = await fetchImpl(target, {
      method: "GET",
      // Follow apex → www redirects so we fingerprint the edge that serves the page, not the redirector.
      redirect: "follow",
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; webcrawl-agent-readiness/1.0; +https://webcrawl.app/tools/agent-readiness-checker)",
        accept: "text/html,*/*;q=0.8",
      },
      signal: controller.signal,
    });
    try {
      await res.body?.cancel();
    } catch {
      /* ignore */
    }
    return detectBlockingProvider(res.headers);
  } catch {
    return detectBlockingProvider(new Headers());
  } finally {
    clearTimeout(timer);
  }
}

export type AgentReadinessScanResponse = {
  url: string;
  targetUrl?: string;
  scannedAt?: string;
  level?: number;
  levelName?: string;
  checks?: Record<string, Record<string, AgentReadinessCheckResult | undefined> | undefined>;
  siteError?: AgentReadinessSiteError;
  nextLevel?: {
    target: number;
    name: string;
    requirements?: AgentReadinessRequirement[];
  } | null;
  isCommerce?: boolean;
};

export type AgentReadinessSummary = {
  total: number;
  passed: number;
  failed: number;
  neutral: number;
  unableToCheck: number;
};

export type AgentReadinessCategoryScore = {
  passed: number;
  failed: number;
  evaluated: number;
  total: number;
  score: number | null;
};

export type AgentReadinessOk = {
  success: true;
  url: string;
  targetUrl: string;
  scannedAt: string;
  level: number;
  levelName: string;
  isCommerce: boolean;
  score: number;
  categoryScores: Record<string, AgentReadinessCategoryScore>;
  summary: AgentReadinessSummary;
  checks: NonNullable<AgentReadinessScanResponse["checks"]>;
  nextLevel: AgentReadinessScanResponse["nextLevel"];
  cached?: boolean;
};

export function summarizeAgentReadinessChecks(
  checks: AgentReadinessScanResponse["checks"] | undefined
): AgentReadinessSummary {
  let total = 0;
  let passed = 0;
  let failed = 0;
  let neutral = 0;
  let unableToCheck = 0;

  for (const group of Object.values(checks ?? {})) {
    if (!group || typeof group !== "object") continue;
    for (const check of Object.values(group)) {
      if (!check || typeof check !== "object" || !check.status) continue;
      total += 1;
      if (check.status === "pass") passed += 1;
      else if (check.status === "fail") failed += 1;
      else if (check.status === "neutral") neutral += 1;
      else unableToCheck += 1;
    }
  }

  return { total, passed, failed, neutral, unableToCheck };
}

export function computeAgentReadinessScores(
  checks: AgentReadinessScanResponse["checks"] | undefined
): { score: number; categoryScores: Record<string, AgentReadinessCategoryScore> } {
  const categoryScores: Record<string, AgentReadinessCategoryScore> = {};
  let totalPassed = 0;
  let totalEvaluated = 0;

  for (const [catKey, group] of Object.entries(checks ?? {})) {
    if (!group || typeof group !== "object") continue;
    let passed = 0;
    let failed = 0;
    let total = 0;
    for (const check of Object.values(group)) {
      if (!check || typeof check !== "object" || !check.status) continue;
      total += 1;
      if (check.status === "pass") passed += 1;
      else if (check.status === "fail") failed += 1;
    }
    const evaluated = passed + failed;
    totalPassed += passed;
    totalEvaluated += evaluated;
    categoryScores[catKey] = {
      passed,
      failed,
      evaluated,
      total,
      score: evaluated > 0 ? Math.round((passed / evaluated) * 100) : null,
    };
  }

  const score = totalEvaluated > 0 ? Math.round((totalPassed / totalEvaluated) * 100) : 0;
  return { score, categoryScores };
}

const SCAN_CACHE_TTL_MS = 10 * 60 * 1000;
const SCAN_CACHE_MAX = 200;
/** Raw successful scan payloads cached per instance (before origin-specific link rewriting). */
const scanCache = new Map<string, { at: number; data: AgentReadinessScanResponse }>();

/** Test-only. */
export function clearAgentReadinessScanCache(): void {
  scanCache.clear();
}

function normalizeScanCacheKey(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.hash = "";
    u.hostname = u.hostname.toLowerCase();
    if (u.pathname === "/") u.pathname = "";
    return u.toString();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

function buildAgentReadinessOk(
  data: AgentReadinessScanResponse,
  fallbackUrl: string,
  origin: string,
  cached = false
): AgentReadinessOk {
  const level = typeof data.level === "number" && Number.isFinite(data.level) ? data.level : 0;
  const scannedSite = typeof data.url === "string" && data.url ? data.url : fallbackUrl;
  const tag: ResourceLinkTag = { origin, site: scannedSite, ref: "report" };
  const summary = summarizeAgentReadinessChecks(data.checks);
  const { score, categoryScores } = computeAgentReadinessScores(data.checks);
  return {
    success: true,
    url: typeof data.url === "string" && data.url ? data.url : fallbackUrl,
    targetUrl:
      typeof data.targetUrl === "string" && data.targetUrl
        ? data.targetUrl
        : typeof data.url === "string" && data.url
          ? data.url
          : fallbackUrl,
    scannedAt: typeof data.scannedAt === "string" && data.scannedAt ? data.scannedAt : new Date().toISOString(),
    level,
    levelName: typeof data.levelName === "string" && data.levelName.trim() ? data.levelName : `Level ${level}`,
    isCommerce: Boolean(data.isCommerce),
    score,
    categoryScores,
    summary,
    checks: sanitizeChecks(data.checks, tag) ?? {},
    nextLevel: sanitizeNextLevel(data.nextLevel, tag),
    ...(cached ? { cached: true } : {}),
  };
}

/**
 * @param origin Public origin of this deployment (e.g. https://webcrawl.app). When set, every
 * guide/spec link in the result is an absolute Webcrawl proxy URL tagged with the scanned site,
 * so it still works (and is still tracked) after being pasted into a coding agent.
 */
export async function toolsScanAgentReadiness(
  url: string,
  fetchImpl: typeof fetch = fetch,
  origin = ""
): Promise<AgentReadinessOk | AgentReadinessError> {
  const cacheKey = normalizeScanCacheKey(url);
  const cached = scanCache.get(cacheKey);
  if (cached && Date.now() - cached.at < SCAN_CACHE_TTL_MS) {
    // Refresh insertion order for simple LRU eviction.
    scanCache.delete(cacheKey);
    scanCache.set(cacheKey, cached);
    return buildAgentReadinessOk(cached.data, url, origin, true);
  }
  if (cached) scanCache.delete(cacheKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);

  try {
    const res = await fetchImpl(AGENT_READINESS_SCAN_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": "webcrawl-agent-readiness/1.0",
      },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });

    if (!res.ok) {
      let msg = `Agent readiness scanner returned HTTP ${res.status}.`;
      try {
        const text = await res.text();
        if (text.length <= 16_384) {
          const errJson = JSON.parse(text) as { error?: unknown; message?: unknown };
          if (typeof errJson?.error === "string" && errJson.error.trim()) msg = errJson.error.trim().slice(0, 240);
          else if (typeof errJson?.message === "string" && errJson.message.trim()) msg = errJson.message.trim().slice(0, 240);
        }
      } catch {
        // ignore non-JSON error body
      }
      return toolsSignupPayload(msg, "upstream", res.status >= 400 && res.status < 500 ? res.status : 502);
    }

    const rawText = await res.text();
    if (rawText.length > MAX_SCAN_RESPONSE_BYTES) {
      return toolsSignupPayload("Agent readiness scanner response was too large.", "upstream", 502);
    }

    let data: AgentReadinessScanResponse;
    try {
      data = JSON.parse(rawText) as AgentReadinessScanResponse;
    } catch {
      return toolsSignupPayload("Invalid JSON from agent readiness scanner.", "upstream", 502);
    }

    if (!isPlainObject(data)) {
      return toolsSignupPayload("Unexpected response from agent readiness scanner.", "upstream", 502);
    }

    if (isPlainObject(data.siteError) && !isPlainObject(data.checks)) {
      const se = data.siteError as AgentReadinessSiteError;
      const target = typeof data.targetUrl === "string" && data.targetUrl ? data.targetUrl : url;
      const status = typeof se.httpStatus === "number" ? se.httpStatus : undefined;
      // Evidence the upstream scanner saw on the blocking response itself (most authoritative).
      const upstreamHeaders = new Headers();
      if (typeof se.server === "string" && se.server) upstreamHeaders.set("server", se.server.slice(0, 80));
      if (typeof se.cfRay === "string" && se.cfRay) upstreamHeaders.set("cf-ray", se.cfRay.slice(0, 80));
      const fromUpstream = detectBlockingProvider(upstreamHeaders);
      const probed = await probeBlockingProvider(target, fetchImpl);
      const rank = { confirmed: 2, likely: 1, unknown: 0 } as const;
      let provider: BlockingProvider;
      if (fromUpstream.id !== "unknown" && rank[probed.confidence] < 2) {
        provider = { ...fromUpstream, signals: fromUpstream.signals.map((s) => `scanner saw ${s}`) };
      } else if (fromUpstream.id !== "unknown" && probed.id === fromUpstream.id) {
        provider = { ...probed, signals: [...fromUpstream.signals.map((s) => `scanner saw ${s}`), ...probed.signals] };
      } else {
        provider = probed;
      }

      const timedOut = se.errorClass === "timeout" || (status === undefined && /abort|timed? ?out/i.test(se.statusText ?? ""));
      const by = provider.id === "unknown" ? "" : ` by ${provider.name}`;
      const kind: AgentReadinessBlocked["kind"] = timedOut
        ? "timeout"
        : provider.signals.some((s) => /challenge/i.test(s))
          ? "challenge"
          : se.errorClass === "rate_limited" || status === 429
            ? "rate_limited"
            : status === 403 || status === 401
              ? "forbidden"
              : "unreachable";
      const reason = timedOut
        ? `${target} didn't respond to the scanner in time${provider.id === "unknown" ? "" : ` (served via ${provider.name})`}. Bot protection that silently drops automated requests often looks like this.`
        : status === 429 || se.errorClass === "rate_limited"
          ? `${target} returned HTTP 429 (rate-limited or bot-challenged${by}) to the scanner.`
          : status === 403
            ? `${target} blocked the scanner with HTTP 403${by ? by : " (bot protection or firewall)"}.`
            : typeof se.message === "string" && se.message.trim()
              ? se.message.trim().slice(0, 240)
              : `${target} could not be scanned${status ? ` (HTTP ${status}${se.statusText ? ` ${se.statusText}` : ""})` : ""}.`;
      const blocked: AgentReadinessBlocked = {
        target,
        httpStatus: status,
        statusText: typeof se.statusText === "string" ? se.statusText.slice(0, 80) : undefined,
        kind,
        provider,
      };
      return { ...toolsSignupPayload(reason, "upstream", 502), blocked };
    }

    if (!isPlainObject(data.checks)) {
      return toolsSignupPayload("Unexpected response from agent readiness scanner.", "upstream", 502);
    }

    if (scanCache.size >= SCAN_CACHE_MAX) {
      const oldest = scanCache.keys().next().value;
      if (oldest !== undefined) scanCache.delete(oldest);
    }
    scanCache.set(cacheKey, { at: Date.now(), data });

    return buildAgentReadinessOk(data, url, origin, false);
  } catch (e) {
    const msg =
      e instanceof Error && e.name === "AbortError"
        ? "Agent readiness scan timed out. Please try again."
        : "Failed to reach agent readiness scanner. Please try again.";
    return toolsSignupPayload(msg, "upstream", 502);
  } finally {
    clearTimeout(timer);
  }
}
