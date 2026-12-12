import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import type { RequestInit as UndiciRequestInit } from "undici";

export class UnsafeUrlError extends Error {
  constructor(message = "That address isn't publicly reachable") {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

/** Expand an IPv6 string into eight 16-bit hextets, or null if malformed. */
export function expandIpv6(ip: string): Uint16Array | null {
  let s = ip.toLowerCase().replace(/%.*$/, "");
  const dotted = s.match(/^(.*:)(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (dotted) {
    const octets = dotted[2].split(".").map(Number);
    if (octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return null;
    const hi = ((octets[0] << 8) | octets[1]) & 0xffff;
    const lo = ((octets[2] << 8) | octets[3]) & 0xffff;
    s = `${dotted[1]}${hi.toString(16)}:${lo.toString(16)}`;
  }

  if (s.includes(":::")) return null;
  const halves = s.split("::");
  if (halves.length > 2) return null;

  const parseHextets = (part: string): number[] | null => {
    if (!part) return [];
    const out: number[] = [];
    for (const h of part.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(h)) return null;
      out.push(parseInt(h, 16));
    }
    return out;
  };

  const head = parseHextets(halves[0] ?? "");
  const tail = halves.length === 2 ? parseHextets(halves[1] ?? "") : [];
  if (!head || !tail) return null;

  const missing = 8 - head.length - tail.length;
  if (missing < 0) return null;
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing === 0 && head.length + tail.length !== 8) return null;

  const out = new Uint16Array(8);
  let i = 0;
  for (const h of head) out[i++] = h;
  i += halves.length === 2 ? missing : 0;
  for (const h of tail) out[i++] = h;
  return out;
}

function hextetsToIpv4(hi: number, lo: number): string {
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

/**
 * Unpack an IPv4 address embedded in an IPv6 transition mechanism, or null
 * when the address is not one of the known embedding forms.
 */
export function embeddedIpv4FromIpv6(ip: string): string | null {
  const h = expandIpv6(ip);
  if (!h) return null;

  // IPv4-mapped ::ffff:0:0/96
  if (
    h[0] === 0 &&
    h[1] === 0 &&
    h[2] === 0 &&
    h[3] === 0 &&
    h[4] === 0 &&
    h[5] === 0xffff
  ) {
    return hextetsToIpv4(h[6], h[7]);
  }

  // IPv4-compatible ::/96 (deprecated). :: and ::1 are not treated as embeddings.
  if (
    h[0] === 0 &&
    h[1] === 0 &&
    h[2] === 0 &&
    h[3] === 0 &&
    h[4] === 0 &&
    h[5] === 0
  ) {
    if (h[6] === 0 && (h[7] === 0 || h[7] === 1)) return null;
    return hextetsToIpv4(h[6], h[7]);
  }

  // NAT64 well-known prefix 64:ff9b::/96
  if (
    h[0] === 0x64 &&
    h[1] === 0xff9b &&
    h[2] === 0 &&
    h[3] === 0 &&
    h[4] === 0 &&
    h[5] === 0
  ) {
    return hextetsToIpv4(h[6], h[7]);
  }

  // NAT64 64:ff9b:1::/48 (RFC 6052 /48 embedding)
  if (h[0] === 0x64 && h[1] === 0xff9b && h[2] === 0x1) {
    const b0 = (h[3] >> 8) & 0xff;
    const b1 = h[3] & 0xff;
    const b2 = h[4] & 0xff;
    const b3 = (h[5] >> 8) & 0xff;
    return `${b0}.${b1}.${b2}.${b3}`;
  }

  // 6to4 2002::/16 — next 32 bits are the IPv4 address
  if (h[0] === 0x2002) {
    return hextetsToIpv4(h[1], h[2]);
  }

  // Teredo 2001:0000::/32 — client IPv4 is the last 32 bits, XOR'd with 0xffffffff
  if (h[0] === 0x2001 && h[1] === 0) {
    return hextetsToIpv4(h[6] ^ 0xffff, h[7] ^ 0xffff);
  }

  return null;
}

function isUnsafeIpv6(ip: string): boolean {
  const h = expandIpv6(ip);
  if (!h) return true;

  const embedded = embeddedIpv4FromIpv6(ip);
  if (embedded) return isPrivateAddress(embedded);

  // Unspecified ::
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0 && h[6] === 0 && h[7] === 0) {
    return true;
  }
  // Loopback ::1
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0 && h[6] === 0 && h[7] === 1) {
    return true;
  }
  // Multicast ff00::/8
  if ((h[0] & 0xff00) === 0xff00) return true;
  // Link-local fe80::/10
  if ((h[0] & 0xffc0) === 0xfe80) return true;
  // Site-local (deprecated) fec0::/10
  if ((h[0] & 0xffc0) === 0xfec0) return true;
  // Unique local addresses fc00::/7
  if ((h[0] & 0xfe00) === 0xfc00) return true;

  // Strict global-unicast allowlist: 2000::/3
  if ((h[0] & 0xe000) !== 0x2000) return true;
  // Documentation 2001:db8::/32
  if (h[0] === 0x2001 && h[1] === 0xdb8) return true;

  return false;
}

/**
 * True when `ip` must not be contacted (private, loopback, link-local, CGNAT,
 * metadata, multicast/reserved, or non-global IPv6).
 */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (v === 6) return isUnsafeIpv6(ip);
  return true;
}

/**
 * True for 198.18.0.0/15, the benchmarking range that fake-IP proxies
 * (Clash, Surge, sing-box, some VPN clients) hand out for every hostname.
 */
export function isFakeIpAddress(ip: string): boolean {
  const mapped = embeddedIpv4FromIpv6(ip);
  const s = (mapped ?? ip).toLowerCase();
  if (isIP(s) !== 4) return false;
  const [a, b] = s.split(".").map(Number);
  return a === 198 && (b === 18 || b === 19);
}

export const FAKE_IP_HINT =
  "That address isn't publicly reachable: it resolved to 198.18.x.x, which fake-IP proxies " +
  "(Clash, Surge, sing-box, some VPNs) return for every site. Switch the proxy to redir-host/real-IP " +
  "DNS mode, or set WEBCRAWL_ALLOW_PRIVATE_URLS=true for local runs you trust.";

export type HostResolver = (host: string) => Promise<string[]>;

const defaultResolve: HostResolver = async (h) =>
  (await lookup(h, { all: true })).map((r) => r.address);

/** Local development escape hatch (never set in production). */
function allowPrivate(): boolean {
  return process.env.WEBCRAWL_ALLOW_PRIVATE_URLS === "true";
}

export interface SafeUrlResult {
  url: URL;
  /** Resolved addresses that passed validation (empty when private URLs are allowed and DNS failed). */
  addresses: string[];
}

function normalizeHost(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

/**
 * Throws `UnsafeUrlError` unless `raw` is an http(s) URL whose host resolves
 * only to public addresses. Returns the parsed URL plus the validated
 * resolved addresses so callers can pin the TCP connect to those IPs.
 */
export async function assertSafeUrl(
  raw: string,
  resolve: HostResolver = defaultResolve
): Promise<SafeUrlResult> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new UnsafeUrlError("Invalid URL");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new UnsafeUrlError("Only http and https addresses are supported");
  }

  const host = normalizeHost(u.hostname);
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    if (allowPrivate()) return { url: u, addresses: isIP(host) ? [host] : [] };
    throw new UnsafeUrlError();
  }

  const addrs = isIP(host) ? [host] : await resolve(host).catch(() => []);
  if (allowPrivate()) return { url: u, addresses: addrs };

  if (addrs.length === 0) throw new UnsafeUrlError("We couldn't find that website");
  if (addrs.some(isPrivateAddress)) {
    // Every address in the fake-IP range means a local proxy rewrote DNS,
    // not that the site is internal: say so and name the workaround.
    throw new UnsafeUrlError(addrs.every(isFakeIpAddress) ? FAKE_IP_HINT : undefined);
  }
  return { url: u, addresses: addrs };
}

export const MAX_REDIRECTS = 8;

export interface HopResponse {
  status: number;
  headers: Record<string, string>;
}

export type HopSender<T extends HopResponse> = (
  hopUrl: string,
  addresses: string[]
) => Promise<T>;

export interface PinnedLookupAddress {
  address: string;
  family: 4 | 6;
}

/**
 * Prefer a validated IPv4 address for pinning; fall back to the first IPv6.
 * Returns null when nothing usable remains.
 */
export function pickPinnedAddress(addresses: string[]): PinnedLookupAddress | null {
  const safe = addresses.filter((a) => isIP(a) !== 0 && (allowPrivate() || !isPrivateAddress(a)));
  const v4 = safe.find((a) => isIP(a) === 4);
  const chosen = v4 ?? safe.find((a) => isIP(a) === 6);
  if (!chosen) return null;
  return { address: chosen, family: isIP(chosen) as 4 | 6 };
}

/**
 * Build an undici-compatible `lookup` that always returns the pre-validated
 * address, closing the DNS-rebinding window between validation and connect.
 */
type LookupCallback = (
  err: Error | null,
  address: string | Array<{ address: string; family: number }>,
  family?: number
) => void;

export function createPinnedLookup(addresses: string[]) {
  const pinned = pickPinnedAddress(addresses);
  return (_hostname: string, options: { all?: boolean } | LookupCallback, callback?: LookupCallback): void => {
    const cb: LookupCallback | undefined = typeof options === "function" ? options : callback;
    if (!cb) return;
    if (!pinned) {
      cb(new UnsafeUrlError("No validated address to pin"), "");
      return;
    }
    if (typeof options === "object" && options?.all) {
      cb(null, [{ address: pinned.address, family: pinned.family }], pinned.family);
      return;
    }
    cb(null, pinned.address, pinned.family);
  };
}

type UndiciModule = typeof import("undici");

let undiciModule: UndiciModule | null | undefined;

async function tryLoadUndici(): Promise<UndiciModule | null> {
  if (undiciModule !== undefined) return undiciModule;
  try {
    undiciModule = await import("undici");
    return undiciModule;
  } catch {
    undiciModule = null;
    return null;
  }
}

/** Test helper: reset the cached undici import (simulates edge/Worker fallback). */
export function resetUndiciCacheForTests(): void {
  undiciModule = undefined;
}

export function setUndiciForTests(mod: UndiciModule | null): void {
  undiciModule = mod;
}

/**
 * Fetch `url` while pinning the TCP connect to a pre-validated IP via undici's
 * Agent lookup hook. Falls back to global `fetch` when undici is unavailable
 * (edge/Worker runtimes).
 */
export async function pinnedFetch(
  url: string,
  addresses: string[],
  init: RequestInit = {}
): Promise<Response> {
  const undici = await tryLoadUndici();
  const pinned = pickPinnedAddress(addresses);
  if (!undici || !pinned) {
    return fetch(url, init);
  }

  const agent = new undici.Agent({
    connect: {
      lookup: createPinnedLookup(addresses),
    },
  });

  try {
    const { signal, headers, method, body, redirect } = init;
    const undiciInit: UndiciRequestInit = {
      method,
      body: body as UndiciRequestInit["body"],
      headers: headers as UndiciRequestInit["headers"],
      redirect: redirect as UndiciRequestInit["redirect"],
      signal: signal as UndiciRequestInit["signal"],
      dispatcher: agent,
    };
    const res = await undici.fetch(url, undiciInit);
    // undici Response is API-compatible with the global fetch Response for our callers.
    return res as unknown as Response;
  } finally {
    void agent.close();
  }
}

/**
 * Runs `send` for `url` and follows redirects manually, validating every hop
 * with `assertSafeUrl` and passing the validated addresses so `send` can pin
 * the connection. `send` must NOT follow redirects itself.
 */
export async function followSafely<T extends HopResponse>(
  url: string,
  send: HopSender<T>,
  resolve?: HostResolver
): Promise<{ res: T; finalUrl: string; addresses: string[] }> {
  let current = url;
  let lastAddresses: string[] = [];
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const checked = await assertSafeUrl(current, resolve);
    lastAddresses = checked.addresses;
    const res = await send(current, checked.addresses);
    const loc = res.headers["location"];
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current).toString();
      continue;
    }
    return { res, finalUrl: current, addresses: lastAddresses };
  }
  throw new UnsafeUrlError("Too many redirects");
}
