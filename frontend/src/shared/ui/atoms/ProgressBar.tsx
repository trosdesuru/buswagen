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

function normalizeProgress(
  value: number,
  min: number,
  max: number,
): {
  readonly normalizedValue: number;
  readonly normalizedMax: number;
} {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin + 100;
  const safeValue = Number.isFinite(value)
    ? Math.min(safeMax, Math.max(safeMin, value))
    : safeMin;

  return {
    normalizedValue: safeValue - safeMin,
    normalizedMax: safeMax - safeMin,
  };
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
  const { normalizedValue, normalizedMax } = normalizeProgress(value, min, max);

  return (
    <progress
      value={normalizedValue}
      max={normalizedMax}
      aria-label={ariaLabel}
      aria-valuetext={ariaValueText}
      className={cn(
        "bw-progress",
        `bw-progress--${size}`,
        `bw-progress--${tone}`,
        className,
      )}
    />
  );
}
