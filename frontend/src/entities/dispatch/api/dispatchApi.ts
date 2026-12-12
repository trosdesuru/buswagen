import { apiRequest } from "@shared/api/client";
import type {
  DailyExpeditionItem,
  DispatchBoardData,
  DispatchTenantContext,
  ExpeditionAssignPayload,
  GenerateExpeditionsResult,
} from "../model/dispatchTypes";

export { ApiClientError as DispatchApiError } from "@shared/api/client";

export function fetchDispatchBoard(
  tenant: DispatchTenantContext,
  serviceDate?: string,
  signal?: AbortSignal,
): Promise<DispatchBoardData> {
  const query = serviceDate
    ? `?service_date=${encodeURIComponent(serviceDate)}`
    : "";

  return apiRequest<DispatchBoardData>(`/api/v1/dispatch/board${query}`, {
    method: "GET",
    tenant,
    signal,
    fallbackErrorMessage: "No se pudo cargar el tablero de Torre de Control.",
  });
}

export function generateDailyExpeditionsRequest(
  tenant: DispatchTenantContext,
  serviceDate: string,
): Promise<GenerateExpeditionsResult> {
  return apiRequest<GenerateExpeditionsResult>(
    "/api/v1/dispatch/expeditions/generate",
    {
      method: "POST",
      tenant,
      body: { service_date: serviceDate },
      fallbackErrorMessage:
        "No se pudieron generar las expediciones de la jornada.",
    },
  );
}

export function assignExpeditionRequest(
  tenant: DispatchTenantContext,
  expeditionId: string,
  payload: ExpeditionAssignPayload,
): Promise<DailyExpeditionItem> {
  return apiRequest<DailyExpeditionItem>(
    `/api/v1/dispatch/expeditions/${encodeURIComponent(expeditionId)}/assign`,
    {
      method: "PATCH",
      tenant,
      body: payload,
      fallbackErrorMessage: "No se pudo actualizar la asignación del servicio.",
    },
  );
}
