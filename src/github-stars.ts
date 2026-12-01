/** Live GitHub star counts for public marketing CTAs. Never hardcode a number. */

export const WEBCRAWL_ENGINE_REPO = "brainfish-ai/webcrawl";

/**
 * Fetch stargazers_count for a public repo. Cached via Next fetch revalidate.
 * Returns null on any failure so UI can omit the count safely.
 */
export async function fetchGithubStarCount(
  repo: string = WEBCRAWL_ENGINE_REPO,
  options?: { revalidateSeconds?: number },
): Promise<number | null> {
  const revalidate = options?.revalidateSeconds ?? 3600;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "webcrawl.app-docs",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      next: { revalidate },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { stargazers_count?: unknown };
    return typeof data.stargazers_count === "number" && Number.isFinite(data.stargazers_count)
      ? data.stargazers_count
      : null;
  } catch {
    return null;
  }
}

/** Compact display for star counts (e.g. 1250 -> "1.3k"). */
export function formatStarCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) return "";
  if (count < 1000) return String(Math.floor(count));
  const thousands = count / 1000;
  const rounded = thousands >= 10 ? Math.round(thousands) : Math.round(thousands * 10) / 10;
  return `${rounded}k`;
}
