import {
  ApiClientError,
  REQUEST_TIMEOUT_STATUS,
  TIMEOUT_ERROR_CODE,
  apiRequest,
  extractApiErrorMessage,
  getApiBaseUrl,
} from "@shared/api/client";
import {
  dailyExpeditionListSchema,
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

const PDF_DOWNLOAD_TIMEOUT_MS = 15_000;
const REQUEST_ID_HEADER = "X-Request-ID";

function buildDownloadSignal(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number,
): { readonly signal: AbortSignal; readonly timeoutSignal: AbortSignal } {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = externalSignal
    ? AbortSignal.any([timeoutSignal, externalSignal])
    : timeoutSignal;
  return { signal, timeoutSignal };
}

function readResponseRequestId(
  response: Response,
  fallbackRequestId: string,
): string {
  const headerValue = response.headers.get(REQUEST_ID_HEADER)?.trim();
  if (headerValue && headerValue.length > 0) {
    return headerValue;
  }
  return fallbackRequestId;
}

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

export function fetchDailyExpeditions(
  tenant: DispatchTenantContext,
  serviceDate?: string,
  signal?: AbortSignal,
): Promise<DailyExpeditionItem[]> {
  const query = serviceDate
    ? `?service_date=${encodeURIComponent(serviceDate)}`
    : "";

  return apiRequest<DailyExpeditionItem[]>(
    `/api/v1/dispatch/expeditions${query}`,
    {
      method: "GET",
      tenant,
      signal,
      schema: dailyExpeditionListSchema,
      fallbackErrorMessage:
        "No se pudieron cargar las expediciones de la jornada.",
    },
  );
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
  externalSignal?: AbortSignal,
): Promise<DownloadedExpeditionPdf> {
  const endpointSuffix =
    kind === "service-sheet" ? "service-sheet.pdf" : "passenger-manifest.pdf";
  const url = `${getApiBaseUrl()}/api/v1/dispatch/expeditions/${encodeURIComponent(
    expeditionId,
  )}/${endpointSuffix}`;

  const requestId = crypto.randomUUID();
  const { signal, timeoutSignal } = buildDownloadSignal(
    externalSignal,
    PDF_DOWNLOAD_TIMEOUT_MS,
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/pdf",
        "X-Org-Slug": tenant.orgSlug,
        "X-User-Role": tenant.role,
        [REQUEST_ID_HEADER]: requestId,
      },
      signal,
    });
  } catch (error: unknown) {
    const isTimeoutError =
      (timeoutSignal.aborted && !externalSignal?.aborted) ||
      (typeof DOMException !== "undefined" &&
        error instanceof DOMException &&
        error.name === "TimeoutError");

    if (isTimeoutError) {
      throw new ApiClientError(
        `La descarga del documento PDF superó el tiempo límite (${PDF_DOWNLOAD_TIMEOUT_MS} ms).`,
        REQUEST_TIMEOUT_STATUS,
        null,
        {
          requestId,
          code: TIMEOUT_ERROR_CODE,
          details: { timeoutMs: PDF_DOWNLOAD_TIMEOUT_MS },
        },
      );
    }

    throw error;
  }

  const responseRequestId = readResponseRequestId(response, requestId);

  if (!response.ok) {
    const errorPayload: unknown = await response.json().catch(() => null);
    throw new ApiClientError(
      extractApiErrorMessage(
        errorPayload,
        "No se pudo generar el documento PDF operativo.",
      ),
      response.status,
      errorPayload,
      { requestId: responseRequestId },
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
