import { describe, expect, it } from "vitest";
import type {
  DailyExpeditionItem,
  DispatchBoardData,
  RegularLineItem,
} from "@entities/dispatch/model/dispatchTypes";
import type { DriverItem, VehicleItem } from "@entities/fleet/model/fleetTypes";
import { mapDispatchBoardToExpeditionsViewModel } from "./dispatchAdapter";

const SAMPLE_LINE: RegularLineItem = {
  id: "line-09",
  organization_id: "org-1",
  line_code: "L-09",
  name: "Circular Centro – Cocheras Sur",
  origin: "Cocheras Sur",
  destination: "Plaza Cataluña",
  default_depot: "Cocheras Sur",
  estimated_km: 19.2,
  estimated_minutes: 210,
  is_active: true,
  created_at: "2026-12-01T08:00:00Z",
};

const SAMPLE_VEHICLE_ACTIVE: VehicleItem = {
  id: "veh-104",
  organization_id: "org-1",
  fleet_code: "BUS-104",
  plate_number: "6319-LBV",
  model_name: "MAN Lion's Intercity",
  capacity: 57,
  depot_name: "Cocheras Sur",
  status: "active",
  created_at: "2026-12-01T08:00:00Z",
};

const SAMPLE_VEHICLE_RESERVE: VehicleItem = {
  id: "veh-103",
  organization_id: "org-1",
  fleet_code: "BUS-103",
  plate_number: "2051-MNR",
  model_name: "Scania Touring HD",
  capacity: 55,
  depot_name: "Cocheras Sur",
  status: "reserve",
  created_at: "2026-12-01T08:00:00Z",
};

const SAMPLE_DRIVER: DriverItem = {
  id: "drv-004",
  organization_id: "org-1",
  employee_code: "COND-004",
  full_name: "Elena Vidal",
  license_number: "D-4829107",
  phone: "+34 610 112 204",
  status: "on_duty",
  created_at: "2026-12-01T08:00:00Z",
};

function createExpedition(
  overrides: Partial<DailyExpeditionItem>,
): DailyExpeditionItem {
  return {
    id: "exp-default",
    organization_id: "org-1",
    line_id: SAMPLE_LINE.id,
    template_id: "tpl-1",
    service_date: "2026-12-15",
    service_code: "L09-M1",
    planned_start: "2026-12-15T07:00:00Z",
    planned_end: "2026-12-15T10:30:00Z",
    duration_minutes: 210,
    vehicle_id: SAMPLE_VEHICLE_ACTIVE.id,
    driver_id: SAMPLE_DRIVER.id,
    status: "in_progress",
    notes: null,
    version: 1,
    created_at: "2026-12-15T05:00:00Z",
    line: SAMPLE_LINE,
    vehicle: SAMPLE_VEHICLE_ACTIVE,
    driver: SAMPLE_DRIVER,
    ...overrides,
  };
}

describe("mapDispatchBoardToExpeditionsViewModel", () => {
  it("consolidates expeditions sorted chronologically and computes shift KPIs", () => {
    const incidentExp = createExpedition({
      id: "exp-incident",
      service_code: "L09-M1",
      planned_start: "2026-12-15T07:00:00Z",
      planned_end: "2026-12-15T10:30:00Z",
      status: "incident",
    });

    const scheduledExp = createExpedition({
      id: "exp-scheduled",
      service_code: "L09-T1",
      planned_start: "2026-12-15T15:00:00Z",
      planned_end: "2026-12-15T18:30:00Z",
      status: "scheduled",
    });

    const unassignedExp = createExpedition({
      id: "exp-unassigned",
      service_code: "L12-T1",
      planned_start: "2026-12-15T16:00:00Z",
      planned_end: "2026-12-15T19:30:00Z",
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
      service_date: "2026-12-15",
      drivers_count: 6,
      available_drivers_count: 3,
      active_vehicles_count: 3,
      total_vehicles_count: 6,
      drivers: [
        {
          driver: SAMPLE_DRIVER,
          monthly_minutes: 420,
          monthly_hours_target: 160,
          monthly_hours_percent: 4,
          active_expeditions: [incidentExp],
          upcoming_expeditions: [scheduledExp],
        },
      ],
      unassigned_expeditions: [unassignedExp],
      vehicles: [SAMPLE_VEHICLE_ACTIVE, SAMPLE_VEHICLE_RESERVE],
    };

    const vm = mapDispatchBoardToExpeditionsViewModel(board);

    expect(vm.totalExpeditionsCount).toBe(3);
    expect(vm.inProgressCount).toBe(0);
    expect(vm.scheduledCount).toBe(1);
    expect(vm.unassignedCount).toBe(1);
    expect(vm.incidentCount).toBe(1);
    expect(vm.reserveVehiclesCount).toBe(1);
    expect(vm.availableDriversCount).toBe(3);
    expect(vm.expeditions.map((row) => row.serviceCode)).toEqual([
      "L09-M1",
      "L09-T1",
      "L12-T1",
    ]);

    const firstRow = vm.expeditions[0];
    expect(firstRow?.isIncident).toBe(true);
    expect(firstRow?.scheduleWindow).toBe("07:00 – 10:30");
    expect(firstRow?.durationLabel).toBe("3h 30m");
    expect(firstRow?.vehicleLabel).toBe("BUS-104 · 6319-LBV");
    expect(firstRow?.driverLabel).toBe("Elena Vidal");

    const thirdRow = vm.expeditions[2];
    expect(thirdRow?.isUnassigned).toBe(true);
    expect(thirdRow?.hasVehicle).toBe(false);
    expect(thirdRow?.hasDriver).toBe(false);
    expect(thirdRow?.vehicleLabel).toBe("Sin vehículo asignado");
    expect(thirdRow?.driverLabel).toBe("Sin conductor asignado");
  });
});
