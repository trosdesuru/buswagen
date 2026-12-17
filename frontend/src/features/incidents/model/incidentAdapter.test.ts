import { describe, expect, it } from "vitest";
import type {
  DailyExpeditionItem,
  RegularLineItem,
} from "@entities/dispatch/model/dispatchTypes";
import type { DriverItem, VehicleItem } from "@entities/fleet/model/fleetTypes";
import type {
  IncidentsOverviewData,
  OperationalIncidentItem,
  ReliefCandidatesData,
} from "@entities/incident/model/incidentTypes";
import {
  canReportIncident,
  canResolveIncident,
  formatMinutesAsHours,
  formatUtcTime,
  mapIncidentsOverviewToViewModel,
  mapReliefCandidatesToViewModel,
} from "./incidentAdapter";

const ORG_ID = "org-demo-1";
const CREATED_AT = "2026-12-14T06:00:00Z";

const SAMPLE_LINE: RegularLineItem = {
  id: "line-l09",
  organization_id: ORG_ID,
  line_code: "L-09",
  name: "Circular Centro – Cocheras Sur",
  origin: "Cocheras Sur",
  destination: "Plaza Cataluña",
  default_depot: "Cocheras Sur",
  estimated_km: 19.2,
  estimated_minutes: 210,
  is_active: true,
  created_at: CREATED_AT,
};

const ORIGINAL_BUS: VehicleItem = {
  id: "bus-104",
  organization_id: ORG_ID,
  fleet_code: "BUS-104",
  plate_number: "6319-LBV",
  model_name: "MAN Lion's Intercity",
  capacity: 57,
  depot_name: "Cochera Zona Franca",
  status: "active",
  created_at: CREATED_AT,
};

const RESERVE_BUS: VehicleItem = {
  id: "bus-103",
  organization_id: ORG_ID,
  fleet_code: "BUS-103",
  plate_number: "2051-MNR",
  model_name: "Scania Touring HD",
  capacity: 55,
  depot_name: "Cocheras Sur",
  status: "reserve",
  created_at: CREATED_AT,
};

const ORIGINAL_DRIVER: DriverItem = {
  id: "drv-4",
  organization_id: ORG_ID,
  employee_code: "COND-004",
  full_name: "Elena Vidal",
  license_number: "D-4829107",
  phone: "+34 610 112 204",
  status: "on_duty",
  created_at: CREATED_AT,
};

const RELIEF_DRIVER: DriverItem = {
  id: "drv-3",
  organization_id: ORG_ID,
  employee_code: "COND-003",
  full_name: "Antonio Morales",
  license_number: "D-4829106",
  phone: "+34 610 112 203",
  status: "available",
  created_at: CREATED_AT,
};

const SAMPLE_EXPEDITION: DailyExpeditionItem = {
  id: "exp-l09-m1",
  organization_id: ORG_ID,
  line_id: SAMPLE_LINE.id,
  template_id: "tpl-l09-m1",
  service_date: "2026-12-14",
  service_code: "L09-M1",
  planned_start: "2026-12-14T07:00:00Z",
  planned_end: "2026-12-14T10:30:00Z",
  duration_minutes: 210,
  vehicle_id: ORIGINAL_BUS.id,
  driver_id: ORIGINAL_DRIVER.id,
  status: "incident",
  notes: null,
  version: 1,
  created_at: CREATED_AT,
  line: SAMPLE_LINE,
  vehicle: ORIGINAL_BUS,
  driver: ORIGINAL_DRIVER,
};

function buildIncident(
  overrides: Partial<OperationalIncidentItem> = {},
): OperationalIncidentItem {
  return {
    id: "inc-1",
    organization_id: ORG_ID,
    expedition_id: SAMPLE_EXPEDITION.id,
    incident_type: "breakdown",
    severity: "high",
    status: "open",
    title: "Fallo neumático en puerta central",
    description: "Pérdida de presión en Plaza Cataluña.",
    reported_by_role: "inspector",
    original_vehicle_id: ORIGINAL_BUS.id,
    original_driver_id: ORIGINAL_DRIVER.id,
    replacement_vehicle_id: null,
    replacement_driver_id: null,
    resolution_notes: null,
    reported_at: "2026-12-14T07:45:00Z",
    resolved_at: null,
    version: 1,
    expedition: SAMPLE_EXPEDITION,
    original_vehicle: ORIGINAL_BUS,
    original_driver: ORIGINAL_DRIVER,
    replacement_vehicle: null,
    replacement_driver: null,
    ...overrides,
  };
}

describe("incidentAdapter RBAC & format helpers", () => {
  it("enforces report and resolve capabilities per operational role", () => {
    expect(canReportIncident("traffic_manager")).toBe(true);
    expect(canReportIncident("sub_inspector")).toBe(true);
    expect(canReportIncident("driver")).toBe(true);
    expect(canReportIncident("hr_finance")).toBe(false);

    expect(canResolveIncident("admin")).toBe(true);
    expect(canResolveIncident("traffic_manager")).toBe(true);
    expect(canResolveIncident("inspector")).toBe(true);
    expect(canResolveIncident("sub_inspector")).toBe(false);
    expect(canResolveIncident("driver")).toBe(false);
    expect(canResolveIncident("hr_finance")).toBe(false);
  });

  it("formats UTC timestamps and monthly minutes safely", () => {
    expect(formatUtcTime("2026-12-14T07:45:00Z")).toBe("07:45");
    expect(formatUtcTime("invalid-date")).toBe("--:--");
    expect(formatMinutesAsHours(0)).toBe("0 h");
    expect(formatMinutesAsHours(45)).toBe("45m");
    expect(formatMinutesAsHours(300)).toBe("5 h");
    expect(formatMinutesAsHours(385)).toBe("6h 25m");
  });
});

describe("mapIncidentsOverviewToViewModel", () => {
  it("prioritizes open critical incidents ahead of in_progress and resolved ones", () => {
    const resolvedIncident = buildIncident({
      id: "inc-resolved",
      status: "resolved",
      severity: "critical",
      title: "Incidencia cerrada con relevo",
      replacement_vehicle_id: RESERVE_BUS.id,
      replacement_vehicle: RESERVE_BUS,
      resolved_at: "2026-12-14T08:15:00Z",
      resolution_notes: "Sustituido en cabecera.",
      version: 2,
    });
    const openMediumIncident = buildIncident({
      id: "inc-open-medium",
      status: "open",
      severity: "medium",
      incident_type: "delay",
      title: "Retraso por obras en acceso",
      original_vehicle_id: null,
      original_vehicle: null,
      original_driver_id: null,
      original_driver: null,
    });
    const openCriticalIncident = buildIncident({
      id: "inc-open-critical",
      status: "open",
      severity: "critical",
      incident_type: "accident",
      title: "Alcance leve en glorieta",
    });

    const overview: IncidentsOverviewData = {
      organization_slug: "autocares-demo",
      organization_name: "Autocares Demo S.L.",
      active_role: "traffic_manager",
      open_count: 2,
      in_progress_count: 0,
      resolved_count: 1,
      incidents: [resolvedIncident, openMediumIncident, openCriticalIncident],
    };

    const viewModel = mapIncidentsOverviewToViewModel(overview);

    expect(viewModel.openBadgeLabel).toBe("2 abiertas");
    expect(viewModel.subtitle).toBe("2 abiertas · 0 en gestión · 1 resuelta");
    expect(viewModel.totalCount).toBe(3);
    expect(viewModel.canReport).toBe(true);
    expect(viewModel.canResolve).toBe(true);
    expect(viewModel.items.map((item) => item.id)).toEqual([
      "inc-open-critical",
      "inc-open-medium",
      "inc-resolved",
    ]);

    const first = viewModel.items[0];
    expect(first?.typeLabel).toBe("Accidente / Siniestro");
    expect(first?.severityLabel).toBe("Crítica");
    expect(first?.severityTone).toBe("danger");
    expect(first?.statusLabel).toBe("Abierta");
    expect(first?.scheduleWindow).toBe("07:00 – 10:30");
    expect(first?.reportedAtLabel).toBe("07:45");
    expect(first?.reportedByRoleLabel).toBe("Inspección");
    expect(first?.originalVehicleLabel).toBe("BUS-104 · 6319-LBV");
    expect(first?.originalDriverLabel).toBe("Elena Vidal (COND-004)");
    expect(first?.canResolve).toBe(true);

    const second = viewModel.items[1];
    expect(second?.originalVehicleLabel).toBe("Sin vehículo asignado");
    expect(second?.originalDriverLabel).toBe("Sin conductor asignado");

    const third = viewModel.items[2];
    expect(third?.isResolved).toBe(true);
    expect(third?.canResolve).toBe(false);
    expect(third?.hasReliefApplied).toBe(true);
    expect(third?.replacementVehicleLabel).toBe("BUS-103 · 2051-MNR");
    expect(third?.resolvedAtLabel).toBe("08:15");
  });

  it("disables resolution actions for read-only / sub_inspector roles", () => {
    const overview: IncidentsOverviewData = {
      organization_slug: "autocares-demo",
      organization_name: "Autocares Demo S.L.",
      active_role: "sub_inspector",
      open_count: 1,
      in_progress_count: 0,
      resolved_count: 0,
      incidents: [buildIncident()],
    };

    const viewModel = mapIncidentsOverviewToViewModel(overview);
    expect(viewModel.canReport).toBe(true);
    expect(viewModel.canResolve).toBe(false);
    expect(viewModel.items[0]?.canResolve).toBe(false);
  });
});

describe("mapReliefCandidatesToViewModel", () => {
  it("marks top vehicle and driver candidates as recommended and formats labels", () => {
    const candidates: ReliefCandidatesData = {
      incident_id: "inc-1",
      expedition_id: SAMPLE_EXPEDITION.id,
      service_code: "L09-M1",
      target_depot: "Cocheras Sur",
      vehicles: [
        {
          vehicle: RESERVE_BUS,
          same_depot: true,
          is_reserve: true,
          priority_score: 140,
          reason: "Unidad de reserva en la misma cochera sin solapes",
        },
        {
          vehicle: ORIGINAL_BUS,
          same_depot: false,
          is_reserve: false,
          priority_score: 60,
          reason: "Vehículo operativo libre en este tramo horario",
        },
      ],
      drivers: [
        {
          driver: RELIEF_DRIVER,
          is_available: true,
          monthly_minutes: 385,
          priority_score: 129,
          reason:
            "Conductor disponible sin solapes (priorizado por menor carga mensual)",
        },
      ],
    };

    const viewModel = mapReliefCandidatesToViewModel(candidates);

    expect(viewModel.serviceCode).toBe("L09-M1");
    expect(viewModel.targetDepot).toBe("Cocheras Sur");
    expect(viewModel.vehicles[0]?.recommended).toBe(true);
    expect(viewModel.vehicles[0]?.capacityLabel).toBe("55 plazas");
    expect(viewModel.vehicles[1]?.recommended).toBe(false);
    expect(viewModel.drivers[0]?.recommended).toBe(true);
    expect(viewModel.drivers[0]?.monthlyHoursLabel).toBe("6h 25m");
  });
});
