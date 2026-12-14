"use client";

import type { IncidentTone } from "../model/incidentAdapter";

interface IncidentToneBadgeProps {
  label: string;
  tone: IncidentTone;
  withDot?: boolean;
}

const BADGE_TONE_CLASSES: Readonly<Record<IncidentTone, string>> = {
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const DOT_TONE_CLASSES: Readonly<Record<IncidentTone, string>> = {
  neutral: "bg-slate-400",
  info: "bg-sky-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  success: "bg-emerald-500",
};

export function IncidentToneBadge({
  label,
  tone,
  withDot = false,
}: Readonly<IncidentToneBadgeProps>) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE_TONE_CLASSES[tone]}`}
    >
      {withDot ? (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${DOT_TONE_CLASSES[tone]}`}
        />
      ) : null}
      {label}
    </span>
  );
}
