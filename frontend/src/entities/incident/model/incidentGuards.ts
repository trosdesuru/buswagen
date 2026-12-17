import type {
  IncidentResolutionStatus,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
} from "./incidentTypes";

const INCIDENT_TYPES: ReadonlySet<IncidentType> = new Set([
  "breakdown",
  "delay",
  "driver_absence",
  "accident",
  "route_cut",
]);

const INCIDENT_SEVERITIES: ReadonlySet<IncidentSeverity> = new Set([
  "low",
  "medium",
  "high",
  "critical",
]);

const INCIDENT_STATUSES: ReadonlySet<IncidentStatus> = new Set([
  "open",
  "in_progress",
  "resolved",
]);

const INCIDENT_RESOLUTION_STATUSES: ReadonlySet<IncidentResolutionStatus> =
  new Set(["in_progress", "resolved"]);

export function isIncidentType(value: unknown): value is IncidentType {
  return typeof value === "string" && INCIDENT_TYPES.has(value as IncidentType);
}

export function isIncidentSeverity(value: unknown): value is IncidentSeverity {
  return (
    typeof value === "string" &&
    INCIDENT_SEVERITIES.has(value as IncidentSeverity)
  );
}

export function isIncidentStatus(value: unknown): value is IncidentStatus {
  return (
    typeof value === "string" && INCIDENT_STATUSES.has(value as IncidentStatus)
  );
}

export function isIncidentResolutionStatus(
  value: unknown,
): value is IncidentResolutionStatus {
  return (
    typeof value === "string" &&
    INCIDENT_RESOLUTION_STATUSES.has(value as IncidentResolutionStatus)
  );
}
