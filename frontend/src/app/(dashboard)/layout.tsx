import type { ReactNode } from "react";
import { DemoSessionProvider } from "@features/demo-shell/model/DemoSessionContext";
import { DashboardShell } from "@features/demo-shell/ui/DashboardShell";

interface DashboardLayoutProps {
  readonly children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <DemoSessionProvider>
      <DashboardShell>{children}</DashboardShell>
    </DemoSessionProvider>
  );
}
