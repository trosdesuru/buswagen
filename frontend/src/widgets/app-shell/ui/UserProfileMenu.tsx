"use client";

import { ROLE_SELECT_OPTIONS, type RoleDefinition } from "@features/demo-shell";
import { t } from "@shared/i18n";
import type { ActorRole, ThemeMode } from "@shared/model/session";
import { AppIcon, Avatar, Badge } from "@shared/ui/atoms";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@shared/ui/organisms";

export interface UserProfileMenuProps {
  readonly userName: string;
  readonly organizationName: string;
  readonly activeRole: ActorRole;
  readonly roleDefinition: RoleDefinition;
  readonly theme: ThemeMode;
  readonly isDemoMode: boolean;
  readonly onEditProfile: () => void;
  readonly onToggleTheme: () => void;
  readonly onSelectRole: (role: ActorRole) => void;
}

export function UserProfileMenu({
  userName,
  organizationName,
  activeRole,
  roleDefinition,
  theme,
  isDemoMode,
  onEditProfile,
  onToggleTheme,
  onSelectRole,
}: Readonly<UserProfileMenuProps>) {
  return (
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
        <AppIcon
          name="selector"
          size={16}
          className="bw-app-shell__profile-chevron"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent side="top" align="start">
        <div className="bw-app-shell__profile-summary">
          <span className="bw-app-shell__profile-summary-name">{userName}</span>
          <span className="bw-app-shell__profile-summary-meta">
            {organizationName} · {roleDefinition.label}
          </span>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          icon={<AppIcon name="user-edit" size={16} />}
          onSelect={onEditProfile}
        >
          {t("profileMenu.editProfile")}
        </DropdownMenuItem>

        <DropdownMenuItem
          icon={<AppIcon name={theme === "dark" ? "sun" : "theme"} size={16} />}
          onSelect={onToggleTheme}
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
                onSelect={() => onSelectRole(option.value)}
              >
                {option.label}
              </DropdownMenuItem>
            ))}
          </>
        ) : null}

        <DropdownMenuSeparator />

        <DropdownMenuItem href="/" icon={<AppIcon name="logout" size={16} />}>
          {t("profileMenu.exitToHome")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
