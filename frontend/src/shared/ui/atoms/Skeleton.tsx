import type { CSSProperties } from "react";

export interface SkeletonProps {
  readonly width?: string;
  readonly height?: string;
  readonly radius?: "none" | "xs" | "sm" | "md" | "lg" | "full";
  readonly ariaLabel?: string;
}

const RADIUS_MAP: Record<NonNullable<SkeletonProps["radius"]>, string> = {
  none: "var(--border-border-radius-zero)",
  xs: "var(--border-border-radius-xs)",
  sm: "var(--border-border-radius-sm)",
  md: "var(--border-border-radius-md)",
  lg: "var(--border-border-radius-lg)",
  full: "var(--border-border-radius-full)",
};

export function Skeleton({
  width = "100%",
  height = "var(--size-base)",
  radius = "sm",
  ariaLabel = "Cargando contenido",
}: SkeletonProps) {
  const style: CSSProperties = {
    display: "block",
    width,
    height,
    borderRadius: RADIUS_MAP[radius],
    backgroundColor: "var(--color-surface-placeholder)",
    border:
      "var(--border-border-width-3xs) solid var(--color-surface-secondary)",
  };

  return <progress style={style} aria-label={ariaLabel} />;
}
