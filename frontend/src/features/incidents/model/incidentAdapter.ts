import type { FleetActorRole } from "@entities/fleet/model/fleetTypes";
import type {
  DriverReliefCandidateItem,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
  IncidentsOverviewData,
  OperationalIncidentItem,
  ReliefCandidatesData,
  VehicleReliefCandidateItem,
} from "@entities/incident/model/incidentTypes";
import { t, type MessageKey } from "@shared/i18n";

export type IncidentTone =
  "neutral" | "info" | "warning" | "danger" | "success";

export interface IncidentCardViewModel {
  id: string;
  version: number;
  title: string;
  description: string | null;
  incidentType: IncidentType;
  typeLabel: string;
  severity: IncidentSeverity;
  severityLabel: string;
  severityTone: IncidentTone;
  status: IncidentStatus;
  statusLabel: string;
  statusTone: IncidentTone;
  serviceCode: string;
  lineLabel: string;
  scheduleWindow: string;
  reportedAtLabel: string;
  resolvedAtLabel: string | null;
  reportedByRoleLabel: string;
  originalVehicleLabel: string;
  originalDriverLabel: string;
  replacementVehicleLabel: string | null;
  replacementDriverLabel: string | null;
  hasReliefApplied: boolean;
  resolutionNotes: string | null;
  isResolved: boolean;
  canResolve: boolean;
  raw: OperationalIncidentItem;
}

export interface IncidentsOverviewViewModel {
  organizationName: string;
  activeRole: FleetActorRole;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  totalCount: number;
  openBadgeLabel: string;
  subtitle: string;
  canReport: boolean;
  canResolve: boolean;
  items: IncidentCardViewModel[];
}

export interface VehicleReliefOptionViewModel {
  vehicleId: string;
  fleetCode: string;
  plateNumber: string;
  modelName: string;
  depotName: string;
  capacityLabel: string;
  sameDepot: boolean;
  isReserve: boolean;
  priorityScore: number;
  reason: string;
  recommended: boolean;
}

export interface DriverReliefOptionViewModel {
  driverId: string;
  employeeCode: string;
  fullName: string;
  isAvailable: boolean;
  monthlyHoursLabel: string;
  priorityScore: number;
  reason: string;
  recommended: boolean;
}

export interface ReliefCandidatesViewModel {
  incidentId: string;
  expeditionId: string;
  serviceCode: string;
  targetDepot: string;
  vehicles: VehicleReliefOptionViewModel[];
  drivers: DriverReliefOptionViewModel[];
}

const REPORT_ROLES: ReadonlySet<FleetActorRole> = new Set([
  "admin",
  "traffic_manager",
  "inspector",
  "sub_inspector",
  "driver",
]);

const RESOLVE_ROLES: ReadonlySet<FleetActorRole> = new Set([
  "admin",
  "traffic_manager",
  "inspector",
]);

const TYPE_MESSAGE_KEYS: Readonly<Record<IncidentType, MessageKey>> = {
  breakdown: "incidents.types.breakdown",
  delay: "incidents.types.delay",
  driver_absence: "incidents.types.driver_absence",
  accident: "incidents.types.accident",
  route_cut: "incidents.types.route_cut",
};

const SEVERITY_MESSAGE_KEYS: Readonly<Record<IncidentSeverity, MessageKey>> = {
  low: "incidents.severities.low",
  medium: "incidents.severities.medium",
  high: "incidents.severities.high",
  critical: "incidents.severities.critical",
};

const STATUS_MESSAGE_KEYS: Readonly<Record<IncidentStatus, MessageKey>> = {
  open: "incidents.statuses.open",
  in_progress: "incidents.statuses.in_progress",
  resolved: "incidents.statuses.resolved",
};

const SEVERITY_TONES: Readonly<Record<IncidentSeverity, IncidentTone>> = {
  low: "neutral",
  medium: "info",
  high: "warning",
  critical: "danger",
};

const STATUS_TONES: Readonly<Record<IncidentStatus, IncidentTone>> = {
  open: "danger",
  in_progress: "warning",
  resolved: "success",
};

const STATUS_SORT_RANK: Readonly<Record<IncidentStatus, number>> = {
  open: 0,
  in_progress: 1,
  resolved: 2,
};

const SEVERITY_SORT_RANK: Readonly<Record<IncidentSeverity, number>> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const ROLE_LABELS: Readonly<Record<string, string>> = {
  admin: "Dirección",
  traffic_manager: "Jefatura de Tráfico",
  inspector: "Inspección",
  sub_inspector: "Sub-inspección",
  hr_finance: "RRHH y Finanzas",
  driver: "Conductor",
};

export function canReportIncident(role: FleetActorRole): boolean {
  return REPORT_ROLES.has(role);
}

export function canResolveIncident(role: FleetActorRole): boolean {
  return RESOLVE_ROLES.has(role);
}

export function formatUtcTime(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return "--:--";
  }
  const hours = String(parsed.getUTCHours()).padStart(2, "0");
  const minutes = String(parsed.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function formatMinutesAsHours(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  if (safeMinutes === 0) {
    return "0 h";
  }
  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;
  if (hours === 0) {
    return `${remainingMinutes}m`;
  }
  if (remainingMinutes === 0) {
    return `${hours} h`;
  }
  return `${hours}h ${remainingMinutes}m`;
}

function formatRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

function compareIncidents(
  left: OperationalIncidentItem,
  right: OperationalIncidentItem,
): number {
  const statusDiff =
    STATUS_SORT_RANK[left.status] - STATUS_SORT_RANK[right.status];
  if (statusDiff !== 0) {
    return statusDiff;
  }

  if (left.status !== "resolved") {
    const severityDiff =
      SEVERITY_SORT_RANK[left.severity] - SEVERITY_SORT_RANK[right.severity];
    if (severityDiff !== 0) {
      return severityDiff;
    }
  }

  return right.reported_at.localeCompare(left.reported_at);
}

function mapIncidentToCardViewModel(
  incident: OperationalIncidentItem,
  roleCanResolve: boolean,
): IncidentCardViewModel {
  const isResolved = incident.status === "resolved";
  const originalVehicleLabel = incident.original_vehicle
    ? `${incident.original_vehicle.fleet_code} · ${incident.original_vehicle.plate_number}`
    : "Sin vehículo asignado";
  const originalDriverLabel = incident.original_driver
    ? `${incident.original_driver.full_name} (${incident.original_driver.employee_code})`
    : "Sin conductor asignado";
  const replacementVehicleLabel = incident.replacement_vehicle
    ? `${incident.replacement_vehicle.fleet_code} · ${incident.replacement_vehicle.plate_number}`
    : null;
  const replacementDriverLabel = incident.replacement_driver
    ? `${incident.replacement_driver.full_name} (${incident.replacement_driver.employee_code})`
    : null;

  return {
    id: incident.id,
    version: incident.version,
    title: incident.title,
    description: incident.description,
    incidentType: incident.incident_type,
    typeLabel: t(TYPE_MESSAGE_KEYS[incident.incident_type]),
    severity: incident.severity,
    severityLabel: t(SEVERITY_MESSAGE_KEYS[incident.severity]),
    severityTone: SEVERITY_TONES[incident.severity],
    status: incident.status,
    statusLabel: t(STATUS_MESSAGE_KEYS[incident.status]),
    statusTone: STATUS_TONES[incident.status],
    serviceCode: incident.expedition.service_code,
    lineLabel: `${incident.expedition.line.line_code} · ${incident.expedition.line.name}`,
    scheduleWindow: `${formatUtcTime(incident.expedition.planned_start)} – ${formatUtcTime(incident.expedition.planned_end)}`,
    reportedAtLabel: formatUtcTime(incident.reported_at),
    resolvedAtLabel: incident.resolved_at
      ? formatUtcTime(incident.resolved_at)
      : null,
    reportedByRoleLabel: formatRoleLabel(incident.reported_by_role),
    originalVehicleLabel,
    originalDriverLabel,
    replacementVehicleLabel,
    replacementDriverLabel,
    hasReliefApplied:
      replacementVehicleLabel !== null || replacementDriverLabel !== null,
    resolutionNotes: incident.resolution_notes,
    isResolved,
    canResolve: roleCanResolve && !isResolved,
    raw: incident,
  };
}

export function mapIncidentsOverviewToViewModel(
  data: IncidentsOverviewData,
): IncidentsOverviewViewModel {
  const roleCanReport = canReportIncident(data.active_role);
  const roleCanResolve = canResolveIncident(data.active_role);
  const sortedIncidents = [...data.incidents].sort(compareIncidents);
  const openWord = data.open_count === 1 ? "abierta" : "abiertas";
  const resolvedWord = data.resolved_count === 1 ? "resuelta" : "resueltas";

  return {
    organizationName: data.organization_name,
    activeRole: data.active_role,
    openCount: data.open_count,
    inProgressCount: data.in_progress_count,
    resolvedCount: data.resolved_count,
    totalCount: data.open_count + data.in_progress_count + data.resolved_count,
    openBadgeLabel: t("incidents.openCount", { count: data.open_count }),
    subtitle: `${data.open_count} ${openWord} · ${data.in_progress_count} en gestión · ${data.resolved_count} ${resolvedWord}`,
    canReport: roleCanReport,
    canResolve: roleCanResolve,
    items: sortedIncidents.map((item) =>
      mapIncidentToCardViewModel(item, roleCanResolve),
    ),
  };
}

function mapVehicleCandidate(
  item: VehicleReliefCandidateItem,
  index: number,
): VehicleReliefOptionViewModel {
  return {
    vehicleId: item.vehicle.id,
    fleetCode: item.vehicle.fleet_code,
    plateNumber: item.vehicle.plate_number,
    modelName: item.vehicle.model_name,
    depotName: item.vehicle.depot_name,
    capacityLabel: `${item.vehicle.capacity} plazas`,
    sameDepot: item.same_depot,
    isReserve: item.is_reserve,
    priorityScore: item.priority_score,
    reason: item.reason,
    recommended: index === 0,
  };
}

function mapDriverCandidate(
  item: DriverReliefCandidateItem,
  index: number,
): DriverReliefOptionViewModel {
  return {
    driverId: item.driver.id,
    employeeCode: item.driver.employee_code,
    fullName: item.driver.full_name,
    isAvailable: item.is_available,
    monthlyHoursLabel: formatMinutesAsHours(item.monthly_minutes),
    priorityScore: item.priority_score,
    reason: item.reason,
    recommended: index === 0,
  };
}

export function mapReliefCandidatesToViewModel(
  data: ReliefCandidatesData,
): ReliefCandidatesViewModel {
  return {
    incidentId: data.incident_id,
    expeditionId: data.expedition_id,
    serviceCode: data.service_code,
    targetDepot: data.target_depot,
    vehicles: data.vehicles.map(mapVehicleCandidate),
    drivers: data.drivers.map(mapDriverCandidate),
  };
}
