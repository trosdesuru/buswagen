import {
  IconBus,
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconDots,
  IconHome,
  IconMoon,
  IconRoute,
  IconSearch,
  IconSettings,
  IconUserCircle,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type DispatchIconName =
  | "chevron"
  | "close"
  | "drivers"
  | "fleet"
  | "home"
  | "more-horizontal"
  | "profile"
  | "search"
  | "services"
  | "settings"
  | "sort-down"
  | "sort-up"
  | "theme";

type TablerIconComponent = typeof IconHome;

const ICON_COMPONENTS: Record<DispatchIconName, TablerIconComponent> = {
  chevron: IconChevronRight,
  close: IconX,
  drivers: IconUsers,
  fleet: IconBus,
  home: IconHome,
  "more-horizontal": IconDots,
  profile: IconUserCircle,
  search: IconSearch,
  services: IconRoute,
  settings: IconSettings,
  "sort-down": IconChevronDown,
  "sort-up": IconChevronUp,
  theme: IconMoon,
};

const COMPACT_ICONS = new Set<DispatchIconName>(["sort-up", "sort-down"]);

export interface DispatchIconProps {
  readonly name: DispatchIconName;
  readonly size?: number;
  readonly stroke?: number;
  readonly className?: string;
}

export function DispatchIcon({
  name,
  size,
  stroke = 1.75,
  className,
}: Readonly<DispatchIconProps>) {
  const IconComponent = ICON_COMPONENTS[name];
  const resolvedSize = size ?? (COMPACT_ICONS.has(name) ? 10 : 16);

  return (
    <IconComponent
      className={cn("bw-dispatch-icon", className)}
      size={resolvedSize}
      stroke={stroke}
      aria-hidden="true"
    />
  );
}
