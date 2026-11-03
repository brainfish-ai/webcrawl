// Reviewer login for app-directory review (OpenAI plugin directory).
// Reviewers can't read an emailed code, so while REVIEWER_LOGIN_EMAIL and
// REVIEWER_LOGIN_CODE are both set, that one email signs in with a fixed code.
// Unset either variable to switch it off. Every other email is untouched.
import { db } from "../db/index.js";

type Env = Record<string, string | undefined>;

/** The fixed code for `email` when reviewer login is enabled and matches, else null. */
export function reviewerLoginCode(email: string, env: Env = process.env): string | null {
  const reviewer = env.REVIEWER_LOGIN_EMAIL?.trim().toLowerCase();
  const code = env.REVIEWER_LOGIN_CODE?.trim();
  if (!reviewer || !code || !/^\d{6}$/.test(code)) return null;
  // Refuse obvious codes so a forgotten env var is not trivially guessable.
  if (/^(\d)\1{5}$/.test(code) || code === "123456" || code === "654321") return null;
  return email.trim().toLowerCase() === reviewer ? code : null;
}

export const REVIEWER_SAMPLE_MONITORS = [
  {
    name: "Hacker News front page",
    url: "https://news.ycombinator.com/",
    watchFor: "New stories about web scraping or AI agents",
    intervalMinutes: 360,
  },
  {
    name: "Node.js releases",
    url: "https://nodejs.org/en/about/previous-releases",
    watchFor: "A new LTS release",
    intervalMinutes: 1440,
  },
  {
    name: "MDN Web Docs blog",
    url: "https://developer.mozilla.org/en-US/blog/",
    watchFor: null,
    intervalMinutes: 1440,
  },
] as const;

/**
 * Creates the reviewer account if needed and gives it sample monitors so the
 * reviewer sees real data on first use. Idempotent: skips monitors whose URL exists.
 */
export async function seedReviewerAccount(env: Env = process.env): Promise<{ email: string; userId: string; created: string[] }> {
  const email = env.REVIEWER_LOGIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("REVIEWER_LOGIN_EMAIL is not set");
  const { user } = await db.findOrCreateUserByEmail(email, "OpenAI Reviewer");
  const existing = new Set((await db.listWebMonitors(user.id)).map((m) => m.url));
  const created: string[] = [];
  for (const m of REVIEWER_SAMPLE_MONITORS) {
    if (existing.has(m.url)) continue;
    await db.createWebMonitor({
      userId: user.id,
      name: m.name,
      mode: "page",
      url: m.url,
      watchFor: m.watchFor,
      intervalMinutes: m.intervalMinutes,
    });
    created.push(m.name);
  }
  return { email, userId: user.id, created };
}
