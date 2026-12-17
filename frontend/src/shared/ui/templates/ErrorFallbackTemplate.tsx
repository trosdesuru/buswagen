"use client";

import type { ReactNode } from "react";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon, Badge, Button, Card } from "../atoms";
import "./templates.css";

export type ErrorFallbackHeadingLevel = "h1" | "h2";

export interface ErrorFallbackTemplateProps {
  readonly title?: string;
  readonly description?: string;
  readonly badgeLabel?: string;
  readonly retryLabel?: string;
  readonly onReset?: () => void;
  readonly action?: ReactNode;
  readonly headingLevel?: ErrorFallbackHeadingLevel;
  readonly className?: string;
}

export function ErrorFallbackTemplate({
  title,
  description,
  badgeLabel,
  retryLabel,
  onReset,
  action,
  headingLevel = "h1",
  className,
}: Readonly<ErrorFallbackTemplateProps>) {
  const Heading = headingLevel;
  const resolvedTitle = title ?? t("errors.unexpectedTitle");
  const resolvedDescription = description ?? t("errors.unexpectedDescription");
  const resolvedRetryLabel = retryLabel ?? t("common.retry");

  return (
    <div className={cn("bw-error-fallback-wrap", className)}>
      <Card
        as="section"
        variant="default"
        padding="lg"
        className="bw-error-fallback"
        role="alert"
      >
        <div className="bw-error-fallback__header">
          <span className="bw-error-fallback__icon" aria-hidden="true">
            <AppIcon name="alert" size={16} />
          </span>
          {badgeLabel ? <Badge tone="danger" label={badgeLabel} /> : null}
        </div>

        <Heading className="bw-error-fallback__title">{resolvedTitle}</Heading>

        <p className="bw-error-fallback__description">{resolvedDescription}</p>

        {onReset || action ? (
          <div className="bw-error-fallback__actions">
            {onReset ? (
              <Button variant="primary" size="sm" onClick={onReset}>
                <AppIcon name="refresh" size={14} />
                <span>{resolvedRetryLabel}</span>
              </Button>
            ) : null}
            {action ?? null}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
