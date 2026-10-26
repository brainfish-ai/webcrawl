"use client";

import { CrawlView } from "../../_app/RunViews";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { refreshUser } = useSession();
  return <CrawlView refreshUser={refreshUser} />;
}
