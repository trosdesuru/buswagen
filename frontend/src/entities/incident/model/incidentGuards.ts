import type {
  IncidentResolutionStatus,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
} from "./incidentTypes";

const INCIDENT_TYPES: ReadonlySet<string> = new Set<IncidentType>([
  "breakdown",
  "delay",
  "driver_absence",
  "accident",
  "route_cut",
]);

const INCIDENT_SEVERITIES: ReadonlySet<string> = new Set<IncidentSeverity>([
  "low",
  "medium",
  "high",
  "critical",
]);

const INCIDENT_STATUSES: ReadonlySet<string> = new Set<IncidentStatus>([
  "open",
  "in_progress",
  "resolved",
]);

const INCIDENT_RESOLUTION_STATUSES: ReadonlySet<string> =
  new Set<IncidentResolutionStatus>(["in_progress", "resolved"]);

export function isIncidentType(value: unknown): value is IncidentType {
  return typeof value === "string" && INCIDENT_TYPES.has(value);
}

export function isIncidentSeverity(value: unknown): value is IncidentSeverity {
  return typeof value === "string" && INCIDENT_SEVERITIES.has(value);
}

export function isIncidentStatus(value: unknown): value is IncidentStatus {
  return typeof value === "string" && INCIDENT_STATUSES.has(value);
}

export function isIncidentResolutionStatus(
  value: unknown,
): value is IncidentResolutionStatus {
  return typeof value === "string" && INCIDENT_RESOLUTION_STATUSES.has(value);
}
