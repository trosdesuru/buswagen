"use client";

import {
  IconLogout,
  IconMoon,
  IconSelector,
  IconSun,
  IconUserEdit,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import {
  DEMO_SESSION_STORAGE_KEY,
  ROLE_SELECT_OPTIONS,
} from "@features/demo-shell/model/roleConfig";
import { isActorRole } from "@shared/model/session";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon, Avatar, Badge, Button, Card, Input } from "@shared/ui/atoms";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@shared/ui/molecules/DropdownMenu";
import { NavigationItem } from "@shared/ui/molecules/NavigationItem";
import "./app-shell.css";

type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "buswagen_theme";
const DEMO_ORG_SLUG = "autocares-demo";

function applyDocumentTheme(mode: ThemeMode): void {
  if (mode === "dark") {
    document.documentElement.dataset.theme = "dark";
    return;
  }
  delete document.documentElement.dataset.theme;
}

function persistVisitorDisplayName(nextName: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const record =
      typeof parsed === "object" && parsed !== null
        ? { ...(parsed as Record<string, unknown>) }
        : {};
    record.visitor_name = nextName;
    window.sessionStorage.setItem(
      DEMO_SESSION_STORAGE_KEY,
      JSON.stringify(record),
    );
  } catch {
    // Ignorar errores de cuota o almacenamiento restringido
  }
}

interface EditProfileModalProps {
  readonly currentName: string;
  readonly organizationName: string;
  readonly roleLabel: string;
  readonly onSave: (nextName: string) => void;
  readonly onClose: () => void;
}

function EditProfileModal({
  currentName,
  organizationName,
  roleLabel,
  onSave,
  onClose,
}: Readonly<EditProfileModalProps>) {
  const [nameInput, setNameInput] = useState<string>(currentName);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const cleaned = nameInput.trim();
    if (cleaned.length < 2) {
      return;
    }
    onSave(cleaned);
    onClose();
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="edit-profile-modal-title"
      className="bw-profile-modal"
    >
      <button
        type="button"
        aria-label={t("common.close")}
        className="bw-profile-modal__backdrop"
        onClick={onClose}
      />

      <Card
        variant="elevated"
        padding="none"
        className="bw-profile-modal__panel"
      >
        <header className="bw-profile-modal__header">
          <div>
            <h2
              id="edit-profile-modal-title"
              className="bw-profile-modal__title"
            >
              {t("profileMenu.editProfileTitle")}
            </h2>
            <p className="bw-profile-modal__subtitle">
              {t("profileMenu.editProfileSubtitle")}
            </p>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <AppIcon name="close" />
          </Button>
        </header>

        <form className="bw-profile-modal__form" onSubmit={handleSubmit}>
          <Input
            id="profile-display-name"
            label={t("profileMenu.displayNameLabel")}
            placeholder={t("profileMenu.displayNamePlaceholder")}
            required
            minLength={2}
            maxLength={80}
            value={nameInput}
            onChange={(event) => setNameInput(event.target.value)}
          />

          <dl className="bw-profile-modal__meta">
            <div className="bw-profile-modal__meta-row">
              <dt>{t("profileMenu.organizationLabel")}</dt>
              <dd>{organizationName}</dd>
            </div>
            <div className="bw-profile-modal__meta-row">
              <dt>{t("profileMenu.roleLabel")}</dt>
              <dd>{roleLabel}</dd>
            </div>
          </dl>

          <footer className="bw-profile-modal__footer">
            <Button variant="secondary" size="sm" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={nameInput.trim().length < 2}
            >
              {t("common.save")}
            </Button>
          </footer>
        </form>
      </Card>
    </dialog>
  );
}

export interface AppShellProps {
  readonly children: ReactNode;
}

export function AppShell({ children }: Readonly<AppShellProps>) {
  const pathname = usePathname();
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [customVisitorName, setCustomVisitorName] = useState<string | null>(
    null,
  );
  const [isEditProfileOpen, setIsEditProfileOpen] = useState<boolean>(false);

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

  function handleSaveProfileName(nextName: string): void {
    setCustomVisitorName(nextName);
    persistVisitorDisplayName(nextName);
  }

  const isDemoMode = session.demoOrgSlug === DEMO_ORG_SLUG;
  const userName =
    customVisitorName ?? session.visitorName ?? roleDefinition.label;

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
          className={cn(
            "bw-app-shell__sidebar",
            mobileMenuOpen && "bw-app-shell__sidebar--open",
          )}
          aria-label="Navegación principal"
        >
          <div className="bw-app-shell__sidebar-sections">
            <nav
              className="bw-app-shell__nav-section"
              aria-label={t("navigation.sectionOperations")}
            >
              <h2>{t("navigation.sectionOperations")}</h2>
              <ul>
                <li>
                  <NavigationItem
                    label={t("navigation.dispatch")}
                    icon="home"
                    href="/dispatch"
                    active={pathname === "/dispatch"}
                  />
                </li>
                <li>
                  <NavigationItem
                    label={t("navigation.incidents")}
                    icon="alert"
                    href="/incidents"
                    active={pathname === "/incidents"}
                  />
                </li>
                <li>
                  <NavigationItem
                    label={t("navigation.hrTimesheets")}
                    icon="clock"
                    href="/hr-timesheets"
                    active={pathname === "/hr-timesheets"}
                  />
                </li>
              </ul>
            </nav>

            <nav
              className="bw-app-shell__nav-section"
              aria-label={t("navigation.sectionResources")}
            >
              <h2>{t("navigation.sectionResources")}</h2>
              <ul>
                <li>
                  <NavigationItem
                    label={t("navigation.drivers")}
                    icon="drivers"
                    href="/drivers"
                    active={pathname === "/drivers"}
                  />
                </li>
                <li>
                  <NavigationItem
                    label={t("navigation.fleet")}
                    icon="fleet"
                    href="/fleet"
                    active={pathname === "/fleet"}
                  />
                </li>
                <li>
                  <NavigationItem
                    label={t("navigation.services")}
                    icon="services"
                    href="/services"
                    active={pathname === "/services"}
                  />
                </li>
              </ul>
            </nav>
          </div>

          <div className="bw-app-shell__sidebar-footer">
            <DropdownMenu>
              <DropdownMenuTrigger
                ariaLabel={t("profileMenu.openMenuLabel")}
                className="bw-app-shell__profile-trigger"
              >
                <Avatar kind="employee" />
                <span className="bw-app-shell__profile-info">
                  <span className="bw-app-shell__profile-name">{userName}</span>
                  <Badge
                    tone={roleDefinition.badgeTone}
                    label={roleDefinition.areaTag}
                  />
                </span>
                <IconSelector
                  size={16}
                  stroke={1.75}
                  className="bw-app-shell__profile-chevron"
                  aria-hidden="true"
                />
              </DropdownMenuTrigger>

              <DropdownMenuContent side="top" align="start">
                <div className="bw-app-shell__profile-summary">
                  <span className="bw-app-shell__profile-summary-name">
                    {userName}
                  </span>
                  <span className="bw-app-shell__profile-summary-meta">
                    {session.demoOrgName} · {roleDefinition.label}
                  </span>
                </div>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  icon={<IconUserEdit size={16} stroke={1.75} />}
                  onSelect={() => setIsEditProfileOpen(true)}
                >
                  {t("profileMenu.editProfile")}
                </DropdownMenuItem>

                <DropdownMenuItem
                  icon={
                    theme === "dark" ? (
                      <IconSun size={16} stroke={1.75} />
                    ) : (
                      <IconMoon size={16} stroke={1.75} />
                    )
                  }
                  onSelect={handleToggleTheme}
                >
                  {theme === "dark"
                    ? t("profileMenu.themeLight")
                    : t("profileMenu.themeDark")}
                </DropdownMenuItem>

                {isDemoMode ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel>
                      {t("profileMenu.demoRoleSection")}
                    </DropdownMenuLabel>
                    {ROLE_SELECT_OPTIONS.map((option) => (
                      <DropdownMenuItem
                        key={option.value}
                        checked={option.value === activeRole}
                        onSelect={() => {
                          if (isActorRole(option.value)) {
                            setActiveRole(option.value);
                          }
                        }}
                      >
                        {option.label}
                      </DropdownMenuItem>
                    ))}
                  </>
                ) : null}

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  href="/"
                  icon={<IconLogout size={16} stroke={1.75} />}
                >
                  {t("profileMenu.exitToHome")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>

        <main className="bw-app-shell__main">{children}</main>
      </div>

      {isEditProfileOpen ? (
        <EditProfileModal
          currentName={userName}
          organizationName={session.demoOrgName}
          roleLabel={roleDefinition.label}
          onSave={handleSaveProfileName}
          onClose={() => setIsEditProfileOpen(false)}
        />
      ) : null}
    </div>
  );
}
