import { apiRequest } from "@shared/api/client";
import {
  incidentsOverviewSchema,
  operationalIncidentSchema,
  reliefCandidatesSchema,
} from "../model/incidentSchemas";
import type {
  IncidentCreatePayload,
  IncidentResolvePayload,
  IncidentTenantContext,
  IncidentsOverviewData,
  IncidentsOverviewFilters,
  OperationalIncidentItem,
  ReliefCandidatesData,
} from "../model/incidentTypes";

export { ApiClientError as IncidentApiError } from "@shared/api/client";

function buildOverviewPath(filters?: IncidentsOverviewFilters): string {
  const params = new URLSearchParams();
  if (filters?.incidentStatus) {
    params.set("incident_status", filters.incidentStatus);
  }
  if (filters?.severity) {
    params.set("severity", filters.severity);
  }
  if (filters?.serviceDate) {
    params.set("service_date", filters.serviceDate);
  }

  const query = params.toString();
  return query
    ? `/api/v1/incidents/overview?${query}`
    : "/api/v1/incidents/overview";
}

export function fetchIncidentsOverview(
  tenant: IncidentTenantContext,
  filters?: IncidentsOverviewFilters,
  signal?: AbortSignal,
): Promise<IncidentsOverviewData> {
  return apiRequest<IncidentsOverviewData>(buildOverviewPath(filters), {
    method: "GET",
    tenant,
    signal,
    schema: incidentsOverviewSchema,
    fallbackErrorMessage: "No se pudo cargar la consola de incidencias.",
  });
}

export function createIncidentRequest(
  tenant: IncidentTenantContext,
  payload: IncidentCreatePayload,
): Promise<OperationalIncidentItem> {
  return apiRequest<OperationalIncidentItem>("/api/v1/incidents", {
    method: "POST",
    tenant,
    body: payload,
    schema: operationalIncidentSchema,
    fallbackErrorMessage: "No se pudo registrar la incidencia operativa.",
  });
}

export function fetchReliefCandidates(
  tenant: IncidentTenantContext,
  incidentId: string,
  signal?: AbortSignal,
): Promise<ReliefCandidatesData> {
  return apiRequest<ReliefCandidatesData>(
    `/api/v1/incidents/${encodeURIComponent(incidentId)}/relief-candidates`,
    {
      method: "GET",
      tenant,
      signal,
      schema: reliefCandidatesSchema,
      fallbackErrorMessage: "No se pudieron cargar los candidatos de relevo.",
    },
  );
}

export function resolveIncidentRequest(
  tenant: IncidentTenantContext,
  incidentId: string,
  payload: IncidentResolvePayload,
): Promise<OperationalIncidentItem> {
  return apiRequest<OperationalIncidentItem>(
    `/api/v1/incidents/${encodeURIComponent(incidentId)}/resolve`,
    {
      method: "PATCH",
      tenant,
      body: payload,
      schema: operationalIncidentSchema,
      fallbackErrorMessage:
        "No se pudo aplicar el relevo ni actualizar la incidencia.",
    },
  );
}
