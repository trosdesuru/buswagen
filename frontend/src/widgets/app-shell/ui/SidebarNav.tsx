"use client";

import { SHELL_NAV_SECTIONS, type ShellNavSection } from "@features/demo-shell";
import { t } from "@shared/i18n";
import { NavigationItem } from "@shared/ui/molecules";

export interface SidebarNavProps {
  readonly pathname: string;
  readonly sections?: readonly ShellNavSection[];
}

function isRouteActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({
  pathname,
  sections = SHELL_NAV_SECTIONS,
}: Readonly<SidebarNavProps>) {
  return (
    <div className="bw-app-shell__sidebar-sections">
      {sections.map((section) => {
        const sectionTitle = t(section.labelKey);
        return (
          <nav
            key={section.id}
            className="bw-app-shell__nav-section"
            aria-label={sectionTitle}
          >
            <h2>{sectionTitle}</h2>
            <ul>
              {section.items.map((item) => (
                <li key={item.id}>
                  <NavigationItem
                    label={t(item.labelKey)}
                    icon={item.icon}
                    href={item.href}
                    active={isRouteActive(pathname, item.href)}
                  />
                </li>
              ))}
            </ul>
          </nav>
        );
      })}
    </div>
  );
}
