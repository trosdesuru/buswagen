import { z } from "zod";
import type {
  DailyExpeditionItem,
  DispatchBoardData,
  DispatchDriverBoardItem,
  GenerateExpeditionsResult,
  LineScheduleTemplateItem,
  RegularLineItem,
} from "./dispatchTypes";

const fleetActorRoleSchema = z.enum([
  "traffic_manager",
  "inspector",
  "sub_inspector",
  "hr_finance",
  "driver",
  "admin",
]);

const vehicleStatusSchema = z.enum([
  "active",
  "maintenance",
  "reserve",
  "inactive",
]);

const driverStatusSchema = z.enum([
  "available",
  "on_duty",
  "rest",
  "on_leave",
  "inactive",
]);

const expeditionStatusSchema = z.enum([
  "unassigned",
  "scheduled",
  "in_progress",
  "completed",
  "incident",
  "cancelled",
]);

const vehicleItemSchema = z.object({
  id: z.string(),
  organization_id: z.string(),
  fleet_code: z.string(),
  plate_number: z.string(),
  model_name: z.string(),
  capacity: z.number(),
  depot_name: z.string(),
  status: vehicleStatusSchema,
  created_at: z.string(),
});

const driverItemSchema = z.object({
  id: z.string(),
  organization_id: z.string(),
  employee_code: z.string(),
  full_name: z.string(),
  license_number: z.string(),
  phone: z.string().nullable(),
  status: driverStatusSchema,
  created_at: z.string(),
});

export const regularLineSchema: z.ZodType<RegularLineItem> = z.object({
  id: z.string(),
  organization_id: z.string(),
  line_code: z.string(),
  name: z.string(),
  origin: z.string(),
  destination: z.string(),
  default_depot: z.string(),
  estimated_km: z.number(),
  estimated_minutes: z.number(),
  is_active: z.boolean(),
  created_at: z.string(),
});

export const regularLineListSchema: z.ZodType<RegularLineItem[]> =
  z.array(regularLineSchema);

export const lineScheduleTemplateSchema: z.ZodType<LineScheduleTemplateItem> =
  z.object({
    id: z.string(),
    organization_id: z.string(),
    line_id: z.string(),
    service_code: z.string(),
    departure_time: z.string(),
    arrival_time: z.string(),
    weekdays: z.string(),
    is_active: z.boolean(),
    created_at: z.string(),
  });

export const lineScheduleTemplateListSchema: z.ZodType<
  LineScheduleTemplateItem[]
> = z.array(lineScheduleTemplateSchema);

export const dailyExpeditionSchema: z.ZodType<DailyExpeditionItem> = z.object({
  id: z.string(),
  organization_id: z.string(),
  line_id: z.string(),
  template_id: z.string().nullable(),
  service_date: z.string(),
  service_code: z.string(),
  planned_start: z.string(),
  planned_end: z.string(),
  duration_minutes: z.number(),
  vehicle_id: z.string().nullable(),
  driver_id: z.string().nullable(),
  status: expeditionStatusSchema,
  notes: z.string().nullable(),
  created_at: z.string(),
  line: regularLineSchema,
  vehicle: vehicleItemSchema.nullable(),
  driver: driverItemSchema.nullable(),
});

const dispatchDriverBoardItemSchema: z.ZodType<DispatchDriverBoardItem> =
  z.object({
    driver: driverItemSchema,
    monthly_minutes: z.number(),
    monthly_hours_target: z.number(),
    monthly_hours_percent: z.number(),
    active_expeditions: z.array(dailyExpeditionSchema),
    upcoming_expeditions: z.array(dailyExpeditionSchema),
  });

export const dispatchBoardSchema: z.ZodType<DispatchBoardData> = z.object({
  organization_slug: z.string(),
  organization_name: z.string(),
  active_role: fleetActorRoleSchema,
  service_date: z.string(),
  drivers_count: z.number(),
  available_drivers_count: z.number(),
  active_vehicles_count: z.number(),
  total_vehicles_count: z.number(),
  drivers: z.array(dispatchDriverBoardItemSchema),
  unassigned_expeditions: z.array(dailyExpeditionSchema),
  vehicles: z.array(vehicleItemSchema),
});

export const generateExpeditionsResultSchema: z.ZodType<GenerateExpeditionsResult> =
  z.object({
    service_date: z.string(),
    created_count: z.number(),
    skipped_count: z.number(),
    expeditions: z.array(dailyExpeditionSchema),
  });
