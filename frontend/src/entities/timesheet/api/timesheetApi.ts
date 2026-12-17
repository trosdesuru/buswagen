import {
  ApiClientError,
  REQUEST_TIMEOUT_STATUS,
  TIMEOUT_ERROR_CODE,
  apiRequest,
  extractApiErrorMessage,
  getApiBaseUrl,
} from "@shared/api/client";
import {
  driverTimesheetEntrySchema,
  timesheetsOverviewSchema,
} from "../model/timesheetSchemas";
import type {
  DriverTimesheetEntryItem,
  TimesheetTenantContext,
  TimesheetUpsertPayload,
  TimesheetValidatePayload,
  TimesheetsOverviewData,
} from "../model/timesheetTypes";

export { ApiClientError as TimesheetApiError } from "@shared/api/client";

const CSV_DOWNLOAD_TIMEOUT_MS = 15_000;
const REQUEST_ID_HEADER = "X-Request-ID";

export interface ExportTimesheetsCsvOptions {
  readonly serviceDate?: string;
  readonly validatedOnly?: boolean;
  readonly signal?: AbortSignal;
}

export interface ExportedTimesheetsCsv {
  readonly csvContent: string;
  readonly filename: string;
}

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

export function fetchTimesheetsOverview(
  tenant: TimesheetTenantContext,
  serviceDate?: string,
  signal?: AbortSignal,
): Promise<TimesheetsOverviewData> {
  const query = serviceDate
    ? `?service_date=${encodeURIComponent(serviceDate)}`
    : "";

  return apiRequest<TimesheetsOverviewData>(
    `/api/v1/timesheets/overview${query}`,
    {
      method: "GET",
      tenant,
      signal,
      schema: timesheetsOverviewSchema,
      fallbackErrorMessage:
        "No se pudo cargar el cuadre horario de Sub-inspección y RRHH.",
    },
  );
}

export function upsertTimesheetEntryRequest(
  tenant: TimesheetTenantContext,
  payload: TimesheetUpsertPayload,
): Promise<DriverTimesheetEntryItem> {
  return apiRequest<DriverTimesheetEntryItem>("/api/v1/timesheets/entries", {
    method: "POST",
    tenant,
    body: payload,
    schema: driverTimesheetEntrySchema,
    fallbackErrorMessage: "No se pudo guardar el parte horario del servicio.",
  });
}

export function validateTimesheetEntryRequest(
  tenant: TimesheetTenantContext,
  entryId: string,
  payload: TimesheetValidatePayload,
): Promise<DriverTimesheetEntryItem> {
  return apiRequest<DriverTimesheetEntryItem>(
    `/api/v1/timesheets/entries/${encodeURIComponent(entryId)}/validate`,
    {
      method: "PATCH",
      tenant,
      body: payload,
      schema: driverTimesheetEntrySchema,
      fallbackErrorMessage: "No se pudo validar el parte para nóminas.",
    },
  );
}

function extractCsvFilename(
  contentDisposition: string | null,
  fallbackDate?: string,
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
  const suffix = fallbackDate ?? "jornada";
  return `buswagen-nomina-${suffix}.csv`;
}

export async function downloadTimesheetsCsv(
  tenant: TimesheetTenantContext,
  options: ExportTimesheetsCsvOptions = {},
): Promise<ExportedTimesheetsCsv> {
  const params = new URLSearchParams();
  if (options.serviceDate) {
    params.set("service_date", options.serviceDate);
  }
  if (options.validatedOnly) {
    params.set("validated_only", "true");
  }

  const query = params.toString();
  const url = `${getApiBaseUrl()}/api/v1/timesheets/export.csv${
    query ? `?${query}` : ""
  }`;

  const requestId = crypto.randomUUID();
  const { signal, timeoutSignal } = buildDownloadSignal(
    options.signal,
    CSV_DOWNLOAD_TIMEOUT_MS,
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/csv",
        "X-Org-Slug": tenant.orgSlug,
        "X-User-Role": tenant.role,
        [REQUEST_ID_HEADER]: requestId,
      },
      signal,
    });
  } catch (error: unknown) {
    const isTimeoutError =
      (timeoutSignal.aborted && !options.signal?.aborted) ||
      (typeof DOMException !== "undefined" &&
        error instanceof DOMException &&
        error.name === "TimeoutError");

    if (isTimeoutError) {
      throw new ApiClientError(
        `La exportación CSV de nóminas superó el tiempo límite (${CSV_DOWNLOAD_TIMEOUT_MS} ms).`,
        REQUEST_TIMEOUT_STATUS,
        null,
        {
          requestId,
          code: TIMEOUT_ERROR_CODE,
          details: { timeoutMs: CSV_DOWNLOAD_TIMEOUT_MS },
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
        "No se pudo exportar el fichero CSV de nóminas.",
      ),
      response.status,
      errorPayload,
      { requestId: responseRequestId },
    );
  }

  const csvContent = await response.text();
  const filename = extractCsvFilename(
    response.headers.get("Content-Disposition"),
    options.serviceDate,
  );

  return { csvContent, filename };
}
