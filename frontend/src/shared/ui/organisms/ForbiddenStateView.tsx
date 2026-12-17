import type { ReactNode } from "react";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon, Badge, Card } from "../atoms";
import "./organisms.css";

export type ForbiddenHeadingLevel = "h1" | "h2";

export interface ForbiddenStateViewProps {
  readonly title: string;
  readonly description?: string;
  readonly badgeLabel?: string;
  readonly roleBadge?: ReactNode;
  readonly action?: ReactNode;
  readonly headingLevel?: ForbiddenHeadingLevel;
  readonly className?: string;
}

export function ForbiddenStateView({
  title,
  description,
  badgeLabel,
  roleBadge,
  action,
  headingLevel = "h1",
  className,
}: Readonly<ForbiddenStateViewProps>) {
  const Heading = headingLevel;
  const resolvedBadgeLabel = badgeLabel ?? t("errors.forbiddenBadge");
  const resolvedDescription = description ?? t("errors.forbiddenDefault");

  return (
    <Card
      as="section"
      variant="default"
      padding="lg"
      className={cn("bw-forbidden-state", className)}
    >
      <div className="bw-forbidden-state__badges">
        <span className="bw-forbidden-state__icon" aria-hidden="true">
          <AppIcon name="alert" size={16} />
        </span>
        <Badge tone="danger" label={resolvedBadgeLabel} />
        {roleBadge ?? null}
      </div>

      <Heading className="bw-forbidden-state__title">{title}</Heading>

      <p className="bw-forbidden-state__description">{resolvedDescription}</p>

      {action ? (
        <div className="bw-forbidden-state__actions">{action}</div>
      ) : null}
    </Card>
  );
}
