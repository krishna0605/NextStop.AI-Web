import type { Metadata } from "next";

import { canAccessOpsConsole } from "@/lib/env";
import { buildSeoMetadata } from "@/lib/seo";
import { requireWorkspaceAccess } from "@/lib/workspace-page";

import { DashboardShell } from "./DashboardShell";

export const metadata: Metadata = buildSeoMetadata({
  title: "Dashboard",
  description: "Private NextStop.ai workspace dashboard.",
  path: "/dashboard",
  noIndex: true,
});

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, access } = await requireWorkspaceAccess();

  return (
    <DashboardShell
      user={user}
      profile={access.profile}
      canAccessOps={canAccessOpsConsole(user.email)}
    >
      {children}
    </DashboardShell>
  );
}
