import { DispatchIcon, type DispatchIconName } from "../atoms/DispatchIcon";

export interface NavigationItemProps {
  readonly label: string;
  readonly icon: DispatchIconName;
  readonly href?: string;
  readonly active?: boolean;
  readonly hasChevron?: boolean;
}

export function NavigationItem({
  label,
  icon,
  href,
  active = false,
  hasChevron = false,
}: Readonly<NavigationItemProps>) {
  const className = [
    "bw-dispatch-nav-item",
    active ? "bw-dispatch-nav-item--active" : "",
  ]
    .filter(Boolean)
    .join(" ");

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

  return (
    <li>
      {href ? (
        <a
          className={className}
          href={href}
          aria-current={active ? "page" : undefined}
        >
          {content}
        </a>
      ) : (
        <span className={className} aria-disabled="true">
          {content}
        </span>
      )}
    </li>
  );
}
