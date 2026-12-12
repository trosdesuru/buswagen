import type { TenantContextHeaders } from "@shared/api/client";
import type { BadgeTone, SelectOption } from "@shared/ui/atoms";

export type FleetActorRole =
  | "traffic_manager"
  | "inspector"
  | "sub_inspector"
  | "hr_finance"
  | "driver"
  | "admin";

export interface FleetTenantContext extends TenantContextHeaders {
  readonly orgSlug: string;
  readonly role: FleetActorRole;
}

export type VehicleStatus = "active" | "maintenance" | "reserve" | "inactive";

export type DriverStatus =
  | "available"
  | "on_duty"
  | "rest"
  | "on_leave"
  | "inactive";

export interface VehicleItem {
  readonly id: string;
  readonly organization_id: string;
  readonly fleet_code: string;
  readonly plate_number: string;
  readonly model_name: string;
  readonly capacity: number;
  readonly depot_name: string;
  readonly status: VehicleStatus;
  readonly created_at: string;
}

export interface DriverItem {
  readonly id: string;
  readonly organization_id: string;
  readonly employee_code: string;
  readonly full_name: string;
  readonly license_number: string;
  readonly phone: string | null;
  readonly status: DriverStatus;
  readonly created_at: string;
}

export interface FleetOverviewData {
  readonly organization_slug: string;
  readonly organization_name: string;
  readonly active_role: FleetActorRole;
  readonly vehicles: readonly VehicleItem[];
  readonly drivers: readonly DriverItem[];
}

export interface VehicleCreatePayload {
  readonly fleet_code: string;
  readonly plate_number: string;
  readonly model_name: string;
  readonly capacity: number;
  readonly depot_name: string;
  readonly status: VehicleStatus;
}

export interface DriverCreatePayload {
  readonly employee_code: string;
  readonly full_name: string;
  readonly license_number: string;
  readonly phone: string | null;
  readonly status: DriverStatus;
}

export interface StatusVisualMeta {
  readonly label: string;
  readonly tone: BadgeTone;
}

export const VEHICLE_STATUS_META: Record<VehicleStatus, StatusVisualMeta> = {
  active: { label: "Operativo", tone: "success" },
  reserve: { label: "Reserva", tone: "info" },
  maintenance: { label: "En taller", tone: "danger" },
  inactive: { label: "Baja", tone: "neutral" },
};

export const DRIVER_STATUS_META: Record<DriverStatus, StatusVisualMeta> = {
  available: { label: "Disponible", tone: "info" },
  on_duty: { label: "En servicio", tone: "success" },
  rest: { label: "Descanso legal", tone: "neutral" },
  on_leave: { label: "Baja / Permiso", tone: "warning" },
  inactive: { label: "Inactivo", tone: "neutral" },
};

export const VEHICLE_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: "active", label: "Operativo (en línea)" },
  { value: "reserve", label: "Reserva en cochera" },
  { value: "maintenance", label: "Inmovilizado en taller" },
  { value: "inactive", label: "Baja / Fuera de flota" },
];

export const DRIVER_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: "available", label: "Disponible para turno" },
  { value: "on_duty", label: "En servicio activo" },
  { value: "rest", label: "Descanso reglamentario" },
  { value: "on_leave", label: "Baja médica / Permiso" },
  { value: "inactive", label: "Inactivo" },
];

const FLEET_WRITE_ROLES = new Set<FleetActorRole>(["admin", "traffic_manager"]);

export function canWriteFleet(role: FleetActorRole): boolean {
  return FLEET_WRITE_ROLES.has(role);
}

export function isVehicleStatus(value: string): value is VehicleStatus {
  return (
    value === "active" ||
    value === "maintenance" ||
    value === "reserve" ||
    value === "inactive"
  );
}

export function isDriverStatus(value: string): value is DriverStatus {
  return (
    value === "available" ||
    value === "on_duty" ||
    value === "rest" ||
    value === "on_leave" ||
    value === "inactive"
  );
}
