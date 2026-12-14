"use client";

import { Badge } from "@shared/ui/atoms/Badge";
import type { IncidentTone } from "../model/incidentAdapter";

interface IncidentToneBadgeProps {
  label: string;
  tone: IncidentTone;
  meta?: string;
}

export function IncidentToneBadge({
  label,
  tone,
  meta,
}: Readonly<IncidentToneBadgeProps>) {
  return <Badge tone={tone} label={label} meta={meta} />;
}
