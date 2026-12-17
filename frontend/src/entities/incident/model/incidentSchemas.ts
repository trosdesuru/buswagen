import { z } from "zod";
import { dailyExpeditionSchema } from "@entities/dispatch/model/dispatchSchemas";
import {
  driverItemSchema,
  fleetActorRoleSchema,
  vehicleItemSchema,
} from "@entities/fleet/model/fleetSchemas";
import type {
  DriverReliefCandidateItem,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
  IncidentsOverviewData,
  OperationalIncidentItem,
  ReliefCandidatesData,
  VehicleReliefCandidateItem,
} from "./incidentTypes";

export const incidentTypeSchema: z.ZodType<IncidentType> = z.enum([
  "breakdown",
  "delay",
  "driver_absence",
  "accident",
  "route_cut",
]);

export const incidentSeveritySchema: z.ZodType<IncidentSeverity> = z.enum([
  "low",
  "medium",
  "high",
  "critical",
]);

export const incidentStatusSchema: z.ZodType<IncidentStatus> = z.enum([
  "open",
  "in_progress",
  "resolved",
]);

export const vehicleReliefCandidateSchema: z.ZodType<VehicleReliefCandidateItem> =
  z.object({
    vehicle: vehicleItemSchema,
    same_depot: z.boolean(),
    is_reserve: z.boolean(),
    priority_score: z.number(),
    reason: z.string(),
  });

export const driverReliefCandidateSchema: z.ZodType<DriverReliefCandidateItem> =
  z.object({
    driver: driverItemSchema,
    is_available: z.boolean(),
    monthly_minutes: z.number(),
    priority_score: z.number(),
    reason: z.string(),
  });

export const reliefCandidatesSchema: z.ZodType<ReliefCandidatesData> = z.object(
  {
    incident_id: z.string(),
    expedition_id: z.string(),
    service_code: z.string(),
    target_depot: z.string(),
    vehicles: z.array(vehicleReliefCandidateSchema),
    drivers: z.array(driverReliefCandidateSchema),
  },
);

export const operationalIncidentSchema: z.ZodType<OperationalIncidentItem> =
  z.object({
    id: z.string(),
    organization_id: z.string(),
    expedition_id: z.string(),
    incident_type: incidentTypeSchema,
    severity: incidentSeveritySchema,
    status: incidentStatusSchema,
    title: z.string(),
    description: z.string().nullable(),
    reported_by_role: z.string(),
    original_vehicle_id: z.string().nullable(),
    original_driver_id: z.string().nullable(),
    replacement_vehicle_id: z.string().nullable(),
    replacement_driver_id: z.string().nullable(),
    resolution_notes: z.string().nullable(),
    reported_at: z.string(),
    resolved_at: z.string().nullable(),
    version: z.number().int().positive(),
    expedition: dailyExpeditionSchema,
    original_vehicle: vehicleItemSchema.nullable(),
    original_driver: driverItemSchema.nullable(),
    replacement_vehicle: vehicleItemSchema.nullable(),
    replacement_driver: driverItemSchema.nullable(),
  });

export const incidentsOverviewSchema: z.ZodType<IncidentsOverviewData> =
  z.object({
    organization_slug: z.string(),
    organization_name: z.string(),
    active_role: fleetActorRoleSchema,
    open_count: z.number().int().nonnegative(),
    in_progress_count: z.number().int().nonnegative(),
    resolved_count: z.number().int().nonnegative(),
    incidents: z.array(operationalIncidentSchema),
  });
