import Link from "next/link";
import { cn } from "@shared/lib/cn";
import { AppIcon, type AppIconName } from "../atoms";
import "./molecules.css";

export interface NavigationItemProps {
  readonly label: string;
  readonly icon: AppIconName;
  readonly href?: string;
  readonly active?: boolean;
  readonly hasChevron?: boolean;
  readonly pressed?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly onClick?: () => void;
}

export function NavigationItem({
  label,
  icon,
  href,
  active = false,
  hasChevron = false,
  pressed,
  disabled = false,
  className,
  onClick,
}: Readonly<NavigationItemProps>) {
  const baseClassName = cn(
    "bw-nav-item",
    active && "bw-nav-item--active",
    className,
  );

  const content = (
    <>
      <AppIcon name={icon} />
      <span className="bw-nav-item__label">{label}</span>
      {hasChevron ? (
        <AppIcon name="chevron" className="bw-nav-item__chevron" />
      ) : null}
    </>
  );

  if (!disabled && href) {
    return (
      <Link
        className={baseClassName}
        href={href}
        aria-current={active ? "page" : undefined}
      >
        {content}
      </Link>
    );
  }

  if (!disabled && onClick) {
    return (
      <button
        type="button"
        className={cn(baseClassName, "bw-nav-item--action")}
        aria-pressed={pressed}
        onClick={onClick}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      className={cn(baseClassName, "bw-nav-item--disabled")}
      aria-disabled="true"
    >
      {content}
    </span>
  );
}
