import { apiRequest } from "@shared/api/client";
import {
  driverItemSchema,
  fleetOverviewSchema,
  vehicleItemSchema,
} from "../model/fleetSchemas";
import type {
  DriverCreatePayload,
  DriverItem,
  FleetOverviewData,
  FleetTenantContext,
  VehicleCreatePayload,
  VehicleItem,
} from "../model/fleetTypes";

export { ApiClientError as FleetApiError } from "@shared/api/client";

export function fetchFleetOverview(
  tenant: FleetTenantContext,
  signal?: AbortSignal,
): Promise<FleetOverviewData> {
  return apiRequest<FleetOverviewData>("/api/v1/fleet/overview", {
    method: "GET",
    tenant,
    signal,
    schema: fleetOverviewSchema,
    fallbackErrorMessage: "No se pudo cargar el maestro de flota.",
  });
}

export function createVehicleRequest(
  tenant: FleetTenantContext,
  payload: VehicleCreatePayload,
): Promise<VehicleItem> {
  return apiRequest<VehicleItem>("/api/v1/fleet/vehicles", {
    method: "POST",
    tenant,
    body: payload,
    schema: vehicleItemSchema,
    fallbackErrorMessage: "No se pudo registrar el vehículo.",
  });
}

export function createDriverRequest(
  tenant: FleetTenantContext,
  payload: DriverCreatePayload,
): Promise<DriverItem> {
  return apiRequest<DriverItem>("/api/v1/fleet/drivers", {
    method: "POST",
    tenant,
    body: payload,
    schema: driverItemSchema,
    fallbackErrorMessage: "No se pudo registrar el conductor.",
  });
}
