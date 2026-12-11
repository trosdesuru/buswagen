import type { OperationalRole } from "@features/demo-shell/model/roleConfig";
import { apiRequest, type TenantContextHeaders } from "@shared/api/client";
import type {
  DriverCreatePayload,
  DriverItem,
  FleetOverviewData,
  VehicleCreatePayload,
  VehicleItem,
} from "../model/fleetTypes";

export { ApiClientError as FleetApiError } from "@shared/api/client";

export interface TenantRequestHeaders extends TenantContextHeaders {
  readonly orgSlug: string;
  readonly role: OperationalRole;
}

export function fetchFleetOverview(
  tenant: TenantRequestHeaders,
  signal?: AbortSignal,
): Promise<FleetOverviewData> {
  return apiRequest<FleetOverviewData>("/api/v1/fleet/overview", {
    method: "GET",
    tenant,
    signal,
    fallbackErrorMessage: "No se pudo cargar el maestro de flota.",
  });
}

export function createVehicleRequest(
  tenant: TenantRequestHeaders,
  payload: VehicleCreatePayload,
): Promise<VehicleItem> {
  return apiRequest<VehicleItem>("/api/v1/fleet/vehicles", {
    method: "POST",
    tenant,
    body: payload,
    fallbackErrorMessage: "No se pudo registrar el vehículo.",
  });
}

export function createDriverRequest(
  tenant: TenantRequestHeaders,
  payload: DriverCreatePayload,
): Promise<DriverItem> {
  return apiRequest<DriverItem>("/api/v1/fleet/drivers", {
    method: "POST",
    tenant,
    body: payload,
    fallbackErrorMessage: "No se pudo registrar el conductor.",
  });
}
