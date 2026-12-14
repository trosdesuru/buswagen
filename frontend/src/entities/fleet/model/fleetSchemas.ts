import { z } from "zod";
import type {
  DriverItem,
  FleetActorRole,
  FleetOverviewData,
  VehicleItem,
} from "./fleetTypes";

export const fleetActorRoleSchema: z.ZodType<FleetActorRole> = z.enum([
  "traffic_manager",
  "inspector",
  "sub_inspector",
  "hr_finance",
  "driver",
  "admin",
]);

export const vehicleStatusSchema = z.enum([
  "active",
  "maintenance",
  "reserve",
  "inactive",
]);

export const driverStatusSchema = z.enum([
  "available",
  "on_duty",
  "rest",
  "on_leave",
  "inactive",
]);

export const vehicleItemSchema: z.ZodType<VehicleItem> = z.object({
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

export const driverItemSchema: z.ZodType<DriverItem> = z.object({
  id: z.string(),
  organization_id: z.string(),
  employee_code: z.string(),
  full_name: z.string(),
  license_number: z.string(),
  phone: z.string().nullable(),
  status: driverStatusSchema,
  created_at: z.string(),
});

export const fleetOverviewSchema: z.ZodType<FleetOverviewData> = z.object({
  organization_slug: z.string(),
  organization_name: z.string(),
  active_role: fleetActorRoleSchema,
  vehicles: z.array(vehicleItemSchema),
  drivers: z.array(driverItemSchema),
});
