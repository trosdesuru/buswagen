"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { RoleDemoSwitcher } from "@features/demo-shell/ui/RoleDemoSwitcher";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { Avatar, Badge, Button } from "@shared/ui/atoms";
import { NavigationItem } from "@shared/ui/molecules/NavigationItem";
import "./app-shell.css";

type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "buswagen_theme";

function applyDocumentTheme(mode: ThemeMode): void {
  if (mode === "dark") {
    document.documentElement.dataset.theme = "dark";
    return;
  }
  delete document.documentElement.dataset.theme;
}

export interface AppShellProps {
  readonly children: ReactNode;
}

export function AppShell({ children }: Readonly<AppShellProps>) {
  const pathname = usePathname();
  const { session, roleDefinition, density, toggleDensity } = useDemoSession();
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const resolvedTheme: ThemeMode =
      savedTheme === "dark" || document.documentElement.dataset.theme === "dark"
        ? "dark"
        : "light";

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
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  }

  const userName = session.visitorName ?? roleDefinition.label;

  return (
    <div className="bw-app-shell" data-density={density}>
      <header className="bw-app-shell__header">
        <div className="bw-app-shell__header-left">
          <div className="bw-app-shell__mobile-toggle">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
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
          <Badge tone="info" label="SANDBOX DEMO" />
          <Button variant="borderless" size="xs" onClick={toggleDensity}>
            {density === "default" ? "Vista compacta" : "Vista estándar"}
          </Button>
          <Link href="/" className="bw-app-shell__exit-link">
            Salir a inicio
          </Link>
        </div>
      </header>

      <div className="bw-app-shell__body">
        <aside
          className={cn(
            "bw-app-shell__sidebar",
            mobileMenuOpen && "bw-app-shell__sidebar--open",
          )}
          aria-label="Navegación principal"
        >
          <div className="bw-app-shell__sidebar-sections">
            <nav className="bw-app-shell__nav-section" aria-label="Menú">
              <h2>Menú</h2>
              <ul>
                <NavigationItem
                  label={t("navigation.dispatch")}
                  icon="home"
                  href="/dispatch"
                  active={pathname === "/dispatch"}
                />
                <NavigationItem
                  label={t("navigation.fleet")}
                  icon="fleet"
                  href="/fleet"
                  active={pathname === "/fleet"}
                />
                <NavigationItem
                  label={t("navigation.services")}
                  icon="services"
                  href="/services"
                  active={pathname === "/services"}
                />
                <NavigationItem
                  label={t("navigation.incidents")}
                  icon="alert"
                  href="/incidents"
                  active={pathname === "/incidents"}
                />
              </ul>
            </nav>

            <nav className="bw-app-shell__nav-section" aria-label="Opciones">
              <h2>Opciones</h2>
              <ul>
                <NavigationItem
                  label="Opciones Perfil"
                  icon="profile"
                  hasChevron
                />
                <NavigationItem label="Configuración" icon="settings" />
                <NavigationItem
                  label={theme === "dark" ? "Tema claro" : "Tema oscuro"}
                  icon="theme"
                  pressed={theme === "dark"}
                  onClick={handleToggleTheme}
                />
              </ul>
            </nav>
          </div>

          <div className="bw-app-shell__sidebar-footer">
            <div className="bw-app-shell__role-switcher">
              <RoleDemoSwitcher />
            </div>

            <div className="bw-app-shell__profile">
              <Avatar kind="employee" />
              <span className="bw-app-shell__profile-info">
                <span className="bw-app-shell__profile-name">{userName}</span>
                <Badge
                  tone={roleDefinition.badgeTone}
                  label={roleDefinition.areaTag}
                />
              </span>
            </div>
          </div>
        </aside>

        <main className="bw-app-shell__main">{children}</main>
      </div>
    </div>
  );
}
