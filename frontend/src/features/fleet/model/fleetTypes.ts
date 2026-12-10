import type { OperationalRole } from "@features/demo-shell/model/roleConfig";
import type { BadgeTone, SelectOption } from "@shared/ui/atoms";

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
  readonly active_role: OperationalRole;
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

const FLEET_WRITE_ROLES = new Set<OperationalRole>([
  "admin",
  "traffic_manager",
]);

export function canWriteFleet(role: OperationalRole): boolean {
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

export interface VehicleFormValues {
  readonly fleetCode: string;
  readonly plateNumber: string;
  readonly modelName: string;
  readonly capacity: string;
  readonly depotName: string;
  readonly status: VehicleStatus;
}

export type VehicleFormErrors = Partial<
  Record<keyof VehicleFormValues, string>
>;

export const INITIAL_VEHICLE_FORM: VehicleFormValues = {
  fleetCode: "",
  plateNumber: "",
  modelName: "",
  capacity: "55",
  depotName: "Cochera Zona Franca",
  status: "active",
};

export function validateVehicleForm(
  values: VehicleFormValues,
): VehicleFormErrors {
  const errors: VehicleFormErrors = {};

  if (values.fleetCode.trim().length < 2) {
    errors.fleetCode = "Código interno obligatorio (ej. BUS-107).";
  }

  if (values.plateNumber.trim().length < 4) {
    errors.plateNumber = "Introduce una matrícula válida (ej. 5540-MNP).";
  }

  if (values.modelName.trim().length < 2) {
    errors.modelName = "Indica marca y modelo del autocar.";
  }

  const parsedCapacity = Number.parseInt(values.capacity, 10);
  if (
    Number.isNaN(parsedCapacity) ||
    parsedCapacity < 8 ||
    parsedCapacity > 120
  ) {
    errors.capacity = "Capacidad válida entre 8 y 120 plazas.";
  }

  if (values.depotName.trim().length < 2) {
    errors.depotName = "Indica la cochera base asignada.";
  }

  return errors;
}

export interface DriverFormValues {
  readonly employeeCode: string;
  readonly fullName: string;
  readonly licenseNumber: string;
  readonly phone: string;
  readonly status: DriverStatus;
}

export type DriverFormErrors = Partial<Record<keyof DriverFormValues, string>>;

export const INITIAL_DRIVER_FORM: DriverFormValues = {
  employeeCode: "",
  fullName: "",
  licenseNumber: "",
  phone: "",
  status: "available",
};

export function validateDriverForm(values: DriverFormValues): DriverFormErrors {
  const errors: DriverFormErrors = {};

  if (values.employeeCode.trim().length < 2) {
    errors.employeeCode = "Código de empleado obligatorio (ej. COND-007).";
  }

  if (values.fullName.trim().length < 2) {
    errors.fullName = "Introduce nombre y apellidos del conductor.";
  }

  if (values.licenseNumber.trim().length < 4) {
    errors.licenseNumber = "Indica permiso D / CAP válido.";
  }

  return errors;
}
