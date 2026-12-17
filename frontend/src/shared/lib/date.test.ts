import { describe, expect, it } from "vitest";
import {
  isIncidentResolutionStatus,
  isIncidentSeverity,
  isIncidentStatus,
  isIncidentType,
} from "@entities/incident/model/incidentGuards";
import { INITIAL_VEHICLE_FORM } from "@features/fleet/model/fleetTypes";
import {
  formatOperationalDate,
  formatOperationalDateTime,
  formatOperationalTime,
  parseValidDate,
} from "./date";

describe("shared/lib/date (zona horaria operativa local)", () => {
  it("convierte marcas UTC a Europe/Madrid en horario de invierno (CET, UTC+1) y verano (CEST, UTC+2)", () => {
    expect(formatOperationalTime("2026-01-15T06:30:00Z")).toBe("07:30");
    expect(formatOperationalTime("2026-07-15T06:30:00Z")).toBe("08:30");
    expect(formatOperationalDateTime("2026-07-15T22:15:00Z")).toContain(
      "16/07/2026",
    );
    expect(formatOperationalDateTime("2026-07-15T22:15:00Z")).toContain(
      "00:15",
    );
  });

  it("permite zona horaria personalizada con fallback seguro ante zona o fecha inválida", () => {
    expect(
      formatOperationalTime("2026-07-15T12:00:00Z", {
        timeZone: "Atlantic/Canary",
      }),
    ).toBe("13:00");
    expect(
      formatOperationalTime("2026-07-15T12:00:00Z", {
        timeZone: "Zona/Inexistente",
      }),
    ).toBe("14:00");
    expect(formatOperationalTime("fecha-invalida")).toBe("--:--");
    expect(formatOperationalDate("fecha-invalida")).toBe("—");
    expect(parseValidDate("fecha-invalida")).toBeNull();
  });
});

describe("entities/incident/model/incidentGuards y fleet form defaults", () => {
  it("valida tipos, severidades y estados de incidencia de forma segura", () => {
    expect(isIncidentType("breakdown")).toBe(true);
    expect(isIncidentType("unknown_type")).toBe(false);
    expect(isIncidentSeverity("critical")).toBe(true);
    expect(isIncidentSeverity(123)).toBe(false);
    expect(isIncidentStatus("open")).toBe(true);
    expect(isIncidentStatus("closed")).toBe(false);
    expect(isIncidentResolutionStatus("resolved")).toBe(true);
    expect(isIncidentResolutionStatus("open")).toBe(false);
  });

  it("mantiene depotName vacío en INITIAL_VEHICLE_FORM sin datos de cochera hardcodeados", () => {
    expect(INITIAL_VEHICLE_FORM.depotName).toBe("");
  });
});
