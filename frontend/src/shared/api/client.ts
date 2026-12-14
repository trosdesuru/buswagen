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

export class ApiClientError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload: unknown = null) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.payload = payload;
  }
}

export interface ApiRequestOptions<TResponse = unknown> {
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly body?: unknown;
  readonly tenant?: TenantContextHeaders;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly fallbackErrorMessage?: string;
  readonly schema?: ResponseSchema<TResponse>;
}

const DEFAULT_API_BASE_URL = "http://localhost:8000";
const CONTRACT_ERROR_STATUS = 502;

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractFirstValidationMessage(
  detail: readonly unknown[],
): string | null {
  const firstItem = detail[0];
  if (!isRecord(firstItem)) {
    return null;
  }
  return getNonEmptyString(firstItem.msg);
}

export function extractApiErrorMessage(
  payload: unknown,
  fallback: string,
): string {
  if (!isRecord(payload)) {
    return fallback;
  }

  const { detail } = payload;
  const directMessage = getNonEmptyString(detail);
  if (directMessage) {
    return directMessage;
  }

  if (Array.isArray(detail)) {
    return extractFirstValidationMessage(detail) ?? fallback;
  }

  return fallback;
}

function formatSchemaIssue(issue: ResponseSchemaIssue | undefined): string {
  if (!issue) {
    return "estructura inesperada";
  }
  const fieldPath =
    issue.path.length > 0 ? issue.path.map(String).join(".") : "root";
  return `${fieldPath}: ${issue.message}`;
}

export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions<TResponse> = {},
): Promise<TResponse> {
  const {
    method = "GET",
    body,
    tenant,
    headers,
    signal,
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

  const response = await fetch(buildApiUrl(path), {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  const payload: unknown =
    response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    const fallback =
      fallbackErrorMessage ??
      `Error en la petición al servidor (HTTP ${response.status}).`;
    throw new ApiClientError(
      extractApiErrorMessage(payload, fallback),
      response.status,
      payload,
    );
  }

  if (schema) {
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      const detail = formatSchemaIssue(parsed.error.issues[0]);
      throw new ApiClientError(
        `Contrato de respuesta inválido desde el servidor (${detail}).`,
        CONTRACT_ERROR_STATUS,
        payload,
      );
    }
    return parsed.data;
  }

  return payload as TResponse;
}
