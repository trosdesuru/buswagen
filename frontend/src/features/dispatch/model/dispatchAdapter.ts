import {
  EXPEDITION_STATUS_META,
  type DailyExpeditionItem,
  type DispatchBoardData,
  type DispatchDriverBoardItem,
  type ExpeditionStatus,
} from "@entities/dispatch/model/dispatchTypes";
import {
  DRIVER_STATUS_META,
  type DriverStatus,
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
  readonly serviceDate: string;
  readonly subtitle: string;
  readonly driversCount: number;
  readonly unassignedCount: number;
  readonly rows: readonly DispatchDriverRow[];
  readonly detailsByDriverId: Readonly<Record<string, DispatchDriverDetails>>;
}

export interface DispatchExpeditionRow {
  readonly id: string;
  readonly serviceCode: string;
  readonly lineCode: string;
  readonly lineName: string;
  readonly routeSummary: string;
  readonly defaultDepot: string;
  readonly plannedStartIso: string;
  readonly scheduleWindow: string;
  readonly durationLabel: string;
  readonly status: ExpeditionStatus;
  readonly statusLabel: string;
  readonly statusTone: BadgeTone;
  readonly isUnassigned: boolean;
  readonly isIncident: boolean;
  readonly hasVehicle: boolean;
  readonly vehicleLabel: string;
  readonly vehicleMeta?: string;
  readonly hasDriver: boolean;
  readonly driverLabel: string;
  readonly driverMeta?: string;
  readonly notes: string | null;
}

export interface DispatchExpeditionsViewModel {
  readonly organizationName: string;
  readonly serviceDate: string;
  readonly subtitle: string;
  readonly totalExpeditionsCount: number;
  readonly inProgressCount: number;
  readonly scheduledCount: number;
  readonly unassignedCount: number;
  readonly incidentCount: number;
  readonly availableDriversCount: number;
  readonly totalDriversCount: number;
  readonly reserveVehiclesCount: number;
  readonly activeVehiclesCount: number;
  readonly totalVehiclesCount: number;
  readonly expeditions: readonly DispatchExpeditionRow[];
  readonly expeditionsById: Readonly<Record<string, DailyExpeditionItem>>;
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

const UTC_TIME_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatUtcClock(isoDatetime: string): string {
  const parsed = new Date(isoDatetime);
  if (Number.isNaN(parsed.getTime())) {
    return "--:--";
  }
  return UTC_TIME_FORMATTER.format(parsed);
}

function formatDurationMinutes(totalMinutes: number): string {
  const safeMinutes = Math.max(0, totalMinutes);
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${minutes}m`;
}

function formatScheduleSummary(expedition: DailyExpeditionItem): string {
  const startClock = formatUtcClock(expedition.planned_start);
  const endClock = formatUtcClock(expedition.planned_end);
  const duration = formatDurationMinutes(expedition.duration_minutes);
  return `${startClock} – ${endClock} · ${duration}`;
}

function formatMonthlyHoursLabel(
  monthlyMinutes: number,
  targetHours: number,
): string {
  if (monthlyMinutes <= 0) {
    return `0 h / ${targetHours} h`;
  }
  const hours = Math.floor(monthlyMinutes / 60);
  const minutes = monthlyMinutes % 60;
  const formattedTotal = minutes === 0 ? `${hours} h` : `${hours}h ${minutes}m`;
  return `${formattedTotal} / ${targetHours} h`;
}

function formatExpeditionTitle(expedition: DailyExpeditionItem): string {
  return `${expedition.line.line_code} · ${expedition.line.name}`;
}

function mapExpeditionToDrawerItem(
  expedition: DailyExpeditionItem,
  selected: boolean,
): DispatchServiceItem {
  const statusMeta = EXPEDITION_STATUS_META[expedition.status];
  const vehicleLabel = expedition.vehicle
    ? expedition.vehicle.model_name
    : "Sin vehículo asignado";
  const vehicleMeta = expedition.vehicle
    ? `${expedition.vehicle.fleet_code} · ${expedition.vehicle.plate_number}`
    : expedition.service_code;

  return {
    id: expedition.id,
    vehicleLabel,
    vehicleMeta,
    serviceLabel: formatExpeditionTitle(expedition),
    serviceSchedule: formatScheduleSummary(expedition),
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    selected,
  };
}

function resolvePrimaryAndNextExpeditions(item: DispatchDriverBoardItem): {
  readonly primary: DailyExpeditionItem | null;
  readonly next: DailyExpeditionItem | null;
} {
  const firstActive = item.active_expeditions[0] ?? null;
  if (firstActive !== null) {
    const nextExp =
      item.upcoming_expeditions[0] ?? item.active_expeditions[1] ?? null;
    return { primary: firstActive, next: nextExp };
  }

  const firstUpcoming = item.upcoming_expeditions[0] ?? null;
  const secondUpcoming = item.upcoming_expeditions[1] ?? null;
  return { primary: firstUpcoming, next: secondUpcoming };
}

function mapBoardItemToRow(item: DispatchDriverBoardItem): DispatchDriverRow {
  const { driver } = item;
  const statusMeta = DRIVER_STATUS_META[driver.status];
  const { primary, next } = resolvePrimaryAndNextExpeditions(item);
  const hasAnyExpedition = primary !== null;
  const isUnavailable =
    UNAVAILABLE_STATUSES.has(driver.status) && !hasAnyExpedition;

  const assignedService = primary
    ? formatExpeditionTitle(primary)
    : SERVICE_LABEL_BY_STATUS[driver.status];
  const serviceDuration = primary ? formatScheduleSummary(primary) : undefined;

  const vehicleLabel = primary?.vehicle
    ? primary.vehicle.model_name
    : "Sin vehículo asignado";
  const vehicleMeta = primary?.vehicle
    ? `${primary.vehicle.fleet_code} · ${primary.vehicle.plate_number}`
    : undefined;

  const nextService = next ? formatExpeditionTitle(next) : "Sin programar";
  const nextServiceDuration = next ? formatScheduleSummary(next) : undefined;

  return {
    rowKey: driver.id,
    employeeCode: driver.employee_code,
    fullName: driver.full_name,
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    assignedService,
    serviceDuration,
    vehicleLabel,
    vehicleMeta,
    nextService,
    nextServiceDuration,
    monthlyHoursPercent: item.monthly_hours_percent,
    monthlyHoursLabel: formatMonthlyHoursLabel(
      item.monthly_minutes,
      item.monthly_hours_target,
    ),
    assignDisabled: isUnavailable,
  };
}

function mapBoardItemToDetails(
  item: DispatchDriverBoardItem,
): DispatchDriverDetails {
  const { driver } = item;
  const statusMeta = DRIVER_STATUS_META[driver.status];

  return {
    id: driver.id,
    fullName: driver.full_name,
    employeeCode: driver.employee_code,
    licenseNumber: driver.license_number,
    phone: driver.phone,
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    monthlyHoursLabel: formatMonthlyHoursLabel(
      item.monthly_minutes,
      item.monthly_hours_target,
    ),
    createdAt: driver.created_at,
    activeServices: item.active_expeditions.map((exp, index) =>
      mapExpeditionToDrawerItem(exp, index === 0),
    ),
    upcomingServices: item.upcoming_expeditions.map((exp) =>
      mapExpeditionToDrawerItem(exp, false),
    ),
  };
}

export function mapDispatchBoardToViewModel(
  board: DispatchBoardData,
): DispatchViewModel {
  const rows = board.drivers.map(mapBoardItemToRow);
  const detailsByDriverId: Record<string, DispatchDriverDetails> = {};

  for (const item of board.drivers) {
    detailsByDriverId[item.driver.id] = mapBoardItemToDetails(item);
  }

  const unassignedCount = board.unassigned_expeditions.length;
  const unassignedSummary =
    unassignedCount === 1
      ? "1 servicio sin asignar"
      : `${unassignedCount} servicios sin asignar`;

  const subtitle = `${board.drivers_count} conductores (${board.available_drivers_count} disponibles) · ${board.active_vehicles_count}/${board.total_vehicles_count} vehículos operativos · ${unassignedSummary}`;

  return {
    organizationName: board.organization_name,
    serviceDate: board.service_date,
    subtitle,
    driversCount: board.drivers_count,
    unassignedCount,
    rows,
    detailsByDriverId,
  };
}

function mapDailyExpeditionToRow(
  expedition: DailyExpeditionItem,
): DispatchExpeditionRow {
  const statusMeta = EXPEDITION_STATUS_META[expedition.status];
  const startClock = formatUtcClock(expedition.planned_start);
  const endClock = formatUtcClock(expedition.planned_end);

  const hasVehicle = expedition.vehicle !== null;
  const vehicleLabel = expedition.vehicle
    ? `${expedition.vehicle.fleet_code} · ${expedition.vehicle.plate_number}`
    : "Sin vehículo asignado";
  const vehicleMeta = expedition.vehicle
    ? `${expedition.vehicle.model_name} · ${expedition.vehicle.depot_name}`
    : undefined;

  const hasDriver = expedition.driver !== null;
  const driverLabel = expedition.driver
    ? expedition.driver.full_name
    : "Sin conductor asignado";
  const driverMeta = expedition.driver
    ? `${expedition.driver.employee_code} · ${expedition.driver.license_number}`
    : undefined;

  return {
    id: expedition.id,
    serviceCode: expedition.service_code,
    lineCode: expedition.line.line_code,
    lineName: expedition.line.name,
    routeSummary: `${expedition.line.origin} → ${expedition.line.destination}`,
    defaultDepot: expedition.line.default_depot,
    plannedStartIso: expedition.planned_start,
    scheduleWindow: `${startClock} – ${endClock}`,
    durationLabel: formatDurationMinutes(expedition.duration_minutes),
    status: expedition.status,
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    isUnassigned:
      expedition.status === "unassigned" || (!hasVehicle && !hasDriver),
    isIncident: expedition.status === "incident",
    hasVehicle,
    vehicleLabel,
    vehicleMeta,
    hasDriver,
    driverLabel,
    driverMeta,
    notes: expedition.notes,
  };
}

function collectUniqueDayExpeditions(
  board: DispatchBoardData,
): DailyExpeditionItem[] {
  const byId = new Map<string, DailyExpeditionItem>();

  for (const exp of board.unassigned_expeditions) {
    byId.set(exp.id, exp);
  }
  for (const row of board.drivers) {
    for (const exp of row.active_expeditions) {
      byId.set(exp.id, exp);
    }
    for (const exp of row.upcoming_expeditions) {
      byId.set(exp.id, exp);
    }
  }

  return [...byId.values()].sort((a, b) => {
    const timeDiff = a.planned_start.localeCompare(b.planned_start);
    return timeDiff !== 0
      ? timeDiff
      : a.service_code.localeCompare(b.service_code, "es");
  });
}

export function mapDispatchBoardToExpeditionsViewModel(
  board: DispatchBoardData,
): DispatchExpeditionsViewModel {
  const orderedExpeditions = collectUniqueDayExpeditions(board);
  const expeditionsById: Record<string, DailyExpeditionItem> = {};
  for (const exp of orderedExpeditions) {
    expeditionsById[exp.id] = exp;
  }

  const expeditions = orderedExpeditions.map(mapDailyExpeditionToRow);

  const inProgressCount = expeditions.filter(
    (item) => item.status === "in_progress",
  ).length;
  const scheduledCount = expeditions.filter(
    (item) => item.status === "scheduled",
  ).length;
  const unassignedCount = expeditions.filter(
    (item) => item.isUnassigned,
  ).length;
  const incidentCount = expeditions.filter((item) => item.isIncident).length;
  const reserveVehiclesCount = board.vehicles.filter(
    (vehicle) => vehicle.status === "reserve",
  ).length;

  const unassignedSummary =
    unassignedCount === 1 ? "1 sin asignar" : `${unassignedCount} sin asignar`;
  const incidentSummary =
    incidentCount === 1
      ? "1 incidencia activa"
      : `${incidentCount} incidencias activas`;

  const subtitle = `${expeditions.length} expediciones en jornada · ${inProgressCount} en ruta · ${unassignedSummary} · ${incidentSummary}`;

  return {
    organizationName: board.organization_name,
    serviceDate: board.service_date,
    subtitle,
    totalExpeditionsCount: expeditions.length,
    inProgressCount,
    scheduledCount,
    unassignedCount,
    incidentCount,
    availableDriversCount: board.available_drivers_count,
    totalDriversCount: board.drivers_count,
    reserveVehiclesCount,
    activeVehiclesCount: board.active_vehicles_count,
    totalVehiclesCount: board.total_vehicles_count,
    expeditions,
    expeditionsById,
  };
}
