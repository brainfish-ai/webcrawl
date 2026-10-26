"use client";

import { ScrapeView } from "../../_app/RunViews";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { refreshUser } = useSession();
  return <ScrapeView refreshUser={refreshUser} />;
}
