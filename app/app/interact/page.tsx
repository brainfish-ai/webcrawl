"use client";

import { InteractView } from "../../_app/RunViews";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { refreshUser } = useSession();
  return <InteractView refreshUser={refreshUser} />;
}
