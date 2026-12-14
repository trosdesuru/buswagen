import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  ApiClientError,
  apiRequest,
  extractApiErrorMessage,
  getApiBaseUrl,
} from "./client";

const ORIGINAL_API_URL = process.env.NEXT_PUBLIC_API_URL;
const DEMO_TENANT = { orgSlug: "autocares-demo", role: "traffic_manager" };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (ORIGINAL_API_URL === undefined) {
    delete process.env.NEXT_PUBLIC_API_URL;
  } else {
    process.env.NEXT_PUBLIC_API_URL = ORIGINAL_API_URL;
  }
});

describe("getApiBaseUrl", () => {
  it("normalizes trailing slashes from NEXT_PUBLIC_API_URL", () => {
    process.env.NEXT_PUBLIC_API_URL = "https://api.buswagen.es///";
    expect(getApiBaseUrl()).toBe("https://api.buswagen.es");
  });

  it("falls back to localhost:8000 when env variable is unset", () => {
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(getApiBaseUrl()).toBe("http://localhost:8000");
  });
});

describe("extractApiErrorMessage", () => {
  it("returns string detail directly when present", () => {
    expect(
      extractApiErrorMessage({ detail: "Conflicto de horario" }, "Fallback"),
    ).toBe("Conflicto de horario");
  });

  it("extracts the first validation msg from FastAPI 422 array", () => {
    expect(
      extractApiErrorMessage(
        { detail: [{ msg: "Field required" }, { msg: "Second error" }] },
        "Fallback",
      ),
    ).toBe("Field required");
  });

  it("falls back when payload is empty or malformed", () => {
    expect(extractApiErrorMessage(null, "Error por defecto")).toBe(
      "Error por defecto",
    );
    expect(extractApiErrorMessage({ detail: "   " }, "Error por defecto")).toBe(
      "Error por defecto",
    );
  });
});

describe("apiRequest", () => {
  it("sends tenant headers, JSON body and validates response against Zod schema", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:8000";
    const schema = z.object({
      id: z.string(),
      line_code: z.string(),
    });

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ id: "line-1", line_code: "L-04" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const data = await apiRequest("/api/v1/dispatch/lines", {
      method: "POST",
      tenant: DEMO_TENANT,
      body: { line_code: "L-04" },
      schema,
    });

    expect(data).toEqual({ id: "line-1", line_code: "L-04" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const firstCall = fetchMock.mock.calls[0];
    expect(firstCall?.[0]).toBe("http://localhost:8000/api/v1/dispatch/lines");

    const headers = new Headers(firstCall?.[1]?.headers);
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("X-Org-Slug")).toBe("autocares-demo");
    expect(headers.get("X-User-Role")).toBe("traffic_manager");
  });

  it("throws ApiClientError with HTTP 502 when server payload breaks Zod contract", async () => {
    const schema = z.object({
      drivers_count: z.number(),
    });

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ drivers_count: "not-a-number" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiRequest("/api/v1/dispatch/board", { tenant: DEMO_TENANT, schema }),
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 502,
      message: expect.stringContaining("drivers_count"),
    });
  });

  it("throws ApiClientError with server status and detail on HTTP 409 conflict", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: "El vehículo BUS-102 está inmovilizado en taller.",
        }),
        {
          status: 409,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    let caughtError: unknown;
    try {
      await apiRequest("/api/v1/dispatch/expeditions/exp-1/assign", {
        method: "PATCH",
        tenant: DEMO_TENANT,
        body: { vehicle_id: "bus-102" },
      });
    } catch (error: unknown) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(ApiClientError);
    if (caughtError instanceof ApiClientError) {
      expect(caughtError.status).toBe(409);
      expect(caughtError.message).toContain("BUS-102");
    }
  });

  it("returns null on HTTP 204 No Content without parsing JSON", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiRequest<null>("/api/v1/dispatch/noop", {
      method: "DELETE",
    });

    expect(result).toBeNull();
  });
});
