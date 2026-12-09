import type { CSSProperties } from "react";

export type OperationalStatus =
  | "assigned"
  | "available"
  | "pending"
  | "conflict"
  | "break";

interface StatusVisualToken {
  readonly defaultLabel: string;
  readonly background: string;
  readonly foreground: string;
  readonly border: string;
  readonly dot: string;
}

const STATUS_TOKEN_MAP: Record<OperationalStatus, StatusVisualToken> = {
  assigned: {
    defaultLabel: "Asignado",
    background: "var(--color-surface-badge-green)",
    foreground: "var(--color-status-success)",
    border: "var(--color-green-300)",
    dot: "var(--color-status-success)",
  },
  available: {
    defaultLabel: "Disponible",
    background: "var(--color-surface-badge-blue)",
    foreground: "var(--color-text-accent-badge)",
    border: "var(--color-border-badge-accent)",
    dot: "var(--color-status-avaliable)",
  },
  pending: {
    defaultLabel: "Pendiente",
    background: "var(--color-surface-badge-orange)",
    foreground: "var(--color-orange-900)",
    border: "var(--color-surface-status-warning)",
    dot: "var(--color-surface-status-warning)",
  },
  conflict: {
    defaultLabel: "Conflicto",
    background: "var(--color-surface-badge-red)",
    foreground: "var(--color-text-desctructive-error)",
    border: "var(--color-surface-status-canceled)",
    dot: "var(--color-surface-status-canceled)",
  },
  break: {
    defaultLabel: "Descanso",
    background: "var(--color-surface-primary)",
    foreground: "var(--color-text-secondary)",
    border: "var(--color-status-break)",
    dot: "var(--color-status-break)",
  },
};

export interface StatusBadgeProps {
  readonly status: OperationalStatus;
  readonly label?: string;
  readonly meta?: string;
}

export function StatusBadge({ status, label, meta }: StatusBadgeProps) {
  const token = STATUS_TOKEN_MAP[status];

  const badgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "var(--spacing-micro-ui-2xs)",
    padding: "var(--spacing-micro-ui-3xs) var(--spacing-micro-ui-xs)",
    borderRadius: "var(--border-border-radius-full)",
    backgroundColor: token.background,
    color: token.foreground,
    border: `var(--border-border-width-3xs) solid ${token.border}`,
    fontFamily: "var(--font-family-font-base)",
    fontSize: "var(--size-xs)",
    lineHeight: "var(--line-height-16)",
    fontWeight: 600,
    whiteSpace: "nowrap",
  };

  const dotStyle: CSSProperties = {
    width: "var(--size-3xs)",
    height: "var(--size-3xs)",
    borderRadius: "var(--border-border-radius-full)",
    backgroundColor: token.dot,
    flexShrink: 0,
  };

  return (
    <output style={badgeStyle}>
      <span style={dotStyle} aria-hidden="true" />
      <span>{label ?? token.defaultLabel}</span>
      {meta ? (
        <span
          className="tabular-nums"
          style={{ opacity: 0.85, fontWeight: 500 }}
        >
          · {meta}
        </span>
      ) : null}
    </output>
  );
}
