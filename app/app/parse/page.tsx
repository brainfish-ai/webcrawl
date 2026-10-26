"use client";

import { ParseView } from "../../_app/RunViews";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { refreshUser } = useSession();
  return <ParseView refreshUser={refreshUser} />;
}
