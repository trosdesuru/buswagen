import { cn } from "@shared/lib/cn";
import type { SemanticTone } from "@shared/model/session";
import "./atoms.css";

export type ProgressBarTone = "accent" | SemanticTone;
export type ProgressBarSize = "sm" | "md";

export interface ProgressBarProps {
  readonly value: number;
  readonly min?: number;
  readonly max?: number;
  readonly tone?: ProgressBarTone;
  readonly size?: ProgressBarSize;
  readonly "aria-label": string;
  readonly "aria-valuetext"?: string;
  readonly className?: string;
}

function clampProgressRange(
  value: number,
  min: number,
  max: number,
): {
  readonly safeMin: number;
  readonly safeMax: number;
  readonly safeValue: number;
  readonly percentage: number;
} {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin + 100;
  const safeValue = Number.isFinite(value)
    ? Math.min(safeMax, Math.max(safeMin, value))
    : safeMin;
  const rawPercent = ((safeValue - safeMin) / (safeMax - safeMin)) * 100;
  const percentage = Math.round(rawPercent * 100) / 100;

  return { safeMin, safeMax, safeValue, percentage };
}

export function ProgressBar({
  value,
  min = 0,
  max = 100,
  tone = "accent",
  size = "md",
  "aria-label": ariaLabel,
  "aria-valuetext": ariaValueText,
  className,
}: Readonly<ProgressBarProps>) {
  const { safeMin, safeMax, safeValue, percentage } = clampProgressRange(
    value,
    min,
    max,
  );

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={safeMin}
      aria-valuemax={safeMax}
      aria-valuenow={safeValue}
      aria-valuetext={ariaValueText}
      className={cn("bw-progress", `bw-progress--${size}`, className)}
    >
      <span
        className={cn("bw-progress__fill", `bw-progress__fill--${tone}`)}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
