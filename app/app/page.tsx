"use client";

import { useEffect } from "react";

const VIEWS = new Set(["overview", "search", "scrape", "interact", "parse", "crawl", "monitor", "activity", "usage", "billing", "keys", "settings"]);

/**
 * `/app` picks the view on the client: only the browser can see the hash in
 * old links (`/app#billing`, Stripe `?checkout=success#billing`). A server
 * redirect here streams through loading.tsx and loses that hash.
 */
export default function DashboardIndex() {
  useEffect(() => {
    const h = window.location.hash.slice(1);
    const view = VIEWS.has(h) ? h : "overview";
    window.location.replace(`/app/${view}${window.location.search}`);
  }, []);
  return null;
}
