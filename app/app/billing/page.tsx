"use client";

import { BillingView } from "../../_app/BillingView";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { refreshUser } = useSession();
  return <BillingView refreshUser={refreshUser} />;
}
