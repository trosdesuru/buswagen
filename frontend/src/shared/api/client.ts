export interface TenantContextHeaders {
  readonly orgSlug: string;
  readonly role: string;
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

export interface ApiRequestOptions {
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly body?: unknown;
  readonly tenant?: TenantContextHeaders;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly fallbackErrorMessage?: string;
}

const DEFAULT_API_BASE_URL = "http://localhost:8000";

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_BASE_URL;
  return raw.replace(/\/+$/, "");
}

function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

export function extractApiErrorMessage(
  payload: unknown,
  fallback: string,
): string {
  if (typeof payload === "object" && payload !== null && "detail" in payload) {
    const detail = (payload as { readonly detail: unknown }).detail;

    if (typeof detail === "string" && detail.trim().length > 0) {
      return detail;
    }

    if (Array.isArray(detail) && detail.length > 0) {
      const firstItem: unknown = detail[0];
      if (
        typeof firstItem === "object" &&
        firstItem !== null &&
        "msg" in firstItem
      ) {
        const msg = (firstItem as { readonly msg: unknown }).msg;
        if (typeof msg === "string" && msg.trim().length > 0) {
          return msg;
        }
      }
    }
  }

  return fallback;
}

export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const {
    method = "GET",
    body,
    tenant,
    headers,
    signal,
    fallbackErrorMessage,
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

  return payload as TResponse;
}
