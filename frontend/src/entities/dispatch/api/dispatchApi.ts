import {
  ApiClientError,
  apiRequest,
  extractApiErrorMessage,
  getApiBaseUrl,
} from "@shared/api/client";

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

export type ExpeditionPdfDocumentKind = "service-sheet" | "passenger-manifest";

export interface DownloadedExpeditionPdf {
  readonly blob: Blob;
  readonly filename: string;
}

function extractPdfFilename(
  contentDisposition: string | null,
  kind: ExpeditionPdfDocumentKind,
  serviceCode?: string,
): string {
  if (contentDisposition) {
    const marker = 'filename="';
    const startIndex = contentDisposition.indexOf(marker);
    if (startIndex >= 0) {
      const valueStart = startIndex + marker.length;
      const endIndex = contentDisposition.indexOf('"', valueStart);
      if (endIndex > valueStart) {
        return contentDisposition.slice(valueStart, endIndex);
      }
    }
  }
  const basePrefix =
    kind === "service-sheet"
      ? "buswagen-hoja-servicio"
      : "buswagen-hoja-pasaje";
  const suffix = serviceCode ? `-${serviceCode}` : "";
  return `${basePrefix}${suffix}.pdf`;
}

export async function downloadExpeditionPdfDocument(
  tenant: DispatchTenantContext,
  expeditionId: string,
  kind: ExpeditionPdfDocumentKind,
  serviceCode?: string,
): Promise<DownloadedExpeditionPdf> {
  const endpointSuffix =
    kind === "service-sheet" ? "service-sheet.pdf" : "passenger-manifest.pdf";
  const url = `${getApiBaseUrl()}/api/v1/dispatch/expeditions/${encodeURIComponent(
    expeditionId,
  )}/${endpointSuffix}`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/pdf",
      "X-Org-Slug": tenant.orgSlug,
      "X-User-Role": tenant.role,
    },
  });

  if (!response.ok) {
    const errorPayload: unknown = await response.json().catch(() => null);
    throw new ApiClientError(
      extractApiErrorMessage(
        errorPayload,
        "No se pudo generar el documento PDF operativo.",
      ),
      response.status,
      errorPayload,
    );
  }

  const blob = await response.blob();
  const filename = extractPdfFilename(
    response.headers.get("Content-Disposition"),
    kind,
    serviceCode,
  );

  return { blob, filename };
}

export function triggerBrowserPdfDownload(blob: Blob, filename: string): void {
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}
