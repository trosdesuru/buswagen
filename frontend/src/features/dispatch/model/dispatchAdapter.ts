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
  readonly isIncident?: boolean;
  readonly isReportable?: boolean;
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
  readonly primaryExpeditionId?: string;
  readonly primaryIsIncident?: boolean;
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

const NON_REPORTABLE_EXPEDITION_STATUSES = new Set<ExpeditionStatus>([
  "completed",
  "cancelled",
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
    isIncident: expedition.status === "incident",
    isReportable: !NON_REPORTABLE_EXPEDITION_STATUSES.has(expedition.status),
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
    primaryExpeditionId: primary?.id,
    primaryIsIncident: primary?.status === "incident",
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
