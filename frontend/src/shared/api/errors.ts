export const CONTRACT_ERROR_STATUS = 502;
export const REQUEST_TIMEOUT_STATUS = 408;
export const CONTRACT_INVALID_ERROR_CODE = "CONTRACT_INVALID";
export const TIMEOUT_ERROR_CODE = "TIMEOUT";

export interface ApiClientErrorOptions {
  readonly requestId?: string | null;
  readonly code?: string | null;
  readonly details?: unknown;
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

function extractApiErrorCode(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null;
  }
  return getNonEmptyString(payload.code);
}

function extractApiErrorDetails(payload: unknown): unknown {
  if (!isRecord(payload)) {
    return payload;
  }
  return "detail" in payload ? payload.detail : payload;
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

export function isAbortError(error: unknown): boolean {
  if (typeof DOMException !== "undefined" && error instanceof DOMException) {
    return error.name === "AbortError";
  }
  return error instanceof Error && error.name === "AbortError";
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly payload: unknown;
  readonly requestId: string | null;
  readonly code: string | null;
  readonly details: unknown;

  constructor(
    message: string,
    status: number,
    payload: unknown = null,
    options: ApiClientErrorOptions = {},
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.payload = payload;
    this.requestId = options.requestId ?? null;
    this.code = options.code ?? extractApiErrorCode(payload);
    this.details = options.details ?? extractApiErrorDetails(payload);
    Object.setPrototypeOf(this, new.target.prototype);
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isValidationError(): boolean {
    return this.status === 422;
  }

  get isTimeout(): boolean {
    return (
      this.status === REQUEST_TIMEOUT_STATUS || this.code === TIMEOUT_ERROR_CODE
    );
  }

  get isContractError(): boolean {
    return this.code === CONTRACT_INVALID_ERROR_CODE;
  }
}
