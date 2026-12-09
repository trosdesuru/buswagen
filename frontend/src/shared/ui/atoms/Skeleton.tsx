import "./atoms.css";

export type SkeletonShape = "none" | "control" | "card" | "pill";

export interface SkeletonProps {
  readonly width?: string;
  readonly height?: string;
  readonly shape?: SkeletonShape;
  readonly ariaLabel?: string;
}

export function Skeleton({
  width,
  height,
  shape = "control",
  ariaLabel = "Cargando contenido",
}: SkeletonProps) {
  return (
    <progress
      className={`bw-skeleton bw-skeleton--${shape}`}
      style={{ width, height }}
      aria-label={ariaLabel}
    />
  );
}
