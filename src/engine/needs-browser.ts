/**
 * Local override of needsBrowserEscalation until the published webcrawl
 * package picks up the full-page-markdown threshold bump.
 */
import { isAntiBotChallenge } from "webcrawl/engine/fetcher.js";

/**
 * Detects whether an HTML response is an empty SPA shell or a Cloudflare/WAF challenge page
 * that requires headless browser / Vercel Sandbox escalation.
 */
export function needsBrowserEscalation(
  status: number,
  html: string,
  markdown: string
): boolean {
  if (isAntiBotChallenge(html, status)) {
    return true;
  }
  const text = markdown.trim();
  const lower = html.slice(0, 8000).toLowerCase();
  // Empty or near-empty body: nothing to return until a renderer hydrates it.
  if (text.length === 0) {
    return true;
  }
  // Empty SPA shell check (<div id="root"></div> or <div id="app"></div> with almost no text)
  if (
    text.length < 200 &&
    (lower.includes('id="root"') ||
      lower.includes('id="app"') ||
      lower.includes('id="__next"') ||
      lower.includes('id="__nuxt"'))
  ) {
    return true;
  }
  // Header-only JS pages (quotes.toscrape.com/js): real content lives in a
  // <script> as JSON + document.write / innerHTML, so markdown is just the chrome.
  // Threshold is higher than the empty-SPA check because full-page markdown
  // (default) keeps nav/footer chrome that alone can exceed ~200 chars.
  if (
    text.length < 500 &&
    /<script[\s>]/i.test(html) &&
    /document\.write|innerHTML\s*=/i.test(html)
  ) {
    return true;
  }
  // Big-HTML/no-content SPA shell: a very large page (JS bundles / inline
  // state, e.g. StubHub category pages ~3MB) that yields almost no
  // extractable text is serving its real content client-side.
  if (html.length > 250_000 && text.length < 500) {
    return true;
  }
  return false;
}
