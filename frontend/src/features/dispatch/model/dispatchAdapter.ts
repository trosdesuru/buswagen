import {
  DRIVER_STATUS_META,
  type DriverItem,
  type DriverStatus,
  type FleetOverviewData,
} from "@entities/fleet/model/fleetTypes";
import type { BadgeTone } from "@shared/ui/atoms";

export interface DispatchServiceItem {
  readonly id: string;
  readonly vehicleLabel: string;
  readonly vehicleMeta: string;
  readonly serviceLabel: string;
  readonly serviceSchedule: string;
  readonly statusLabel?: string;
  readonly statusTone?: BadgeTone;
  readonly selected?: boolean;
}

export interface DispatchDriverRow {
  readonly rowKey: string;
  readonly employeeCode: string;
  readonly fullName: string;
  readonly statusLabel: string;
  readonly statusTone: BadgeTone;
  readonly assignedService: string;
  readonly serviceDuration?: string;
  readonly vehicleLabel: string;
  readonly vehicleMeta?: string;
  readonly nextService: string;
  readonly nextServiceDuration?: string;
  readonly monthlyHoursPercent: number;
  readonly monthlyHoursLabel: string;
  readonly assignDisabled: boolean;
}

export interface DispatchDriverDetails {
  readonly id: string;
  readonly fullName: string;
  readonly employeeCode: string;
  readonly licenseNumber: string;
  readonly phone: string | null;
  readonly statusLabel: string;
  readonly statusTone: BadgeTone;
  readonly monthlyHoursLabel: string;
  readonly createdAt: string;
  readonly activeServices: readonly DispatchServiceItem[];
  readonly upcomingServices: readonly DispatchServiceItem[];
}

export interface DispatchViewModel {
  readonly organizationName: string;
  readonly subtitle: string;
  readonly driversCount: number;
  readonly rows: readonly DispatchDriverRow[];
  readonly detailsByDriverId: Readonly<Record<string, DispatchDriverDetails>>;
}

const SERVICE_LABEL_BY_STATUS: Record<DriverStatus, string> = {
  on_duty: "En servicio activo",
  available: "Disponible en cochera",
  rest: "Descanso reglamentario",
  on_leave: "Baja médica / Permiso",
  inactive: "Inactivo",
};

const UNAVAILABLE_STATUSES = new Set<DriverStatus>([
  "rest",
  "on_leave",
  "inactive",
]);

function mapDriverToRow(driver: DriverItem): DispatchDriverRow {
  const statusMeta = DRIVER_STATUS_META[driver.status];
  const isUnavailable = UNAVAILABLE_STATUSES.has(driver.status);

  return {
    rowKey: driver.id,
    employeeCode: driver.employee_code,
    fullName: driver.full_name,
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    assignedService: SERVICE_LABEL_BY_STATUS[driver.status],
    serviceDuration: driver.status === "on_duty" ? "Turno en curso" : undefined,
    vehicleLabel: "Sin vehículo asignado",
    nextService: "Sin programar",
    monthlyHoursPercent: 0,
    monthlyHoursLabel: "0 h / 160 h",
    assignDisabled: isUnavailable,
  };
}

function mapDriverToDetails(driver: DriverItem): DispatchDriverDetails {
  const statusMeta = DRIVER_STATUS_META[driver.status];

  return {
    id: driver.id,
    fullName: driver.full_name,
    employeeCode: driver.employee_code,
    licenseNumber: driver.license_number,
    phone: driver.phone,
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    monthlyHoursLabel: "0 h / 160 h",
    createdAt: driver.created_at,
    activeServices: [],
    upcomingServices: [],
  };
}

export function mapFleetOverviewToDispatch(
  overview: FleetOverviewData,
): DispatchViewModel {
  const rows = overview.drivers.map(mapDriverToRow);
  const detailsByDriverId: Record<string, DispatchDriverDetails> = {};

  for (const driver of overview.drivers) {
    detailsByDriverId[driver.id] = mapDriverToDetails(driver);
  }

  const activeVehicles = overview.vehicles.filter(
    (vehicle) => vehicle.status === "active",
  ).length;
  const availableDrivers = overview.drivers.filter(
    (driver) => driver.status === "available",
  ).length;

  const subtitle = `${overview.drivers.length} conductores (${availableDrivers} disponibles) · ${activeVehicles}/${overview.vehicles.length} vehículos operativos`;

  return {
    organizationName: overview.organization_name,
    subtitle,
    driversCount: overview.drivers.length,
    rows,
    detailsByDriverId,
  };
}
