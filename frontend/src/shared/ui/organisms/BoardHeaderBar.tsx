import type { ReactNode } from "react";
import { cn } from "@shared/lib/cn";
import "./organisms.css";

export interface BoardHeaderBarProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly badges?: ReactNode;
  readonly actions?: ReactNode;
  readonly toolbar?: ReactNode;
  readonly className?: string;
}

export function BoardHeaderBar({
  title,
  subtitle,
  badges,
  actions,
  toolbar,
  className,
}: Readonly<BoardHeaderBarProps>) {
  return (
    <div className={cn("bw-board-header-wrap", className)}>
      <header className="bw-board-header">
        <div className="bw-board-header__copy">
          <div className="bw-board-header__title-row">
            <h1 className="bw-board-header__title">{title}</h1>
            {badges ? (
              <div className="bw-board-header__badges">{badges}</div>
            ) : null}
          </div>

          {subtitle ? (
            <p className="bw-board-header__subtitle">{subtitle}</p>
          ) : null}
        </div>

        {actions ? (
          <div className="bw-board-header__actions">{actions}</div>
        ) : null}
      </header>

      {toolbar ? (
        <div className="bw-board-header__toolbar">{toolbar}</div>
      ) : null}
    </div>
  );
}
