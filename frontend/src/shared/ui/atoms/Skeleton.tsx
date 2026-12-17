import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type SkeletonShape = "none" | "control" | "card" | "pill";

export interface SkeletonProps {
  readonly width?: string;
  readonly height?: string;
  readonly shape?: SkeletonShape;
  readonly className?: string;
}

export function Skeleton({
  width,
  height,
  shape = "control",
  className,
}: Readonly<SkeletonProps>) {
  return (
    <span
      className={cn("bw-skeleton", `bw-skeleton--${shape}`, className)}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
