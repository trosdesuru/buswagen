import { describe, expect, it } from "vitest";
import {
  incidentsOverviewSchema,
  operationalIncidentSchema,
  reliefCandidatesSchema,
} from "./incidentSchemas";

const CREATED_AT = "2026-12-14T06:00:00Z";

const SAMPLE_LINE = {
  id: "line-l09",
  organization_id: "org-demo-1",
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

const SAMPLE_VEHICLE = {
  id: "bus-104",
  organization_id: "org-demo-1",
  fleet_code: "BUS-104",
  plate_number: "6319-LBV",
  model_name: "MAN Lion's Intercity",
  capacity: 57,
  depot_name: "Cocheras Sur",
  status: "active",
  created_at: CREATED_AT,
};

const SAMPLE_DRIVER = {
  id: "drv-4",
  organization_id: "org-demo-1",
  employee_code: "COND-004",
  full_name: "Elena Vidal",
  license_number: "D-4829107",
  phone: "+34 610 112 204",
  status: "on_duty",
  created_at: CREATED_AT,
};

const SAMPLE_EXPEDITION = {
  id: "exp-l09-m1",
  organization_id: "org-demo-1",
  line_id: SAMPLE_LINE.id,
  template_id: "tpl-l09-m1",
  service_date: "2026-12-14",
  service_code: "L09-M1",
  planned_start: "2026-12-14T07:00:00Z",
  planned_end: "2026-12-14T10:30:00Z",
  duration_minutes: 210,
  vehicle_id: SAMPLE_VEHICLE.id,
  driver_id: SAMPLE_DRIVER.id,
  status: "incident",
  notes: null,
  version: 1,
  created_at: CREATED_AT,
  line: SAMPLE_LINE,
  vehicle: SAMPLE_VEHICLE,
  driver: SAMPLE_DRIVER,
};

const SAMPLE_INCIDENT = {
  id: "inc-1",
  organization_id: "org-demo-1",
  expedition_id: SAMPLE_EXPEDITION.id,
  incident_type: "breakdown",
  severity: "high",
  status: "open",
  title: "Fallo neumático en puerta central",
  description: "Pérdida de presión en Plaza Cataluña.",
  reported_by_role: "inspector",
  original_vehicle_id: SAMPLE_VEHICLE.id,
  original_driver_id: SAMPLE_DRIVER.id,
  replacement_vehicle_id: null,
  replacement_driver_id: null,
  resolution_notes: null,
  reported_at: "2026-12-14T07:45:00Z",
  resolved_at: null,
  version: 1,
  expedition: SAMPLE_EXPEDITION,
  original_vehicle: SAMPLE_VEHICLE,
  original_driver: SAMPLE_DRIVER,
  replacement_vehicle: null,
  replacement_driver: null,
};

describe("incidentSchemas (concurrencia y contrato Zod)", () => {
  it("valida un payload completo de incidentsOverviewSchema con versión positiva", () => {
    const parsed = incidentsOverviewSchema.safeParse({
      organization_slug: "autocares-demo",
      organization_name: "Autocares Demo S.L.",
      active_role: "inspector",
      open_count: 1,
      in_progress_count: 0,
      resolved_count: 0,
      incidents: [SAMPLE_INCIDENT],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.incidents[0]?.version).toBe(1);
    }
  });

  it("rechaza incidencias con version 0, negativa, decimal o ausente", () => {
    expect(
      operationalIncidentSchema.safeParse({ ...SAMPLE_INCIDENT, version: 0 })
        .success,
    ).toBe(false);
    expect(
      operationalIncidentSchema.safeParse({ ...SAMPLE_INCIDENT, version: -2 })
        .success,
    ).toBe(false);
    expect(
      operationalIncidentSchema.safeParse({ ...SAMPLE_INCIDENT, version: 1.5 })
        .success,
    ).toBe(false);

    const { version: _omitted, ...withoutVersion } = SAMPLE_INCIDENT;
    expect(operationalIncidentSchema.safeParse(withoutVersion).success).toBe(
      false,
    );
  });

  it("rechaza enums inválidos y contadores negativos en incidentsOverviewSchema", () => {
    expect(
      operationalIncidentSchema.safeParse({
        ...SAMPLE_INCIDENT,
        incident_type: "unknown_type",
      }).success,
    ).toBe(false);

    expect(
      operationalIncidentSchema.safeParse({
        ...SAMPLE_INCIDENT,
        severity: "urgent",
      }).success,
    ).toBe(false);

    expect(
      incidentsOverviewSchema.safeParse({
        organization_slug: "autocares-demo",
        organization_name: "Autocares Demo S.L.",
        active_role: "inspector",
        open_count: -1,
        in_progress_count: 0,
        resolved_count: 0,
        incidents: [],
      }).success,
    ).toBe(false);
  });

  it("valida candidatos de relevo en reliefCandidatesSchema", () => {
    const parsed = reliefCandidatesSchema.safeParse({
      incident_id: "inc-1",
      expedition_id: SAMPLE_EXPEDITION.id,
      service_code: "L09-M1",
      target_depot: "Cocheras Sur",
      vehicles: [
        {
          vehicle: SAMPLE_VEHICLE,
          same_depot: true,
          is_reserve: false,
          priority_score: 100,
          reason: "Unidad libre en misma cochera",
        },
      ],
      drivers: [
        {
          driver: SAMPLE_DRIVER,
          is_available: true,
          monthly_minutes: 360,
          priority_score: 120,
          reason: "Conductor disponible sin solapes",
        },
      ],
    });

    expect(parsed.success).toBe(true);
  });
});
