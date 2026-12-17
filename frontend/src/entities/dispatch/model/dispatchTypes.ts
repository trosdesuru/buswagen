import type {
  DriverItem,
  FleetActorRole,
  FleetTenantContext,
  StatusVisualMeta,
  VehicleItem,
} from "@entities/fleet/model/fleetTypes";

export type DispatchTenantContext = FleetTenantContext;

export type ExpeditionStatus =
  | "unassigned"
  | "scheduled"
  | "in_progress"
  | "completed"
  | "incident"
  | "cancelled";

export interface RegularLineItem {
  readonly id: string;
  readonly organization_id: string;
  readonly line_code: string;
  readonly name: string;
  readonly origin: string;
  readonly destination: string;
  readonly default_depot: string;
  readonly estimated_km: number;
  readonly estimated_minutes: number;
  readonly is_active: boolean;
  readonly created_at: string;
}

export interface RegularLineCreatePayload {
  readonly line_code: string;
  readonly name: string;
  readonly origin: string;
  readonly destination: string;
  readonly default_depot: string;
  readonly estimated_km: number;
  readonly estimated_minutes: number;
  readonly is_active?: boolean;
}

export interface LineScheduleTemplateItem {
  readonly id: string;
  readonly organization_id: string;
  readonly line_id: string;
  readonly service_code: string;
  readonly departure_time: string;
  readonly arrival_time: string;
  readonly weekdays: string;
  readonly is_active: boolean;
  readonly created_at: string;
}

export interface LineScheduleTemplateCreatePayload {
  readonly service_code: string;
  readonly departure_time: string;
  readonly arrival_time: string;
  readonly weekdays: string;
  readonly is_active?: boolean;
}

export interface DailyExpeditionItem {
  readonly id: string;
  readonly organization_id: string;
  readonly line_id: string;
  readonly template_id: string | null;
  readonly service_date: string;
  readonly service_code: string;
  readonly planned_start: string;
  readonly planned_end: string;
  readonly duration_minutes: number;
  readonly vehicle_id: string | null;
  readonly driver_id: string | null;
  readonly status: ExpeditionStatus;
  readonly notes: string | null;
  readonly version: number;
  readonly created_at: string;
  readonly line: RegularLineItem;
  readonly vehicle: VehicleItem | null;
  readonly driver: DriverItem | null;
}

export interface DispatchDriverBoardItem {
  readonly driver: DriverItem;
  readonly monthly_minutes: number;
  readonly monthly_hours_target: number;
  readonly monthly_hours_percent: number;
  readonly active_expeditions: readonly DailyExpeditionItem[];
  readonly upcoming_expeditions: readonly DailyExpeditionItem[];
}

export interface DispatchBoardData {
  readonly organization_slug: string;
  readonly organization_name: string;
  readonly active_role: FleetActorRole;
  readonly service_date: string;
  readonly drivers_count: number;
  readonly available_drivers_count: number;
  readonly active_vehicles_count: number;
  readonly total_vehicles_count: number;
  readonly drivers: readonly DispatchDriverBoardItem[];
  readonly unassigned_expeditions: readonly DailyExpeditionItem[];
  readonly vehicles: readonly VehicleItem[];
}

export interface ExpeditionAssignPayload {
  readonly vehicle_id?: string | null;
  readonly driver_id?: string | null;
  readonly status?: ExpeditionStatus | null;
  readonly notes?: string | null;
  readonly expected_version: number;
}

export interface GenerateExpeditionsResult {
  readonly service_date: string;
  readonly created_count: number;
  readonly skipped_count: number;
  readonly expeditions: readonly DailyExpeditionItem[];
}

export const EXPEDITION_STATUS_META: Record<
  ExpeditionStatus,
  StatusVisualMeta
> = {
  unassigned: { label: "Sin asignar", tone: "warning" },
  scheduled: { label: "Programada", tone: "neutral" },
  in_progress: { label: "En ruta", tone: "info" },
  completed: { label: "Completada", tone: "success" },
  incident: { label: "Incidencia", tone: "danger" },
  cancelled: { label: "Cancelada", tone: "neutral" },
};

const DISPATCH_PLAN_ROLES = new Set<FleetActorRole>([
  "admin",
  "traffic_manager",
]);

export function canPlanDispatch(role: FleetActorRole): boolean {
  return DISPATCH_PLAN_ROLES.has(role);
}
