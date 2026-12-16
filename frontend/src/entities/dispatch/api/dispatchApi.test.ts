import { afterEach, describe, expect, it, vi } from "vitest";
import { DispatchApiError, downloadExpeditionPdfDocument } from "./dispatchApi";

const TENANT = {
  orgSlug: "autocares-demo",
  role: "traffic_manager",
} as const;

describe("downloadExpeditionPdfDocument", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("downloads the QR service sheet PDF with tenant headers and filename", async () => {
    const pdfBlob = new Blob(["%PDF-1.4 mock"], { type: "application/pdf" });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(pdfBlob, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="buswagen-hoja-servicio-L04-M1-2026-12-16.pdf"',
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
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toContain(
      "/api/v1/dispatch/expeditions/exp-123/service-sheet.pdf",
    );
    expect(calledInit.headers).toMatchObject({
      Accept: "application/pdf",
      "X-Org-Slug": "autocares-demo",
      "X-User-Role": "traffic_manager",
    });
    expect(result.filename).toBe(
      "buswagen-hoja-servicio-L04-M1-2026-12-16.pdf",
    );
    expect(result.blob.size).toBeGreaterThan(0);
  });

  it("throws DispatchApiError with backend detail when RBAC rejects passenger manifest", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: "El rol 'driver' carece del permiso 'dispatch:read'.",
        }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      downloadExpeditionPdfDocument(
        { orgSlug: "autocares-demo", role: "driver" },
        "exp-123",
        "passenger-manifest",
        "L04-M1",
      ),
    ).rejects.toBeInstanceOf(DispatchApiError);
  });
});
