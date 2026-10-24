const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const FORBIDDEN_SCHEMES = new Set(["javascript:", "data:", "file:", "vbscript:", "blob:"]);

function parse(uri: string): URL | null {
  try {
    return new URL(uri);
  } catch {
    return null;
  }
}

function isLoopback(u: URL): boolean {
  return u.protocol === "http:" && LOOPBACK_HOSTS.has(u.hostname);
}

/**
 * Valid at registration: https, http on loopback, or a custom app scheme
 * (cursor://, vscode://). No fragments, no dangerous schemes.
 */
export function isAllowedRedirectUri(uri: string): boolean {
  const u = parse(uri);
  if (!u || u.hash) return false;
  if (FORBIDDEN_SCHEMES.has(u.protocol)) return false;
  if (u.protocol === "https:") return true;
  if (u.protocol === "http:") return isLoopback(u);
  return true;
}

/**
 * Exact match against the registered URIs. Loopback redirects ignore the port
 * and treat localhost / 127.0.0.1 / [::1] as equivalent (RFC 8252 section 7.3).
 */
export function redirectUriMatches(registered: string[], candidate: string): boolean {
  const c = parse(candidate);
  if (!c) return false;
  return registered.some((r) => {
    if (r === candidate) return true;
    const ru = parse(r);
    if (!ru || !isLoopback(ru) || !isLoopback(c)) return false;
    return ru.pathname === c.pathname && ru.search === c.search;
  });
}
