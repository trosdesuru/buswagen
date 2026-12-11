"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { mapFleetOverviewToDispatch } from "@features/dispatch/model/dispatchAdapter";
import {
  fetchFleetOverview,
  type TenantRequestHeaders,
} from "@features/fleet/api/fleetApi";
import type { FleetOverviewData } from "@features/fleet/model/fleetTypes";
import { ApiClientError } from "@shared/api/client";
import { DispatchWorkspace } from "@shared/ui/organisms/DispatchWorkspace";

interface DispatchLoadState {
  readonly overview: FleetOverviewData | null;
  readonly isLoading: boolean;
  readonly errorStatus: number | null;
  readonly errorMessage: string | null;
}

export default function DispatchPage() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();

  const [state, setState] = useState<DispatchLoadState>({
    overview: null,
    isLoading: true,
    errorStatus: null,
    errorMessage: null,
  });

  const tenant = useMemo<TenantRequestHeaders>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const loadDispatchData = useCallback(
    async (signal?: AbortSignal) => {
      setState((prev) => ({
        ...prev,
        isLoading: true,
        errorStatus: null,
        errorMessage: null,
      }));

      try {
        const data = await fetchFleetOverview(tenant, signal);
        setState({
          overview: data,
          isLoading: false,
          errorStatus: null,
          errorMessage: null,
        });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const isApiError = error instanceof ApiClientError;
        setState({
          overview: null,
          isLoading: false,
          errorStatus: isApiError ? error.status : null,
          errorMessage: isApiError
            ? error.message
            : "No se pudo cargar la Torre de Control. Verifica que el backend esté activo.",
        });
      }
    },
    [tenant],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDispatchData(controller.signal);
    return () => controller.abort();
  }, [loadDispatchData]);

  const viewModel = useMemo(
    () => (state.overview ? mapFleetOverviewToDispatch(state.overview) : null),
    [state.overview],
  );

  const userName = session.visitorName ?? roleDefinition.label;

  return (
    <DispatchWorkspace
      organizationName={viewModel?.organizationName ?? session.demoOrgName}
      userName={userName}
      roleLabel={roleDefinition.areaTag}
      roleTone={roleDefinition.badgeTone}
      subtitle={viewModel?.subtitle ?? "Cargando plantilla desde PostgreSQL..."}
      employees={viewModel?.employees ?? []}
      detailsByDriverId={viewModel?.detailsByDriverId ?? {}}
      isLoading={state.isLoading}
      errorMessage={state.errorMessage}
      isForbidden={state.errorStatus === 403}
      onRetry={() => void loadDispatchData()}
      onSwitchToTrafficRole={() => setActiveRole("traffic_manager")}
    />
  );
}
