import type { ReactNode } from "react";
import { cn } from "@shared/lib/cn";
import { AppIcon, type AppIconName } from "../atoms";
import "./molecules.css";

export interface EmptyStateProps {
  readonly title: string;
  readonly description?: string;
  readonly icon?: AppIconName;
  readonly action?: ReactNode;
  readonly compact?: boolean;
  readonly className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false,
  className,
}: Readonly<EmptyStateProps>) {
  return (
    <div
      className={cn(
        "bw-empty-state",
        compact && "bw-empty-state--compact",
        className,
      )}
    >
      {icon ? (
        <span className="bw-empty-state__icon" aria-hidden="true">
          <AppIcon name={icon} size={compact ? 18 : 22} />
        </span>
      ) : null}

      <p className="bw-empty-state__title">{title}</p>

      {description ? (
        <p className="bw-empty-state__description">{description}</p>
      ) : null}

      {action ? <div className="bw-empty-state__action">{action}</div> : null}
    </div>
  );
}
