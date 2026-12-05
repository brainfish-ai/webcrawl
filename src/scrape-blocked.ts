import { isChallengeMarkdown } from "webcrawl/engine/crawler.js";

/**
 * True when the final scrape result (after any browser escalation) is still the
 * site's refusal: an HTTP 401 / 403 / 429 / 503 or a bot-check page.
 * Such results are not content, so they are not cached and not charged.
 * A 404 or other error page is the site's real answer and is left alone.
 */
const BLOCK_STATUSES = new Set([401, 403, 429, 503]);

export function isBlockedScrape(statusCode: number, title: string, markdown: string): boolean {
  if (BLOCK_STATUSES.has(statusCode)) return true;
  return isChallengeMarkdown(title, markdown);
}

export function blockedScrapeError(statusCode: number): string {
  return (
    `Blocked by the site's bot check (HTTP ${statusCode}). No content was returned and no credits were charged. ` +
    "Retry later, or try `render: true` / `stealth: true` if they were off."
  );
}

/** Credits block for a request that was not charged. */
export function zeroChargeCredits(user?: {
  creditsUsed?: number;
  creditsLimit?: number;
  bonusCredits?: number;
}) {
  const used = user?.creditsUsed ?? 0;
  const limit = user?.creditsLimit ?? 0;
  const bonus = Math.max(0, user?.bonusCredits ?? 0);
  return {
    charged: 0,
    baseCredits: 0,
    structuredDataCredits: 0,
    used,
    remaining: Math.max(0, limit - used) + bonus,
    limit,
  };
}
