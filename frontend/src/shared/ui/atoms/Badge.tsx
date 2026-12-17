import { cn } from "@shared/lib/cn";
import type { SemanticTone } from "@shared/model/session";
import "./atoms.css";

export type BadgeTone = SemanticTone;

export interface BadgeProps {
  readonly tone?: BadgeTone;
  readonly label: string;
  readonly meta?: string;
  readonly className?: string;
}

export function Badge({
  tone = "neutral",
  label,
  meta,
  className,
}: Readonly<BadgeProps>) {
  return (
    <span className={cn("bw-badge", `bw-badge--${tone}`, className)}>
      <span>{label}</span>
      {meta ? <span className="bw-badge__meta">· {meta}</span> : null}
    </span>
  );
}
