import { z } from "zod";
import type {
  DriverTimesheetEntryItem,
  TimesheetActorRole,
  TimesheetsOverviewData,
  UnrecordedExpeditionItem,
} from "./timesheetTypes";

export const timesheetActorRoleSchema: z.ZodType<TimesheetActorRole> = z.enum([
  "traffic_manager",
  "inspector",
  "sub_inspector",
  "hr_finance",
  "driver",
  "admin",
]);

export const timesheetStatusSchema = z.enum(["draft", "validated"]);

export const driverTimesheetEntrySchema: z.ZodType<DriverTimesheetEntryItem> =
  z.object({
    id: z.string(),
    organization_id: z.string(),
    expedition_id: z.string(),
    driver_id: z.string(),
    service_date: z.string(),
    service_code: z.string(),
    line_code: z.string(),
    line_name: z.string(),
    driver_code: z.string(),
    driver_name: z.string(),
    vehicle_code: z.string().nullable(),
    planned_start: z.string(),
    planned_end: z.string(),
    planned_minutes: z.number().int().nonnegative(),
    actual_start: z.string(),
    actual_end: z.string(),
    actual_minutes: z.number().int().positive(),
    overtime_minutes: z.number().int().nonnegative(),
    night_minutes: z.number().int().nonnegative(),
    allowance_count: z.number().int().nonnegative(),
    status: timesheetStatusSchema,
    notes: z.string().nullable(),
    validated_by_role: z.string().nullable(),
    validated_at: z.string().nullable(),
    version: z.number().int().positive(),
    created_at: z.string(),
    updated_at: z.string(),
  });

export const unrecordedExpeditionSchema: z.ZodType<UnrecordedExpeditionItem> =
  z.object({
    id: z.string(),
    service_date: z.string(),
    service_code: z.string(),
    planned_start: z.string(),
    planned_end: z.string(),
    duration_minutes: z.number().nonnegative(),
    status: z.string(),
    notes: z.string().nullable(),
    line: z.object({
      id: z.string(),
      line_code: z.string(),
      name: z.string(),
      origin: z.string(),
      destination: z.string(),
      default_depot: z.string(),
    }),
    vehicle: z
      .object({
        id: z.string(),
        fleet_code: z.string(),
        plate_number: z.string(),
        model_name: z.string(),
      })
      .nullable(),
    driver: z
      .object({
        id: z.string(),
        employee_code: z.string(),
        full_name: z.string(),
      })
      .nullable(),
  });

export const timesheetsOverviewSchema: z.ZodType<TimesheetsOverviewData> =
  z.object({
    organization_slug: z.string(),
    organization_name: z.string(),
    active_role: timesheetActorRoleSchema,
    service_date: z.string(),
    entries_count: z.number().int().nonnegative(),
    validated_count: z.number().int().nonnegative(),
    pending_expeditions_count: z.number().int().nonnegative(),
    total_overtime_minutes: z.number().int().nonnegative(),
    total_night_minutes: z.number().int().nonnegative(),
    total_allowances: z.number().int().nonnegative(),
    entries: z.array(driverTimesheetEntrySchema),
    unrecorded_expeditions: z.array(unrecordedExpeditionSchema),
  });
