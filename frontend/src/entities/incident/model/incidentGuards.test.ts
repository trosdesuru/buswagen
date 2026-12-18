import { describe, expect, it } from "vitest";
import { canPlanDispatch, EXPEDITION_STATUS_META } from "@entities/dispatch";
import { canWriteFleet, DRIVER_STATUS_META } from "@entities/fleet";
import {
  incidentSeveritySchema,
  incidentStatusSchema,
  isIncidentResolutionStatus,
  isIncidentSeverity,
  isIncidentStatus,
  isIncidentType,
} from "../index";

describe("entities/incident/model/incidentGuards y Public APIs de entidades", () => {
  it("valida incidentType, incidentSeverity, incidentStatus e incidentResolutionStatus", () => {
    expect(isIncidentType("breakdown")).toBe(true);
    expect(isIncidentType("route_cut")).toBe(true);
    expect(isIncidentType("invalid")).toBe(false);
    expect(isIncidentType(null)).toBe(false);

    expect(isIncidentSeverity("low")).toBe(true);
    expect(isIncidentSeverity("critical")).toBe(true);
    expect(isIncidentSeverity("urgent")).toBe(false);

    expect(isIncidentStatus("open")).toBe(true);
    expect(isIncidentStatus("in_progress")).toBe(true);
    expect(isIncidentStatus("resolved")).toBe(true);
    expect(isIncidentStatus("closed")).toBe(false);

    expect(isIncidentResolutionStatus("in_progress")).toBe(true);
    expect(isIncidentResolutionStatus("resolved")).toBe(true);
    expect(isIncidentResolutionStatus("open")).toBe(false);
    expect(isIncidentResolutionStatus("unknown")).toBe(false);
  });

  it("expone los símbolos esperados en los barrels de dispatch, fleet e incident", () => {
    expect(canPlanDispatch("admin")).toBe(true);
    expect(canPlanDispatch("driver")).toBe(false);
    expect(EXPEDITION_STATUS_META.unassigned.label).toBeTruthy();

    expect(canWriteFleet("traffic_manager")).toBe(true);
    expect(canWriteFleet("hr_finance")).toBe(false);
    expect(DRIVER_STATUS_META.available.label).toBeTruthy();

    expect(incidentSeveritySchema.safeParse("critical").success).toBe(true);
    expect(incidentStatusSchema.safeParse("in_progress").success).toBe(true);
  });
});
