import "./atoms.css";

export type BadgeTone = "success" | "info" | "warning" | "danger" | "neutral";

export interface BadgeProps {
  readonly tone?: BadgeTone;
  readonly label: string;
  readonly meta?: string;
}

export function Badge({ tone = "neutral", label, meta }: BadgeProps) {
  return (
    <output className={`bw-badge bw-badge--${tone}`}>
      <span>{label}</span>
      {meta ? <span className="bw-badge__meta">· {meta}</span> : null}
    </output>
  );
}
