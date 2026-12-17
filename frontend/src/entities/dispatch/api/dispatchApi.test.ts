import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DispatchApiError,
  assignExpeditionRequest,
  downloadExpeditionPdfDocument,
} from "./dispatchApi";

const TENANT = {
  orgSlug: "autocares-demo",
  role: "traffic_manager",
} as const;

const SAMPLE_EXPEDITION_RESPONSE = {
  id: "exp-123",
  organization_id: "org-1",
  line_id: "line-04",
  template_id: "tpl-04",
  service_date: "2026-12-16",
  service_code: "L04-M1",
  planned_start: "2026-12-16T06:30:00Z",
  planned_end: "2026-12-16T09:05:00Z",
  duration_minutes: 155,
  vehicle_id: "veh-101",
  driver_id: "drv-001",
  status: "scheduled",
  notes: "Asignación verificada",
  version: 2,
  created_at: "2026-12-16T05:00:00Z",
  line: {
    id: "line-04",
    organization_id: "org-1",
    line_code: "L-04",
    name: "Zona Franca – Estación Norte",
    origin: "Zona Franca",
    destination: "Estación Norte",
    default_depot: "Cocheras Sur",
    estimated_km: 18.5,
    estimated_minutes: 155,
    is_active: true,
    created_at: "2026-12-01T08:00:00Z",
  },
  vehicle: {
    id: "veh-101",
    organization_id: "org-1",
    fleet_code: "BUS-101",
    plate_number: "4120-KLM",
    model_name: "Mercedes-Benz Intouro",
    capacity: 55,
    depot_name: "Cocheras Sur",
    status: "active",
    created_at: "2026-12-01T08:00:00Z",
  },
  driver: {
    id: "drv-001",
    organization_id: "org-1",
    employee_code: "COND-001",
    full_name: "Javier Navarro",
    license_number: "D-4829101",
    phone: "+34 610 112 201",
    status: "available",
    created_at: "2026-12-01T08:00:00Z",
  },
};

function getFirstFetchCall(mockFetch: ReturnType<typeof vi.fn<typeof fetch>>): {
  readonly url: string;
  readonly init: RequestInit | undefined;
} {
  const firstCall = mockFetch.mock.calls[0];
  if (!firstCall) {
    throw new Error("Se esperaba al menos una llamada a fetch.");
  }
  const [input, init] = firstCall;
  return { url: String(input), init };
}

async function expectDispatchApiError(
  promise: Promise<unknown>,
): Promise<DispatchApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof DispatchApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("Se esperaba un DispatchApiError y la promesa se resolvió.");
}

describe("downloadExpeditionPdfDocument", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("downloads the QR service sheet PDF with tenant headers, X-Request-ID, AbortSignal and filename", async () => {
    const pdfBlob = new Blob(["%PDF-1.4 mock"], { type: "application/pdf" });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(pdfBlob, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="buswagen-hoja-servicio-L04-M1-2026-12-16.pdf"',
          "X-Request-ID": "pdf-trace-01",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await downloadExpeditionPdfDocument(
      TENANT,
      "exp-123",
      "service-sheet",
      "L04-M1",
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, init } = getFirstFetchCall(fetchMock);
    expect(url).toContain(
      "/api/v1/dispatch/expeditions/exp-123/service-sheet.pdf",
    );

    const headers = new Headers(init?.headers);
    expect(headers.get("accept")).toBe("application/pdf");
    expect(headers.get("x-org-slug")).toBe("autocares-demo");
    expect(headers.get("x-user-role")).toBe("traffic_manager");
    expect(headers.get("x-request-id")).toMatch(/^[a-zA-Z0-9._-]{1,64}$/);
    expect(init?.signal).toBeInstanceOf(AbortSignal);

    expect(result.filename).toBe(
      "buswagen-hoja-servicio-L04-M1-2026-12-16.pdf",
    );
    expect(result.blob.size).toBeGreaterThan(0);
  });

  it("throws DispatchApiError with isForbidden and server X-Request-ID when RBAC rejects passenger manifest", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: "El rol 'driver' carece del permiso 'dispatch:read'.",
        }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json",
            "X-Request-ID": "pdf-trace-403",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const error = await expectDispatchApiError(
      downloadExpeditionPdfDocument(
        { orgSlug: "autocares-demo", role: "driver" },
        "exp-123",
        "passenger-manifest",
        "L04-M1",
      ),
    );

    expect(error.status).toBe(403);
    expect(error.isForbidden).toBe(true);
    expect(error.requestId).toBe("pdf-trace-403");
    expect(error.message).toContain("dispatch:read");
  });

  it("throws DispatchApiError 408 TIMEOUT when PDF download times out", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new DOMException("Timed out", "TimeoutError"));
    vi.stubGlobal("fetch", fetchMock);

    const error = await expectDispatchApiError(
      downloadExpeditionPdfDocument(TENANT, "exp-123", "service-sheet"),
    );

    const { init } = getFirstFetchCall(fetchMock);
    const sentRequestId = new Headers(init?.headers).get("x-request-id");
    expect(error.status).toBe(408);
    expect(error.isTimeout).toBe(true);
    expect(error.code).toBe("TIMEOUT");
    expect(error.requestId).toBe(sentRequestId);
  });
});

describe("assignExpeditionRequest (optimistic lock & Zod contract)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends expected_version in PATCH payload and validates incremented version", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(SAMPLE_EXPEDITION_RESPONSE), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "X-Request-ID": "assign-trace-200",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const updated = await assignExpeditionRequest(TENANT, "exp-123", {
      vehicle_id: "veh-101",
      driver_id: "drv-001",
      notes: "Asignación verificada",
      expected_version: 1,
    });

    expect(updated.version).toBe(2);
    expect(updated.service_code).toBe("L04-M1");

    const { url, init } = getFirstFetchCall(fetchMock);
    expect(url).toContain("/api/v1/dispatch/expeditions/exp-123/assign");
    expect(init?.method).toBe("PATCH");
    expect(JSON.parse(String(init?.body))).toEqual({
      vehicle_id: "veh-101",
      driver_id: "drv-001",
      notes: "Asignación verificada",
      expected_version: 1,
    });
  });

  it("propagates DispatchApiError with isConflict and requestId on HTTP 409", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          detail:
            "Conflicto de concurrencia en 'L04-M1': versión esperada 1, actual 2.",
        }),
        {
          status: 409,
          headers: {
            "Content-Type": "application/json",
            "X-Request-ID": "assign-trace-409",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const error = await expectDispatchApiError(
      assignExpeditionRequest(TENANT, "exp-123", {
        vehicle_id: "veh-101",
        expected_version: 1,
      }),
    );

    expect(error.status).toBe(409);
    expect(error.isConflict).toBe(true);
    expect(error.requestId).toBe("assign-trace-409");
    expect(error.message).toContain("Conflicto de concurrencia");
  });

  it("rejects with 502 CONTRACT_INVALID if server omits version in assignment response", async () => {
    const { version: _omitted, ...malformedPayload } =
      SAMPLE_EXPEDITION_RESPONSE;
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(malformedPayload), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "X-Request-ID": "assign-trace-502",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const error = await expectDispatchApiError(
      assignExpeditionRequest(TENANT, "exp-123", {
        vehicle_id: "veh-101",
        expected_version: 1,
      }),
    );

    expect(error.status).toBe(502);
    expect(error.isContractError).toBe(true);
    expect(error.requestId).toBe("assign-trace-502");
    expect(error.message).toContain("version:");
  });
});
