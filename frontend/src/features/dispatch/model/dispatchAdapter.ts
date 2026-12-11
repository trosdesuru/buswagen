import {
  DRIVER_STATUS_META,
  type DriverItem,
  type DriverStatus,
  type FleetOverviewData,
} from "@features/fleet/model/fleetTypes";
import type { EmployeeAssignment } from "@shared/ui/molecules/EmployeeAssignmentRow";
import type { EmployeeDetailsSummary } from "@shared/ui/organisms/EmployeeDetailsDrawer";

export interface DispatchViewModel {
  readonly organizationName: string;
  readonly subtitle: string;
  readonly employees: readonly EmployeeAssignment[];
  readonly detailsByDriverId: Readonly<Record<string, EmployeeDetailsSummary>>;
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

function mapDriverToRow(driver: DriverItem): EmployeeAssignment {
  const statusMeta = DRIVER_STATUS_META[driver.status];
  const isUnavailable = UNAVAILABLE_STATUSES.has(driver.status);

  return {
    rowKey: driver.id,
    id: driver.employee_code,
    name: driver.full_name,
    status: statusMeta.label,
    tone: statusMeta.tone,
    assignedService: SERVICE_LABEL_BY_STATUS[driver.status],
    serviceDuration: driver.status === "on_duty" ? "Turno en curso" : undefined,
    vehicle: "Sin vehículo asignado",
    nextService: "Sin programar",
    monthlyHours: 0,
    monthlyHoursLabel: "0 h / 160 h",
    assignDisabled: isUnavailable,
  };
}

function mapDriverToDetails(driver: DriverItem): EmployeeDetailsSummary {
  const statusMeta = DRIVER_STATUS_META[driver.status];
  const subheadingParts = [driver.employee_code, driver.license_number];

  if (driver.phone) {
    subheadingParts.push(driver.phone);
  }

  return {
    fullName: driver.full_name,
    employeeCode: subheadingParts.join(" · "),
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    activeServices: [],
    upcomingServices: [],
  };
}

export function mapFleetOverviewToDispatch(
  overview: FleetOverviewData,
): DispatchViewModel {
  const employees = overview.drivers.map(mapDriverToRow);
  const detailsByDriverId: Record<string, EmployeeDetailsSummary> = {};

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
    employees,
    detailsByDriverId,
  };
}
