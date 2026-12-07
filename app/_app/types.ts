export interface SsrUser {
  id: string;
  email: string;
  name?: string | null;
  createdAt?: string | null;
  plan?: "free" | "pro" | "enterprise";
  unlimited?: boolean;
  monthlyCreditLimit: number;
  creditsUsed: number;
  bonusCredits?: number;
  creditsRemaining: number;
}

export type RunViewId = "search" | "scrape" | "interact" | "parse" | "crawl" | "monitor";
export type AccountViewId = "activity" | "usage" | "billing" | "keys" | "settings";
export type ViewId = "overview" | RunViewId | AccountViewId;

/** Shared by every view: refresh the signed-in user (credits change after each run). */
export type ViewProps = { refreshUser: () => Promise<void> };

export type Json = Record<string, any>;

/** Same-origin JSON call. A 401 means the session ended: go back to /login. */
export async function api(url: string, init?: { method?: string; body?: unknown }): Promise<{ res: Response; data: Json }> {
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    credentials: "same-origin",
    headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 401) {
    window.location.assign("/login");
  }
  let data: Json = {};
  try {
    data = await res.json();
  } catch {
    data = { success: false, error: `The server sent an unreadable response (${res.status}).` };
  }
  return { res, data };
}

export const fmtNum = (n: number | undefined | null) => (n ?? 0).toLocaleString("en");

export function fmtWhen(iso?: string | null) {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return "Just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return d.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Plain names for API endpoints, used in activity and usage tables. */
export const ENDPOINT_LABEL: Record<string, string> = {
  "/v1/search": "Search",
  "/v2/search": "Search",
  "/v1/scrape": "Scrape",
  "/v1/interact": "Interact",
  "/v1/parse": "Parse",
  "/v1/crawl": "Crawl",
  "/v1/map": "Map",
  "/v1/extract": "Extract",
  "/v1/monitors": "Monitor check",
};
export const endpointLabel = (e: string) => ENDPOINT_LABEL[e] ?? e.replace(/^\/v\d\//, "");
