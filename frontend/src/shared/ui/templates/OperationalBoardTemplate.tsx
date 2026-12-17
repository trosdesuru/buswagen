import type { ReactNode } from "react";
import { cn } from "@shared/lib/cn";
import {
  AlertBanner,
  type AlertBannerTone,
  type KpiCardProps,
} from "../molecules";
import {
  BoardHeaderBar,
  ForbiddenStateView,
  KpiStrip,
  type ForbiddenHeadingLevel,
  type KpiStripColumns,
} from "../organisms";
import "./templates.css";

export interface OperationalBoardBanner {
  readonly id: string;
  readonly tone?: AlertBannerTone;
  readonly title?: string;
  readonly message: ReactNode;
  readonly action?: ReactNode;
  readonly onDismiss?: () => void;
  readonly live?: "auto" | "off";
}

export interface OperationalBoardTemplateProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly headerBadges?: ReactNode;
  readonly headerActions?: ReactNode;
  readonly headerToolbar?: ReactNode;
  readonly isForbidden?: boolean;
  readonly forbiddenTitle?: string;
  readonly forbiddenDescription?: string;
  readonly forbiddenBadgeLabel?: string;
  readonly forbiddenRoleBadge?: ReactNode;
  readonly forbiddenAction?: ReactNode;
  readonly forbiddenHeadingLevel?: ForbiddenHeadingLevel;
  readonly banners?: readonly OperationalBoardBanner[];
  readonly kpis?: readonly (KpiCardProps & { readonly id: string })[];
  readonly kpisAriaLabel?: string;
  readonly kpisColumns?: KpiStripColumns;
  readonly isLoading?: boolean;
  readonly toolbar?: ReactNode;
  readonly children: ReactNode;
  readonly overlays?: ReactNode;
  readonly className?: string;
}

export function OperationalBoardTemplate({
  title,
  subtitle,
  headerBadges,
  headerActions,
  headerToolbar,
  isForbidden = false,
  forbiddenTitle,
  forbiddenDescription,
  forbiddenBadgeLabel,
  forbiddenRoleBadge,
  forbiddenAction,
  forbiddenHeadingLevel = "h1",
  banners,
  kpis,
  kpisAriaLabel = title,
  kpisColumns = 4,
  isLoading = false,
  toolbar,
  children,
  overlays,
  className,
}: Readonly<OperationalBoardTemplateProps>) {
  if (isForbidden) {
    return (
      <div className={cn("bw-board-template", className)}>
        <ForbiddenStateView
          title={forbiddenTitle ?? title}
          description={forbiddenDescription}
          badgeLabel={forbiddenBadgeLabel}
          roleBadge={forbiddenRoleBadge}
          action={forbiddenAction}
          headingLevel={forbiddenHeadingLevel}
        />
        {overlays ?? null}
      </div>
    );
  }

  return (
    <div className={cn("bw-board-template", className)}>
      <BoardHeaderBar
        title={title}
        subtitle={subtitle}
        badges={headerBadges}
        actions={headerActions}
        toolbar={headerToolbar}
      />

      {banners && banners.length > 0 ? (
        <div className="bw-board-template__banners">
          {banners.map((banner) => (
            <AlertBanner
              key={banner.id}
              tone={banner.tone}
              title={banner.title}
              action={banner.action}
              onDismiss={banner.onDismiss}
              live={banner.live}
            >
              {banner.message}
            </AlertBanner>
          ))}
        </div>
      ) : null}

      {kpis && kpis.length > 0 ? (
        <KpiStrip
          ariaLabel={kpisAriaLabel}
          items={kpis}
          columns={kpisColumns}
          isLoading={isLoading}
        />
      ) : null}

      {toolbar ? (
        <div className="bw-board-template__toolbar">{toolbar}</div>
      ) : null}

      <div className="bw-board-template__body">{children}</div>

      {overlays ?? null}
    </div>
  );
}
