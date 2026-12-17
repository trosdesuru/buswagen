import { cn } from "@shared/lib/cn";
import type { SemanticTone } from "@shared/model/session";
import { AppIcon, Card, Skeleton, type AppIconName } from "../atoms";
import "./molecules.css";

export type KpiCardTone =
  | "default"
  | "accent"
  | Extract<SemanticTone, "success" | "info" | "warning" | "danger">;

export interface KpiCardProps {
  readonly label: string;
  readonly value: string | number;
  readonly subtitle?: string;
  readonly icon?: AppIconName;
  readonly tone?: KpiCardTone;
  readonly isLoading?: boolean;
  readonly className?: string;
}

export function KpiCard({
  label,
  value,
  subtitle,
  icon,
  tone = "default",
  isLoading = false,
  className,
}: Readonly<KpiCardProps>) {
  return (
    <Card
      variant="default"
      padding="md"
      className={cn("bw-kpi-card", className)}
      aria-busy={isLoading || undefined}
    >
      <div className="bw-kpi-card__header">
        <span className="bw-kpi-card__label">{label}</span>
        {icon ? (
          <AppIcon name={icon} size={16} className="bw-kpi-card__icon" />
        ) : null}
      </div>

      {isLoading ? (
        <Skeleton width="6rem" height="2rem" />
      ) : (
        <span
          className={cn(
            "bw-kpi-card__value",
            tone !== "default" && `bw-kpi-card__value--${tone}`,
          )}
        >
          {value}
        </span>
      )}

      {subtitle ? (
        <span className="bw-kpi-card__subtitle">{subtitle}</span>
      ) : null}
    </Card>
  );
}
