import { redirect } from "next/navigation";

// `/app` lands on the first playground view. `/app#billing` style links are
// rewritten client-side by AppShell after this redirect keeps the hash.
export default function DashboardIndex() {
  redirect("/app/search");
}
