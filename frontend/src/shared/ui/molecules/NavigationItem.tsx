import Link from "next/link";
import { cn } from "@shared/lib/cn";
import { AppIcon, type AppIconName } from "../atoms/AppIcon";

export interface NavigationItemProps {
  readonly label: string;
  readonly icon: AppIconName;
  readonly href?: string;
  readonly active?: boolean;
  readonly hasChevron?: boolean;
  readonly pressed?: boolean;
  readonly onClick?: () => void;
}

export function NavigationItem({
  label,
  icon,
  href,
  active = false,
  hasChevron = false,
  pressed,
  onClick,
}: Readonly<NavigationItemProps>) {
  const baseClassName = cn("bw-nav-item", active && "bw-nav-item--active");

  const content = (
    <>
      <AppIcon name={icon} />
      <span>{label}</span>
      {hasChevron ? (
        <AppIcon name="chevron" className="bw-nav-item__chevron" />
      ) : null}
    </>
  );

  if (href) {
    return (
      <li>
        <Link
          className={baseClassName}
          href={href}
          aria-current={active ? "page" : undefined}
        >
          {content}
        </Link>
      </li>
    );
  }

  if (onClick) {
    return (
      <li>
        <button
          type="button"
          className={cn(
            "bw-button bw-button--ghost bw-button--full",
            baseClassName,
            "bw-nav-item--action",
          )}
          aria-pressed={pressed}
          onClick={onClick}
        >
          {content}
        </button>
      </li>
    );
  }

  return (
    <li>
      <span className={baseClassName} aria-disabled="true">
        {content}
      </span>
    </li>
  );
}
