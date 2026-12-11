import type { ReactNode } from "react";
import { DemoSessionProvider } from "@features/demo-shell/model/DemoSessionContext";
import { AppShell } from "@widgets/app-shell/ui/AppShell";

interface DashboardLayoutProps {
  readonly children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <DemoSessionProvider>
      <AppShell>{children}</AppShell>
    </DemoSessionProvider>
  );
}
