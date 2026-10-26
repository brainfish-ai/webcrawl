"use client";

import { SearchView } from "../../_app/RunViews";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { refreshUser } = useSession();
  return <SearchView refreshUser={refreshUser} />;
}
