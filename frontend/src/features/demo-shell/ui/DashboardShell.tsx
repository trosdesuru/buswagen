"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Badge, Button } from "@shared/ui/atoms";
import { useDemoSession } from "../model/DemoSessionContext";
import { BookCustomDemoBanner } from "./BookCustomDemoBanner";
import { RoleDemoSwitcher } from "./RoleDemoSwitcher";
import "./shell.css";

const AVAILABLE_ROUTES = new Set<string>(["/dispatch", "/fleet"]);

interface DashboardShellProps {
  readonly children: ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const pathname = usePathname();
  const { session, roleDefinition, density, toggleDensity } = useDemoSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const sidebarClasses = [
    "bw-shell__sidebar",
    mobileMenuOpen ? "bw-shell__sidebar--open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (pathname === "/dispatch") {
    return children;
  }

  return (
    <div className="bw-shell" data-density={density}>
      <BookCustomDemoBanner />

      <div className="bw-shell__body">
        <aside className={sidebarClasses} aria-label="Navegación operativa">
          <div className="bw-shell__sidebar-top">
            <div className="bw-shell__brand-block">
              <Link href="/dispatch" className="bw-shell__brand">
                <span className="bw-shell__brand-mark">BW</span>
                <span>Buswagen</span>
              </Link>
              <span className="bw-shell__tenant">{session.demoOrgName}</span>
            </div>

            <nav className="bw-shell__nav-group">
              <span className="bw-shell__nav-caption">
                Módulos habilitados ({roleDefinition.label})
              </span>

              {roleDefinition.navItems.map((item) => {
                const isCurrent = pathname === item.href;
                const isImplemented = AVAILABLE_ROUTES.has(item.href);

                if (!isImplemented) {
                  return (
                    <span
                      key={item.id}
                      className="bw-shell__nav-link"
                      aria-disabled="true"
                      style={{
                        color: "var(--text-disabled)",
                        cursor: "default",
                      }}
                    >
                      <span>{item.label}</span>
                      <span className="bw-shell__nav-tag">{item.phaseTag}</span>
                    </span>
                  );
                }

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={
                      isCurrent
                        ? "bw-shell__nav-link bw-shell__nav-link--active"
                        : "bw-shell__nav-link"
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <span>{item.label}</span>
                    <span className="bw-shell__nav-tag">{item.phaseTag}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="bw-shell__role-card">
            <div>
              <Badge
                tone={roleDefinition.badgeTone}
                label={roleDefinition.areaTag}
              />
            </div>
            <p className="bw-shell__role-summary">{roleDefinition.summary}</p>
          </div>
        </aside>

        <div className="bw-shell__main-column">
          <header className="bw-shell__topbar">
            <div className="bw-shell__topbar-left">
              <div className="bw-shell__mobile-toggle">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  aria-expanded={mobileMenuOpen}
                >
                  {mobileMenuOpen ? "Cerrar menú" : "Menú"}
                </Button>
              </div>

              <Badge
                tone={roleDefinition.badgeTone}
                label={roleDefinition.label}
                meta={roleDefinition.areaTag}
              />
            </div>

            <div className="bw-shell__topbar-right">
              <Button variant="ghost" size="sm" onClick={toggleDensity}>
                {density === "default" ? "Vista compacta" : "Vista estándar"}
              </Button>

              <RoleDemoSwitcher />
            </div>
          </header>

          <main className="bw-shell__content">{children}</main>
        </div>
      </div>
    </div>
  );
}
