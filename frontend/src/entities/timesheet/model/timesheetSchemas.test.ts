import { describe, expect, it } from "vitest";
import {
  driverTimesheetEntrySchema,
  timesheetsOverviewSchema,
} from "./timesheetSchemas";
import {
  canValidateTimesheets,
  type TimesheetActorRole,
} from "./timesheetTypes";

const SAMPLE_ENTRY = {
  id: "ts-entry-1",
  organization_id: "org-demo",
  expedition_id: "exp-1",
  driver_id: "drv-1",
  service_date: "2026-12-16",
  service_code: "L04-M1",
  line_code: "L-04",
  line_name: "Zona Franca – Estación Norte",
  driver_code: "COND-001",
  driver_name: "Javier Navarro",
  vehicle_code: "BUS-101",
  planned_start: "2026-12-16T06:30:00Z",
  planned_end: "2026-12-16T09:05:00Z",
  planned_minutes: 155,
  actual_start: "2026-12-16T06:30:00Z",
  actual_end: "2026-12-16T09:35:00Z",
  actual_minutes: 185,
  overtime_minutes: 30,
  night_minutes: 0,
  allowance_count: 1,
  status: "draft",
  notes: "Retraso por retención en acceso portuario.",
  validated_by_role: null,
  validated_at: null,
  version: 1,
  created_at: "2026-12-16T09:40:00Z",
  updated_at: "2026-12-16T09:40:00Z",
};

describe("timesheetSchemas & RBAC guards", () => {
  it("validates a complete timesheets overview payload with Zod", () => {
    const payload = {
      organization_slug: "autocares-demo",
      organization_name: "Autocares Demo S.L.",
      active_role: "sub_inspector",
      service_date: "2026-12-16",
      entries_count: 1,
      validated_count: 0,
      pending_expeditions_count: 1,
      total_overtime_minutes: 30,
      total_night_minutes: 0,
      total_allowances: 1,
      entries: [SAMPLE_ENTRY],
      unrecorded_expeditions: [
        {
          id: "exp-2",
          service_date: "2026-12-16",
          service_code: "L09-M1",
          planned_start: "2026-12-16T07:00:00Z",
          planned_end: "2026-12-16T10:30:00Z",
          duration_minutes: 210,
          status: "in_progress",
          notes: null,
          line: {
            id: "line-9",
            line_code: "L-09",
            name: "Circular Centro – Cocheras Sur",
            origin: "Cocheras Sur",
            destination: "Plaza Cataluña",
            default_depot: "Cocheras Sur",
          },
          vehicle: {
            id: "veh-104",
            fleet_code: "BUS-104",
            plate_number: "6319-LBV",
            model_name: "MAN Lion's Intercity",
          },
          driver: {
            id: "drv-4",
            employee_code: "COND-004",
            full_name: "Elena Vidal",
          },
        },
      ],
    };

    const parsed = timesheetsOverviewSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.entries[0]?.version).toBe(1);
      expect(parsed.data.unrecorded_expeditions[0]?.service_code).toBe(
        "L09-M1",
      );
    }
  });

  it("rejects malformed timesheet entries with negative overtime or invalid version", () => {
    const invalidResult = driverTimesheetEntrySchema.safeParse({
      ...SAMPLE_ENTRY,
      overtime_minutes: -15,
      version: 0,
    });
    expect(invalidResult.success).toBe(false);
  });

  it("enforces RBAC role permissions for timesheet validation", () => {
    const allowedRoles: readonly TimesheetActorRole[] = [
      "admin",
      "sub_inspector",
      "hr_finance",
    ];
    const restrictedRoles: readonly TimesheetActorRole[] = [
      "traffic_manager",
      "inspector",
      "driver",
    ];

    for (const role of allowedRoles) {
      expect(canValidateTimesheets(role)).toBe(true);
    }
    for (const role of restrictedRoles) {
      expect(canValidateTimesheets(role)).toBe(false);
    }
  });
});
