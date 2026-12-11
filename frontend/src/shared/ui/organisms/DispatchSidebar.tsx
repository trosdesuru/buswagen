"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, type BadgeTone } from "../atoms";
import { Avatar } from "../atoms/Avatar";
import { NavigationItem } from "../molecules/NavigationItem";

type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "buswagen_theme";

function applyDocumentTheme(mode: ThemeMode): void {
  if (mode === "dark") {
    document.documentElement.dataset.theme = "dark";
    return;
  }
  delete document.documentElement.dataset.theme;
}

export interface DispatchSidebarProps {
  readonly userName?: string;
  readonly roleLabel?: string;
  readonly roleTone?: BadgeTone;
}

export function DispatchSidebar({
  userName = "Jefatura de Tráfico",
  roleLabel = "Tráfico",
  roleTone = "info",
}: Readonly<DispatchSidebarProps>) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<ThemeMode>("light");

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const resolvedTheme: ThemeMode =
      savedTheme === "dark" || document.documentElement.dataset.theme === "dark"
        ? "dark"
        : "light";

    setTheme(resolvedTheme);
    applyDocumentTheme(resolvedTheme);
  }, []);

  function handleToggleTheme(): void {
    const nextTheme: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    applyDocumentTheme(nextTheme);
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  }

  return (
    <aside className="bw-dispatch-sidebar" aria-label="Navegación principal">
      <div className="bw-dispatch-sidebar__sections">
        <nav className="bw-dispatch-sidebar__section" aria-label="Menú">
          <h2>Menú</h2>
          <ul>
            <NavigationItem
              label="Inicio"
              icon="home"
              href="/dispatch"
              active={pathname === "/dispatch"}
            />
            <NavigationItem label="Conductores" icon="drivers" href="/fleet" />
            <NavigationItem label="Servicios" icon="services" hasChevron />
            <NavigationItem
              label="Flota"
              icon="fleet"
              href="/fleet"
              active={pathname === "/fleet"}
            />
          </ul>
        </nav>

        <nav className="bw-dispatch-sidebar__section" aria-label="Opciones">
          <h2>Opciones</h2>
          <ul>
            <NavigationItem label="Opciones Perfil" icon="profile" hasChevron />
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

      <div className="bw-dispatch-sidebar__profile">
        <Avatar kind="employee" />
        <span className="bw-dispatch-sidebar__profile-info">
          <span>{userName}</span>
          <Badge tone={roleTone} label={roleLabel} />
        </span>
      </div>
    </aside>
  );
}
