import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiRequest } from "./client";
import { ApiClientError, isAbortError } from "./errors";

const sampleSchema = z.object({
  id: z.string(),
  version: z.number().int().positive(),
});

function createJsonResponse(body: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return new Response(JSON.stringify(body), {
    ...init,
    headers,
  });
}

function getCapturedHeaders(
  mockFetch: ReturnType<typeof vi.fn<typeof fetch>>,
): Headers {
  const firstCall = mockFetch.mock.calls[0];
  if (!firstCall) {
    throw new Error("Se esperaba al menos una llamada a fetch.");
  }
  return new Headers(firstCall[1]?.headers);
}

async function expectApiClientError(
  promise: Promise<unknown>,
): Promise<ApiClientError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiClientError) {
      return error;
    }
    throw error;
  }
  throw new Error("Se esperaba un ApiClientError y la promesa se resolvió.");
}

describe("apiRequest (Zero Trust HTTP client)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("valida payload con Zod y envía cabeceras tenant y X-Request-ID generado", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        createJsonResponse(
          { id: "exp-1", version: 2 },
          { status: 200, headers: { "X-Request-ID": "server-req-01" } },
        ),
      );
    vi.stubGlobal("fetch", mockFetch);

    const result = await apiRequest("/api/v1/dispatch/expeditions/exp-1", {
      method: "PATCH",
      tenant: { orgSlug: "autocares-demo", role: "traffic_manager" },
      body: { expected_version: 1 },
      schema: sampleSchema,
    });

    expect(result).toEqual({ id: "exp-1", version: 2 });

    const headers = getCapturedHeaders(mockFetch);
    expect(headers.get("accept")).toBe("application/json");
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("x-org-slug")).toBe("autocares-demo");
    expect(headers.get("x-user-role")).toBe("traffic_manager");
    expect(headers.get("x-request-id")).toMatch(/^[a-zA-Z0-9._-]{1,64}$/);
  });

  it("preserva X-Request-ID personalizado y lo usa como correlación de error si no hay eco", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        createJsonResponse(
          { detail: "Conflicto de concurrencia" },
          { status: 409 },
        ),
      );
    vi.stubGlobal("fetch", mockFetch);

    const error = await expectApiClientError(
      apiRequest("/api/v1/dispatch/expeditions/exp-1/assign", {
        method: "PATCH",
        headers: { "x-request-id": "trace-custom-409" },
        schema: sampleSchema,
      }),
    );

    const headers = getCapturedHeaders(mockFetch);
    expect(headers.get("x-request-id")).toBe("trace-custom-409");
    expect(error.status).toBe(409);
    expect(error.isConflict).toBe(true);
    expect(error.isForbidden).toBe(false);
    expect(error.isValidationError).toBe(false);
    expect(error.message).toBe("Conflicto de concurrencia");
    expect(error.requestId).toBe("trace-custom-409");
  });

  it("valida respuestas 204 No Content devolviendo undefined para z.void()", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", mockFetch);

    const result = await apiRequest("/api/v1/dispatch/expeditions/exp-1", {
      method: "DELETE",
      schema: z.void(),
    });

    expect(result).toBeUndefined();
  });

  it("lanza ApiClientError 502 CONTRACT_INVALID si el payload incumple el esquema Zod", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        createJsonResponse(
          { id: "exp-1", version: 0 },
          { status: 200, headers: { "X-Request-ID": "trace-bad-contract" } },
        ),
      );
    vi.stubGlobal("fetch", mockFetch);

    const error = await expectApiClientError(
      apiRequest("/api/v1/dispatch/expeditions/exp-1", {
        schema: sampleSchema,
      }),
    );

    expect(error.status).toBe(502);
    expect(error.code).toBe("CONTRACT_INVALID");
    expect(error.isContractError).toBe(true);
    expect(error.requestId).toBe("trace-bad-contract");
    expect(error.message).toContain("version:");
    expect(Array.isArray(error.details)).toBe(true);
  });

  it("expone getters isForbidden (403) e isValidationError (422) y extrae detail Pydantic", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createJsonResponse(
          { detail: "Sin permisos RBAC", code: "RBAC_DENIED" },
          { status: 403, headers: { "X-Request-ID": "trace-403" } },
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          { detail: [{ msg: "Campo obligatorio" }] },
          { status: 422, headers: { "X-Request-ID": "trace-422" } },
        ),
      );
    vi.stubGlobal("fetch", mockFetch);

    const forbidden = await expectApiClientError(
      apiRequest("/api/v1/timesheets/overview", { schema: sampleSchema }),
    );
    expect(forbidden.isForbidden).toBe(true);
    expect(forbidden.code).toBe("RBAC_DENIED");
    expect(forbidden.requestId).toBe("trace-403");

    const validation = await expectApiClientError(
      apiRequest("/api/v1/leads/demo-access", {
        method: "POST",
        schema: sampleSchema,
      }),
    );
    expect(validation.isValidationError).toBe(true);
    expect(validation.message).toBe("Campo obligatorio");
    expect(validation.requestId).toBe("trace-422");
  });

  it("lanza ApiClientError 408 TIMEOUT cuando se excede timeoutMs", async () => {
    const mockFetch = vi.fn<typeof fetch>((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(signal.reason);
          return;
        }
        signal?.addEventListener(
          "abort",
          () => {
            reject(
              signal.reason ?? new DOMException("Timed out", "TimeoutError"),
            );
          },
          { once: true },
        );
      });
    });
    vi.stubGlobal("fetch", mockFetch);

    const error = await expectApiClientError(
      apiRequest("/api/v1/dispatch/board", {
        timeoutMs: 25,
        schema: sampleSchema,
      }),
    );

    const sentHeaders = getCapturedHeaders(mockFetch);
    expect(error.status).toBe(408);
    expect(error.code).toBe("TIMEOUT");
    expect(error.isTimeout).toBe(true);
    expect(error.requestId).toBe(sentHeaders.get("x-request-id"));
  });

  it("propaga AbortError nativo cuando aborta la señal externa", async () => {
    const controller = new AbortController();
    const mockFetch = vi.fn<typeof fetch>((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
          return;
        }
        signal?.addEventListener(
          "abort",
          () => {
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true },
        );
      });
    });
    vi.stubGlobal("fetch", mockFetch);

    const pending = apiRequest("/api/v1/dispatch/board", {
      signal: controller.signal,
      timeoutMs: 5_000,
      schema: sampleSchema,
    });
    controller.abort();

    try {
      await pending;
      throw new Error("Se esperaba cancelación por AbortError.");
    } catch (error: unknown) {
      expect(error).not.toBeInstanceOf(ApiClientError);
      expect(isAbortError(error)).toBe(true);
    }
  });
});
