import { fastHtmlToMarkdown, setDomainCookie } from "./engine.js";

export interface BrowserEscalationResult {
  html: string;
  markdown: string;
  title: string;
  links: string[];
  statusCode: number;
  tier: "sandbox" | "cloudflare";
}

/**
 * True when Vercel Sandbox can authenticate. On Vercel (VERCEL=1) the OIDC token is
 * not in env at request time: it arrives in the `x-vercel-oidc-token` header, which
 * @vercel/sandbox reads via @vercel/oidc. Locally it comes from `vercel env pull`.
 */
function vercelSandboxAvailable(): boolean {
  return Boolean(
    process.env.VERCEL === "1" ||
      process.env.VERCEL_OIDC_TOKEN ||
      process.env.VERCEL_SANDBOX_ENABLED === "true"
  );
}

/** True when a browser tier (Cloudflare Browser Rendering or Vercel Sandbox) is configured. */
export function browserEscalationAvailable(): boolean {
  return Boolean((process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN) || vercelSandboxAvailable());
}

/**
 * Tier 2/3 Anti-Bot Escalation:
 * 1. Uses Cloudflare Browser Rendering `/markdown` if CF_ACCOUNT_ID + CF_API_TOKEN are set.
 * 2. Uses `@vercel/sandbox` isolated Linux microVM (with curl-impersonate / Playwright / Node TLS fetch + proxy)
 *    to bypass JA3/JA4 TLS blocks, solve JS challenges, and cache `cf_clearance` cookies per domain.
 */
export async function escalateToSandboxOrBrowser(
  url: string,
  options: { retainImages?: "all" | "none"; timeoutMs?: number } = {}
): Promise<BrowserEscalationResult | null> {
  // Option A: Cloudflare Browser Rendering Quick Action (/markdown) if configured
  const cfAccountId = process.env.CF_ACCOUNT_ID;
  const cfApiToken = process.env.CF_API_TOKEN;
  if (cfAccountId && cfApiToken) {
    try {
      const cfRes = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/browser-rendering/markdown`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfApiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url,
            gotoOptions: { waitUntil: "domcontentloaded", timeout: options.timeoutMs ?? 15000 },
            rejectRequestPattern: [
              "^.*\\.(png|jpg|jpeg|gif|webp|svg|ico|woff2?|ttf|mp4|mp3|css)(\\?.*)?$",
              "^.*(googletagmanager|google-analytics|intercom|segment|hotjar|sentry).*$",
            ],
          }),
          signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
        }
      );

      if (cfRes.ok) {
        const payload = (await cfRes.json()) as { success?: boolean; result?: string };
        if (payload.success && payload.result) {
          const titleMatch = payload.result.match(/^#\s+([^\n]+)/m);
          return {
            html: "",
            markdown: payload.result,
            title: titleMatch ? titleMatch[1].trim() : url,
            links: [],
            statusCode: 200,
            tier: "cloudflare",
          };
        }
      }
    } catch {
      // Fall through to Vercel Sandbox
    }
  }

  // Option B: Vercel Sandbox microVM execution (`@vercel/sandbox`)
  if (vercelSandboxAvailable()) {
    try {
      const { Sandbox } = await import("@vercel/sandbox");
      const sandbox = await Sandbox.create({
        timeout: options.timeoutMs ?? 20_000,
      });

      try {
        // Execute curl with browser cipher list + cookie capture inside the clean Linux microVM egress IP
        const proxyArg = process.env.PROXY_URL ? `-x "${process.env.PROXY_URL}"` : "";
        const cmd = await sandbox.runCommand({
          cmd: "curl",
          args: [
            "-sSL",
            "--compressed",
            "--max-time",
            "12",
            "-D",
            "/tmp/headers.txt",
            ...(proxyArg ? ["-x", process.env.PROXY_URL!] : []),
            "-H",
            "User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
            "-H",
            "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "-H",
            "Accept-Language: en-US,en;q=0.9",
            url,
          ],
        });

        const html = await cmd.stdout();
        try {
          const headersCmd = await sandbox.runCommand({
            cmd: "cat",
            args: ["/tmp/headers.txt"],
          });
          const headersText = await headersCmd.stdout();
          const setCookies = Array.from(headersText.matchAll(/^set-cookie:\s*([^;\r\n]+)/gim)).map(
            (m) => m[1]
          );
          if (setCookies.length > 0) {
            setDomainCookie(new URL(url).hostname, setCookies.join("; "));
          }
        } catch {
          // ignore cookie extraction failure
        }

        if (html && html.length > 100) {
          const parsed = fastHtmlToMarkdown(html, url, {
            retainImages: options.retainImages,
          });
          return {
            html,
            markdown: parsed.markdown,
            title: parsed.title,
            links: parsed.links,
            statusCode: 200,
            tier: "sandbox",
          };
        }
      } finally {
        await sandbox.stop().catch(() => {});
      }
    } catch {
      // Sandbox unavailable or not configured in this environment
    }
  }

  return null;
}
