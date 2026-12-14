import { describe, expect, it } from "vitest";
import type {
  DailyExpeditionItem,
  DispatchBoardData,
  RegularLineItem,
} from "@entities/dispatch/model/dispatchTypes";
import type { DriverItem, VehicleItem } from "@entities/fleet/model/fleetTypes";
import { mapDispatchBoardToViewModel } from "./dispatchAdapter";

const ORG_ID = "org-demo-1";
const CREATED_AT = "2026-12-01T08:00:00Z";
const SERVICE_DATE = "2026-12-14";

const SAMPLE_LINE: RegularLineItem = {
  id: "line-l04",
  organization_id: ORG_ID,
  line_code: "L-04",
  name: "Zona Franca – Estación Norte",
  origin: "Cochera Zona Franca",
  destination: "Estación Norte",
  default_depot: "Cochera Zona Franca",
  estimated_km: 24.5,
  estimated_minutes: 155,
  is_active: true,
  created_at: CREATED_AT,
};

const SAMPLE_VEHICLE: VehicleItem = {
  id: "bus-101",
  organization_id: ORG_ID,
  fleet_code: "BUS-101",
  plate_number: "4120-KLM",
  model_name: "Mercedes-Benz Intouro",
  capacity: 55,
  depot_name: "Cochera Zona Franca",
  status: "active",
  created_at: CREATED_AT,
};

function buildDriver(overrides: Partial<DriverItem> = {}): DriverItem {
  return {
    id: "drv-1",
    organization_id: ORG_ID,
    employee_code: "COND-001",
    full_name: "Javier Navarro",
    license_number: "D-4829104",
    phone: "+34 610 112 201",
    status: "on_duty",
    created_at: CREATED_AT,
    ...overrides,
  };
}

function buildExpedition(
  overrides: Partial<DailyExpeditionItem> = {},
): DailyExpeditionItem {
  return {
    id: "exp-1",
    organization_id: ORG_ID,
    line_id: SAMPLE_LINE.id,
    template_id: "tpl-1",
    service_date: SERVICE_DATE,
    service_code: "L04-M1",
    planned_start: "2026-12-14T06:30:00Z",
    planned_end: "2026-12-14T09:05:00Z",
    duration_minutes: 155,
    vehicle_id: SAMPLE_VEHICLE.id,
    driver_id: "drv-1",
    status: "in_progress",
    notes: null,
    created_at: CREATED_AT,
    line: SAMPLE_LINE,
    vehicle: SAMPLE_VEHICLE,
    driver: buildDriver(),
    ...overrides,
  };
}

describe("mapDispatchBoardToViewModel", () => {
  it("maps active and upcoming expeditions, monthly hours and singular unassigned subtitle", () => {
    const driver = buildDriver();
    const activeExp = buildExpedition();
    const upcomingExp = buildExpedition({
      id: "exp-2",
      service_code: "L04-M2",
      planned_start: "2026-12-14T10:15:00Z",
      planned_end: "2026-12-14T14:05:00Z",
      duration_minutes: 230,
      status: "scheduled",
    });
    const unassignedExp = buildExpedition({
      id: "exp-unassigned",
      service_code: "L12-T1",
      vehicle_id: null,
      driver_id: null,
      vehicle: null,
      driver: null,
      status: "unassigned",
    });

    const board: DispatchBoardData = {
      organization_slug: "autocares-demo",
      organization_name: "Autocares Demo S.L.",
      active_role: "traffic_manager",
      service_date: SERVICE_DATE,
      drivers_count: 1,
      available_drivers_count: 0,
      active_vehicles_count: 1,
      total_vehicles_count: 2,
      drivers: [
        {
          driver,
          monthly_minutes: 385,
          monthly_hours_target: 160,
          monthly_hours_percent: 4,
          active_expeditions: [activeExp],
          upcoming_expeditions: [upcomingExp],
        },
      ],
      unassigned_expeditions: [unassignedExp],
      vehicles: [SAMPLE_VEHICLE],
    };

    const viewModel = mapDispatchBoardToViewModel(board);

    expect(viewModel.subtitle).toBe(
      "1 conductores (0 disponibles) · 1/2 vehículos operativos · 1 servicio sin asignar",
    );
    expect(viewModel.unassignedCount).toBe(1);

    const row = viewModel.rows[0];
    expect(row).toBeDefined();
    expect(row?.assignedService).toBe("L-04 · Zona Franca – Estación Norte");
    expect(row?.serviceDuration).toBe("06:30 – 09:05 · 2h 35m");
    expect(row?.vehicleLabel).toBe("Mercedes-Benz Intouro");
    expect(row?.vehicleMeta).toBe("BUS-101 · 4120-KLM");
    expect(row?.nextService).toBe("L-04 · Zona Franca – Estación Norte");
    expect(row?.nextServiceDuration).toBe("10:15 – 14:05 · 3h 50m");
    expect(row?.monthlyHoursLabel).toBe("6h 25m / 160 h");
    expect(row?.assignDisabled).toBe(false);

    const details = viewModel.detailsByDriverId[driver.id];
    expect(details?.activeServices[0]?.selected).toBe(true);
    expect(details?.upcomingServices[0]?.selected).toBe(false);
    expect(details?.monthlyHoursLabel).toBe("6h 25m / 160 h");
  });

  it("promotes upcoming expeditions when no active service exists and disables resting drivers", () => {
    const availableDriver = buildDriver({
      id: "drv-2",
      employee_code: "COND-002",
      full_name: "Marta Soler",
      status: "available",
    });
    const restingDriver = buildDriver({
      id: "drv-5",
      employee_code: "COND-005",
      full_name: "Jordi Puig",
      status: "rest",
    });
    const scheduledWithoutBus = buildExpedition({
      id: "exp-sched",
      service_code: "L04-T1",
      planned_start: "2026-12-14T15:00:00Z",
      planned_end: "2026-12-14T17:00:00Z",
      duration_minutes: 120,
      vehicle_id: null,
      vehicle: null,
      driver_id: availableDriver.id,
      driver: availableDriver,
      status: "scheduled",
    });

    const board: DispatchBoardData = {
      organization_slug: "autocares-demo",
      organization_name: "Autocares Demo S.L.",
      active_role: "inspector",
      service_date: SERVICE_DATE,
      drivers_count: 2,
      available_drivers_count: 1,
      active_vehicles_count: 1,
      total_vehicles_count: 1,
      drivers: [
        {
          driver: availableDriver,
          monthly_minutes: 480,
          monthly_hours_target: 160,
          monthly_hours_percent: 5,
          active_expeditions: [],
          upcoming_expeditions: [scheduledWithoutBus],
        },
        {
          driver: restingDriver,
          monthly_minutes: 0,
          monthly_hours_target: 160,
          monthly_hours_percent: 0,
          active_expeditions: [],
          upcoming_expeditions: [],
        },
      ],
      unassigned_expeditions: [],
      vehicles: [SAMPLE_VEHICLE],
    };

    const viewModel = mapDispatchBoardToViewModel(board);

    expect(viewModel.subtitle).toContain("0 servicios sin asignar");

    const availableRow = viewModel.rows[0];
    expect(availableRow?.assignedService).toBe(
      "L-04 · Zona Franca – Estación Norte",
    );
    expect(availableRow?.serviceDuration).toBe("15:00 – 17:00 · 2h");
    expect(availableRow?.vehicleLabel).toBe("Sin vehículo asignado");
    expect(availableRow?.nextService).toBe("Sin programar");
    expect(availableRow?.monthlyHoursLabel).toBe("8 h / 160 h");
    expect(availableRow?.assignDisabled).toBe(false);

    const restingRow = viewModel.rows[1];
    expect(restingRow?.assignedService).toBe("Descanso reglamentario");
    expect(restingRow?.monthlyHoursLabel).toBe("0 h / 160 h");
    expect(restingRow?.assignDisabled).toBe(true);
  });
});
