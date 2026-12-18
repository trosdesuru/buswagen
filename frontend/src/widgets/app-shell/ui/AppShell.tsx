"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { EditProfileModal, useDemoSession } from "@features/demo-shell";
import { cn } from "@shared/lib/cn";
import { THEME_STORAGE_KEY, type ThemeMode } from "@shared/model/session";
import { Badge, Button } from "@shared/ui/atoms";
import { SidebarNav } from "./SidebarNav";
import { UserProfileMenu } from "./UserProfileMenu";
import "./app-shell.css";

function applyDocumentTheme(mode: ThemeMode): void {
  if (mode === "dark") {
    document.documentElement.dataset.theme = "dark";
    return;
  }
  delete document.documentElement.dataset.theme;
}

function readPersistedTheme(): ThemeMode {
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (
      savedTheme === "dark" ||
      document.documentElement.dataset.theme === "dark"
    ) {
      return "dark";
    }
  } catch {
    if (document.documentElement.dataset.theme === "dark") {
      return "dark";
    }
  }
  return "light";
}

export interface AppShellProps {
  readonly children: ReactNode;
}

export function AppShell({ children }: Readonly<AppShellProps>) {
  const pathname = usePathname();
  const {
    session,
    activeRole,
    roleDefinition,
    isDemoMode,
    setActiveRole,
    updateVisitorName,
  } = useDemoSession();

  const [theme, setTheme] = useState<ThemeMode>("light");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState<boolean>(false);

  useEffect(() => {
    const resolvedTheme = readPersistedTheme();
    setTheme(resolvedTheme);
    applyDocumentTheme(resolvedTheme);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  function handleToggleTheme(): void {
    const nextTheme: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    applyDocumentTheme(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignorar si localStorage está restringido
    }
  }

  const userName = session.visitorName ?? roleDefinition.label;

  return (
    <div className="bw-app-shell">
      <header className="bw-app-shell__header">
        <div className="bw-app-shell__header-left">
          <div className="bw-app-shell__mobile-toggle">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="bw-app-shell-sidebar"
            >
              {mobileMenuOpen ? "Cerrar menú" : "Menú"}
            </Button>
          </div>

          <Link href="/dispatch" className="bw-app-shell__brand">
            <span className="bw-app-shell__brand-name">Buswagen</span>
            <span className="bw-app-shell__org-name">
              · {session.demoOrgName}
            </span>
          </Link>
        </div>

        <div className="bw-app-shell__header-right">
          {isDemoMode ? <Badge tone="info" label="SANDBOX DEMO" /> : null}
          <Badge tone={roleDefinition.badgeTone} label={roleDefinition.label} />
        </div>
      </header>

      <div className="bw-app-shell__body">
        <aside
          id="bw-app-shell-sidebar"
          className={cn(
            "bw-app-shell__sidebar",
            mobileMenuOpen && "bw-app-shell__sidebar--open",
          )}
          aria-label="Navegación principal"
        >
          <SidebarNav pathname={pathname} />

          <div className="bw-app-shell__sidebar-footer">
            <UserProfileMenu
              userName={userName}
              organizationName={session.demoOrgName}
              activeRole={activeRole}
              roleDefinition={roleDefinition}
              theme={theme}
              isDemoMode={isDemoMode}
              onEditProfile={() => setIsEditProfileOpen(true)}
              onToggleTheme={handleToggleTheme}
              onSelectRole={setActiveRole}
            />
          </div>
        </aside>

        <main className="bw-app-shell__main">{children}</main>
      </div>

      {isEditProfileOpen ? (
        <EditProfileModal
          key={userName}
          currentName={userName}
          organizationName={session.demoOrgName}
          roleLabel={roleDefinition.label}
          onSave={updateVisitorName}
          onClose={() => setIsEditProfileOpen(false)}
        />
      ) : null}
    </div>
  );
}
