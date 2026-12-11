import Link from "next/link";
import { cn } from "@shared/lib/cn";
import { DispatchIcon, type DispatchIconName } from "../atoms/DispatchIcon";

export interface NavigationItemProps {
  readonly label: string;
  readonly icon: DispatchIconName;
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
  const baseClassName = cn(
    "bw-dispatch-nav-item",
    active && "bw-dispatch-nav-item--active",
  );

  const content = (
    <>
      <DispatchIcon name={icon} />
      <span>{label}</span>
      {hasChevron ? (
        <DispatchIcon
          name="chevron"
          className="bw-dispatch-nav-item__chevron"
        />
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
          )}
          style={{ justifyContent: "flex-start" }}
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
