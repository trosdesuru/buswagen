import type { OperationalRole } from "@features/demo-shell/model/roleConfig";
import type {
  DriverCreatePayload,
  DriverItem,
  FleetOverviewData,
  VehicleCreatePayload,
  VehicleItem,
} from "../model/fleetTypes";

export class FleetApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "FleetApiError";
    this.status = status;
  }
}

export interface TenantRequestHeaders {
  readonly orgSlug: string;
  readonly role: OperationalRole;
}

function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/";
}

function buildHeaders(tenant: TenantRequestHeaders): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "X-Org-Slug": tenant.orgSlug,
    "X-User-Role": tenant.role,
  };
}

function extractDetail(payload: unknown, fallback: string): string {
  if (typeof payload === "object" && payload !== null && "detail" in payload) {
    const detail = (payload as { readonly detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim().length > 0) {
      return detail;
    }
  }
  return fallback;
}

export async function fetchFleetOverview(
  tenant: TenantRequestHeaders,
  signal?: AbortSignal,
): Promise<FleetOverviewData> {
  const response = await fetch(`${getApiBaseUrl()}/api/v1/fleet/overview`, {
    method: "GET",
    headers: buildHeaders(tenant),
    signal,
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new FleetApiError(
      extractDetail(
        data,
        `No se pudo cargar el maestro de flota (HTTP ${response.status}).`,
      ),
      response.status,
    );
  }

  return data as FleetOverviewData;
}

export async function createVehicleRequest(
  tenant: TenantRequestHeaders,
  payload: VehicleCreatePayload,
): Promise<VehicleItem> {
  const response = await fetch(`${getApiBaseUrl()}/api/v1/fleet/vehicles`, {
    method: "POST",
    headers: buildHeaders(tenant),
    body: JSON.stringify(payload),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new FleetApiError(
      extractDetail(
        data,
        `No se pudo registrar el vehículo (HTTP ${response.status}).`,
      ),
      response.status,
    );
  }

  return data as VehicleItem;
}

export async function createDriverRequest(
  tenant: TenantRequestHeaders,
  payload: DriverCreatePayload,
): Promise<DriverItem> {
  const response = await fetch(`${getApiBaseUrl()}/api/v1/fleet/drivers`, {
    method: "POST",
    headers: buildHeaders(tenant),
    body: JSON.stringify(payload),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new FleetApiError(
      extractDetail(
        data,
        `No se pudo registrar el conductor (HTTP ${response.status}).`,
      ),
      response.status,
    );
  }

  return data as DriverItem;
}
