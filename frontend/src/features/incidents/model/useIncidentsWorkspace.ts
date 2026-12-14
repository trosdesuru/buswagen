"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  IncidentApiError,
  createIncidentRequest,
  fetchIncidentsOverview,
  fetchReliefCandidates,
  resolveIncidentRequest,
} from "@entities/incident/api/incidentApi";
import type {
  IncidentCreatePayload,
  IncidentResolvePayload,
  IncidentTenantContext,
  IncidentsOverviewData,
  IncidentsOverviewFilters,
  OperationalIncidentItem,
} from "@entities/incident/model/incidentTypes";
import { t } from "@shared/i18n";
import {
  mapIncidentsOverviewToViewModel,
  mapReliefCandidatesToViewModel,
  type IncidentCardViewModel,
  type IncidentsOverviewViewModel,
  type ReliefCandidatesViewModel,
} from "./incidentAdapter";

export interface UseIncidentsWorkspaceResult {
  overview: IncidentsOverviewData | null;
  viewModel: IncidentsOverviewViewModel | null;
  filters: IncidentsOverviewFilters;
  setFilters: (nextFilters: IncidentsOverviewFilters) => void;
  isLoading: boolean;
  errorMessage: string | null;
  isForbidden: boolean;
  selectedIncidentId: string | null;
  selectedIncident: IncidentCardViewModel | null;
  selectIncident: (incidentId: string | null) => void;
  reliefCandidates: ReliefCandidatesViewModel | null;
  isLoadingCandidates: boolean;
  candidatesError: string | null;
  isSubmitting: boolean;
  mutationError: string | null;
  lastSuccessMessage: string | null;
  clearMutationFeedback: () => void;
  refresh: () => Promise<void>;
  reportIncident: (
    payload: IncidentCreatePayload,
  ) => Promise<OperationalIncidentItem | null>;
  resolveIncident: (
    incidentId: string,
    payload: IncidentResolvePayload,
  ) => Promise<OperationalIncidentItem | null>;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function resolveClientErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof IncidentApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export function useIncidentsWorkspace(
  tenant: IncidentTenantContext,
  initialFilters?: IncidentsOverviewFilters,
): UseIncidentsWorkspaceResult {
  const [filters, setFilters] = useState<IncidentsOverviewFilters>(
    () => initialFilters ?? {},
  );
  const [overview, setOverview] = useState<IncidentsOverviewData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState<boolean>(false);

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    null,
  );
  const [reliefCandidates, setReliefCandidates] =
    useState<ReliefCandidatesViewModel | null>(null);
  const [isLoadingCandidates, setIsLoadingCandidates] =
    useState<boolean>(false);
  const [candidatesError, setCandidatesError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [lastSuccessMessage, setLastSuccessMessage] = useState<string | null>(
    null,
  );

  const stableTenant = useMemo<IncidentTenantContext>(
    () => ({ orgSlug: tenant.orgSlug, role: tenant.role }),
    [tenant.orgSlug, tenant.role],
  );

  const loadOverview = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setErrorMessage(null);
      setIsForbidden(false);

      try {
        const data = await fetchIncidentsOverview(
          stableTenant,
          filters,
          signal,
        );
        setOverview(data);
      } catch (error: unknown) {
        if (isAbortError(error)) {
          return;
        }
        if (error instanceof IncidentApiError && error.status === 403) {
          setIsForbidden(true);
          setOverview(null);
          setErrorMessage(error.message || t("errors.forbiddenDefault"));
          return;
        }
        setErrorMessage(
          resolveClientErrorMessage(error, t("errors.connectionFailed")),
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [stableTenant, filters],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadOverview]);

  const viewModel = useMemo<IncidentsOverviewViewModel | null>(
    () => (overview ? mapIncidentsOverviewToViewModel(overview) : null),
    [overview],
  );

  const selectedIncident = useMemo<IncidentCardViewModel | null>(() => {
    if (!viewModel || !selectedIncidentId) {
      return null;
    }
    return (
      viewModel.items.find((item) => item.id === selectedIncidentId) ?? null
    );
  }, [viewModel, selectedIncidentId]);

  useEffect(() => {
    if (!selectedIncident || selectedIncident.isResolved) {
      setReliefCandidates(null);
      setCandidatesError(null);
      setIsLoadingCandidates(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingCandidates(true);
    setCandidatesError(null);

    void fetchReliefCandidates(
      stableTenant,
      selectedIncident.id,
      controller.signal,
    )
      .then((data) => {
        setReliefCandidates(mapReliefCandidatesToViewModel(data));
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) {
          return;
        }
        setReliefCandidates(null);
        setCandidatesError(
          resolveClientErrorMessage(
            error,
            "No se pudieron cargar los candidatos de relevo.",
          ),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingCandidates(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [stableTenant, selectedIncident]);

  const clearMutationFeedback = useCallback(() => {
    setMutationError(null);
    setLastSuccessMessage(null);
  }, []);

  const selectIncident = useCallback((incidentId: string | null) => {
    setSelectedIncidentId(incidentId);
    setMutationError(null);
  }, []);

  const refresh = useCallback(async () => {
    await loadOverview();
  }, [loadOverview]);

  const reportIncident = useCallback(
    async (
      payload: IncidentCreatePayload,
    ): Promise<OperationalIncidentItem | null> => {
      setIsSubmitting(true);
      setMutationError(null);
      setLastSuccessMessage(null);

      try {
        const created = await createIncidentRequest(stableTenant, payload);
        await loadOverview();
        setSelectedIncidentId(created.id);
        setLastSuccessMessage(
          `Incidencia registrada en ${created.expedition.service_code}.`,
        );
        return created;
      } catch (error: unknown) {
        setMutationError(
          resolveClientErrorMessage(
            error,
            "No se pudo registrar la incidencia operativa.",
          ),
        );
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    [stableTenant, loadOverview],
  );

  const resolveIncident = useCallback(
    async (
      incidentId: string,
      payload: IncidentResolvePayload,
    ): Promise<OperationalIncidentItem | null> => {
      setIsSubmitting(true);
      setMutationError(null);
      setLastSuccessMessage(null);

      try {
        const updated = await resolveIncidentRequest(
          stableTenant,
          incidentId,
          payload,
        );
        await loadOverview();
        if (updated.status === "resolved") {
          setReliefCandidates(null);
        }
        setLastSuccessMessage(
          updated.status === "resolved"
            ? `Incidencia resuelta en ${updated.expedition.service_code}.`
            : `Incidencia actualizada en ${updated.expedition.service_code}.`,
        );
        return updated;
      } catch (error: unknown) {
        setMutationError(
          resolveClientErrorMessage(
            error,
            "No se pudo aplicar el relevo ni actualizar la incidencia.",
          ),
        );
        if (error instanceof IncidentApiError && error.status === 409) {
          await loadOverview();
        }
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    [stableTenant, loadOverview],
  );

  return {
    overview,
    viewModel,
    filters,
    setFilters,
    isLoading,
    errorMessage,
    isForbidden,
    selectedIncidentId,
    selectedIncident,
    selectIncident,
    reliefCandidates,
    isLoadingCandidates,
    candidatesError,
    isSubmitting,
    mutationError,
    lastSuccessMessage,
    clearMutationFeedback,
    refresh,
    reportIncident,
    resolveIncident,
  };
}
