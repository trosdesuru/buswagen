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

const ICON_SOURCES: Record<DispatchIconName, string> = {
  chevron: "/images/dispatch/icon-chevron.svg",
  close: "/images/dispatch/icon-close.svg",
  drivers: "/images/dispatch/icon-drivers.svg",
  fleet: "/images/dispatch/icon-fleet.svg",
  home: "/images/dispatch/icon-home.svg",
  "more-horizontal": "/images/dispatch/icon-more-horizontal.svg",
  profile: "/images/dispatch/icon-profile.svg",
  search: "/images/dispatch/icon-search.svg",
  services: "/images/dispatch/icon-services.svg",
  settings: "/images/dispatch/icon-settings.svg",
  "sort-down": "/images/dispatch/icon-sort-down.svg",
  "sort-up": "/images/dispatch/icon-sort-up.svg",
  theme: "/images/dispatch/icon-theme.svg",
};

export interface DispatchIconProps {
  readonly name: DispatchIconName;
  readonly className?: string;
}

export function DispatchIcon({
  name,
  className,
}: Readonly<DispatchIconProps>) {
  return (
    <img
      className={["bw-dispatch-icon", className].filter(Boolean).join(" ")}
      src={ICON_SOURCES[name]}
      alt=""
      aria-hidden="true"
    />
  );
}
