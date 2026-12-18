import {
  IconAlertTriangle,
  IconBus,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconClock,
  IconDots,
  IconDotsVertical,
  IconDownload,
  IconEdit,
  IconFilter,
  IconHome,
  IconLogout,
  IconMoon,
  IconPlus,
  IconRefresh,
  IconRoute,
  IconSearch,
  IconSelector,
  IconSettings,
  IconSun,
  IconUserCircle,
  IconUserEdit,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type AppIconName =
  | "alert"
  | "calendar"
  | "check"
  | "chevron"
  | "chevron-left"
  | "clock"
  | "close"
  | "dots-vertical"
  | "download"
  | "drivers"
  | "edit"
  | "filter"
  | "fleet"
  | "home"
  | "logout"
  | "more-horizontal"
  | "plus"
  | "profile"
  | "refresh"
  | "search"
  | "selector"
  | "services"
  | "settings"
  | "sort-down"
  | "sort-up"
  | "sun"
  | "theme"
  | "user-edit";

type TablerIconComponent = typeof IconHome;

const ICON_COMPONENTS: Record<AppIconName, TablerIconComponent> = {
  alert: IconAlertTriangle,
  calendar: IconCalendar,
  check: IconCheck,
  chevron: IconChevronRight,
  "chevron-left": IconChevronLeft,
  clock: IconClock,
  close: IconX,
  "dots-vertical": IconDotsVertical,
  download: IconDownload,
  drivers: IconUsers,
  edit: IconEdit,
  filter: IconFilter,
  fleet: IconBus,
  home: IconHome,
  logout: IconLogout,
  "more-horizontal": IconDots,
  plus: IconPlus,
  profile: IconUserCircle,
  refresh: IconRefresh,
  search: IconSearch,
  selector: IconSelector,
  services: IconRoute,
  settings: IconSettings,
  "sort-down": IconChevronDown,
  "sort-up": IconChevronUp,
  sun: IconSun,
  theme: IconMoon,
  "user-edit": IconUserEdit,
};

const COMPACT_ICONS = new Set<AppIconName>(["sort-up", "sort-down"]);

export interface AppIconProps {
  readonly name: AppIconName;
  readonly size?: number;
  readonly stroke?: number;
  readonly className?: string;
}

export function AppIcon({
  name,
  size,
  stroke = 1.75,
  className,
}: Readonly<AppIconProps>) {
  const IconComponent = ICON_COMPONENTS[name];
  const resolvedSize = size ?? (COMPACT_ICONS.has(name) ? 10 : 16);

  return (
    <IconComponent
      className={cn("bw-app-icon", className)}
      size={resolvedSize}
      stroke={stroke}
      aria-hidden="true"
    />
  );
}
