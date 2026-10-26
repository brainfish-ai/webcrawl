"use client";

import { SettingsView } from "../../_app/AccountViews";
import { useSession } from "../../_app/AppShell";

export default function Page() {
  const { user, refreshUser } = useSession();
  return <SettingsView user={user} refreshUser={refreshUser} />;
}
