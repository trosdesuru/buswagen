import { apiRequest } from "@shared/api/client";
import {
  dailyExpeditionSchema,
  dispatchBoardSchema,
  generateExpeditionsResultSchema,
  lineScheduleTemplateListSchema,
  lineScheduleTemplateSchema,
  regularLineListSchema,
  regularLineSchema,
} from "../model/dispatchSchemas";
import type {
  DailyExpeditionItem,
  DispatchBoardData,
  DispatchTenantContext,
  ExpeditionAssignPayload,
  GenerateExpeditionsResult,
  LineScheduleTemplateCreatePayload,
  LineScheduleTemplateItem,
  RegularLineCreatePayload,
  RegularLineItem,
} from "../model/dispatchTypes";

export { ApiClientError as DispatchApiError } from "@shared/api/client";

export function fetchRegularLines(
  tenant: DispatchTenantContext,
  includeInactive = false,
  signal?: AbortSignal,
): Promise<RegularLineItem[]> {
  const query = includeInactive ? "?include_inactive=true" : "";

  return apiRequest<RegularLineItem[]>(`/api/v1/dispatch/lines${query}`, {
    method: "GET",
    tenant,
    signal,
    schema: regularLineListSchema,
    fallbackErrorMessage: "No se pudieron cargar las líneas regulares.",
  });
}

export function createRegularLineRequest(
  tenant: DispatchTenantContext,
  payload: RegularLineCreatePayload,
): Promise<RegularLineItem> {
  return apiRequest<RegularLineItem>("/api/v1/dispatch/lines", {
    method: "POST",
    tenant,
    body: payload,
    schema: regularLineSchema,
    fallbackErrorMessage: "No se pudo registrar la línea regular.",
  });
}

export function fetchLineTemplates(
  tenant: DispatchTenantContext,
  lineId: string,
  includeInactive = false,
  signal?: AbortSignal,
): Promise<LineScheduleTemplateItem[]> {
  const query = includeInactive ? "?include_inactive=true" : "";

  return apiRequest<LineScheduleTemplateItem[]>(
    `/api/v1/dispatch/lines/${encodeURIComponent(lineId)}/templates${query}`,
    {
      method: "GET",
      tenant,
      signal,
      schema: lineScheduleTemplateListSchema,
      fallbackErrorMessage:
        "No se pudieron cargar las plantillas horarias de la línea.",
    },
  );
}

export function createLineTemplateRequest(
  tenant: DispatchTenantContext,
  lineId: string,
  payload: LineScheduleTemplateCreatePayload,
): Promise<LineScheduleTemplateItem> {
  return apiRequest<LineScheduleTemplateItem>(
    `/api/v1/dispatch/lines/${encodeURIComponent(lineId)}/templates`,
    {
      method: "POST",
      tenant,
      body: payload,
      schema: lineScheduleTemplateSchema,
      fallbackErrorMessage: "No se pudo registrar la plantilla horaria.",
    },
  );
}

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
    schema: dispatchBoardSchema,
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
      schema: generateExpeditionsResultSchema,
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
      schema: dailyExpeditionSchema,
      fallbackErrorMessage: "No se pudo actualizar la asignación del servicio.",
    },
  );
}
