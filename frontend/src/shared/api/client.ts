import {
  ApiClientError,
  CONTRACT_ERROR_STATUS,
  CONTRACT_INVALID_ERROR_CODE,
  REQUEST_TIMEOUT_STATUS,
  TIMEOUT_ERROR_CODE,
  extractApiErrorMessage,
} from "./errors";

export {
  ApiClientError,
  CONTRACT_ERROR_STATUS,
  CONTRACT_INVALID_ERROR_CODE,
  REQUEST_TIMEOUT_STATUS,
  TIMEOUT_ERROR_CODE,
  extractApiErrorMessage,
  isAbortError,
} from "./errors";
export type { ApiClientErrorOptions } from "./errors";

export interface TenantContextHeaders {
  readonly orgSlug: string;
  readonly role: string;
}

export interface ResponseSchemaIssue {
  readonly path: readonly PropertyKey[];
  readonly message: string;
}

export interface ResponseSchema<TOutput> {
  safeParse(data: unknown):
    | { readonly success: true; readonly data: TOutput }
    | {
        readonly success: false;
        readonly error: {
          readonly issues: readonly ResponseSchemaIssue[];
        };
      };
}

export interface ApiRequestOptions<TResponse> {
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly body?: unknown;
  readonly tenant?: TenantContextHeaders;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly fallbackErrorMessage?: string;
  readonly schema: ResponseSchema<TResponse>;
}

const DEFAULT_API_BASE_URL = "http://localhost:8000";
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const REQUEST_ID_HEADER = "X-Request-ID";
const MAX_REQUEST_ID_LENGTH = 64;
const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]+$/;

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end -= 1;
  }
  return value.slice(0, end);
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_BASE_URL;
  return stripTrailingSlashes(raw);
}

function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

function isValidRequestId(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= MAX_REQUEST_ID_LENGTH &&
    REQUEST_ID_PATTERN.test(value)
  );
}

function applyRequestIdHeader(requestHeaders: Record<string, string>): string {
  for (const [key, value] of Object.entries(requestHeaders)) {
    if (key.toLowerCase() === REQUEST_ID_HEADER.toLowerCase()) {
      const trimmed = value.trim();
      if (isValidRequestId(trimmed)) {
        return trimmed;
      }
      delete requestHeaders[key];
    }
  }

  const generated = crypto.randomUUID();
  requestHeaders[REQUEST_ID_HEADER] = generated;
  return generated;
}

function resolveTimeoutMs(timeoutMs: number | undefined): number {
  if (timeoutMs !== undefined && Number.isFinite(timeoutMs) && timeoutMs > 0) {
    return timeoutMs;
  }
  return DEFAULT_REQUEST_TIMEOUT_MS;
}

function buildRequestSignal(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number,
): { readonly signal: AbortSignal; readonly timeoutSignal: AbortSignal } {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = externalSignal
    ? AbortSignal.any([timeoutSignal, externalSignal])
    : timeoutSignal;
  return { signal, timeoutSignal };
}

function formatSchemaIssue(issue: ResponseSchemaIssue | undefined): string {
  if (!issue) {
    return "estructura inesperada";
  }
  const fieldPath =
    issue.path.length > 0 ? issue.path.map(String).join(".") : "root";
  return `${fieldPath}: ${issue.message}`;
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

export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions<TResponse>,
): Promise<TResponse> {
  const {
    method = "GET",
    body,
    tenant,
    headers,
    signal: externalSignal,
    timeoutMs,
    fallbackErrorMessage,
    schema,
  } = options;

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (tenant) {
    requestHeaders["X-Org-Slug"] = tenant.orgSlug;
    requestHeaders["X-User-Role"] = tenant.role;
  }

  const requestId = applyRequestIdHeader(requestHeaders);
  const resolvedTimeoutMs = resolveTimeoutMs(timeoutMs);
  const { signal, timeoutSignal } = buildRequestSignal(
    externalSignal,
    resolvedTimeoutMs,
  );

  let response: Response;
  let payload: unknown;

  try {
    response = await fetch(buildApiUrl(path), {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });

    payload =
      response.status === 204
        ? undefined
        : await response.json().catch(() => null);
  } catch (error: unknown) {
    const isTimeoutError =
      (timeoutSignal.aborted && !externalSignal?.aborted) ||
      (typeof DOMException !== "undefined" &&
        error instanceof DOMException &&
        error.name === "TimeoutError");

    if (isTimeoutError) {
      throw new ApiClientError(
        `La petición al servidor superó el tiempo límite (${resolvedTimeoutMs} ms).`,
        REQUEST_TIMEOUT_STATUS,
        null,
        {
          requestId,
          code: TIMEOUT_ERROR_CODE,
          details: { timeoutMs: resolvedTimeoutMs },
        },
      );
    }

    throw error;
  }

  const responseRequestId = readResponseRequestId(response, requestId);

  if (!response.ok) {
    const fallback =
      fallbackErrorMessage ??
      `Error en la petición al servidor (HTTP ${response.status}).`;
    throw new ApiClientError(
      extractApiErrorMessage(payload, fallback),
      response.status,
      payload,
      { requestId: responseRequestId },
    );
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    const detail = formatSchemaIssue(parsed.error.issues[0]);
    throw new ApiClientError(
      `Contrato de respuesta inválido desde el servidor (${detail}).`,
      CONTRACT_ERROR_STATUS,
      payload,
      {
        requestId: responseRequestId,
        code: CONTRACT_INVALID_ERROR_CODE,
        details: parsed.error.issues,
      },
    );
  }

  return parsed.data;
}
