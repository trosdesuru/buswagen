import type { DailyExpeditionItem } from "@entities/dispatch/model/dispatchTypes";
import type {
  DriverItem,
  FleetActorRole,
  FleetTenantContext,
  VehicleItem,
} from "@entities/fleet/model/fleetTypes";

export type IncidentType =
  "breakdown" | "delay" | "driver_absence" | "accident" | "route_cut";

export type IncidentSeverity = "low" | "medium" | "high" | "critical";

export type IncidentStatus = "open" | "in_progress" | "resolved";

export type IncidentResolutionStatus = Exclude<IncidentStatus, "open">;

export type IncidentTenantContext = FleetTenantContext;

export interface IncidentsOverviewFilters {
  incidentStatus?: IncidentStatus;
  severity?: IncidentSeverity;
  serviceDate?: string;
}

export interface IncidentCreatePayload {
  expedition_id: string;
  incident_type: IncidentType;
  severity?: IncidentSeverity;
  title: string;
  description?: string | null;
  mark_expedition_as_incident?: boolean;
}

export interface IncidentResolvePayload {
  readonly status: IncidentResolutionStatus;
  readonly replacement_vehicle_id?: string | null;
  readonly replacement_driver_id?: string | null;
  readonly mark_original_vehicle_maintenance?: boolean;
  readonly mark_original_driver_on_leave?: boolean;
  readonly restore_expedition_status?: DailyExpeditionItem["status"] | null;
  readonly resolution_notes?: string | null;
  readonly expected_version: number;
}

export interface VehicleReliefCandidateItem {
  vehicle: VehicleItem;
  same_depot: boolean;
  is_reserve: boolean;
  priority_score: number;
  reason: string;
}

export interface DriverReliefCandidateItem {
  driver: DriverItem;
  is_available: boolean;
  monthly_minutes: number;
  priority_score: number;
  reason: string;
}

export interface ReliefCandidatesData {
  incident_id: string;
  expedition_id: string;
  service_code: string;
  target_depot: string;
  vehicles: VehicleReliefCandidateItem[];
  drivers: DriverReliefCandidateItem[];
}

export interface OperationalIncidentItem {
  id: string;
  organization_id: string;
  expedition_id: string;
  incident_type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string;
  description: string | null;
  reported_by_role: string;
  original_vehicle_id: string | null;
  original_driver_id: string | null;
  replacement_vehicle_id: string | null;
  replacement_driver_id: string | null;
  resolution_notes: string | null;
  reported_at: string;
  resolved_at: string | null;
  version: number;
  expedition: DailyExpeditionItem;
  original_vehicle: VehicleItem | null;
  original_driver: DriverItem | null;
  replacement_vehicle: VehicleItem | null;
  replacement_driver: DriverItem | null;
}

export interface IncidentsOverviewData {
  organization_slug: string;
  organization_name: string;
  active_role: FleetActorRole;
  open_count: number;
  in_progress_count: number;
  resolved_count: number;
  incidents: OperationalIncidentItem[];
}
