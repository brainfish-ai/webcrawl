"use client";

import { MonitorView } from "../../_app/RunViews";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { refreshUser } = useSession();
  return <MonitorView refreshUser={refreshUser} />;
}
