"use client";

import { useMemo } from "react";
import type { FleetTenantContext } from "@entities/fleet/model/fleetTypes";
import { useFleetOverview } from "@entities/fleet/model/useFleetOverview";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { mapFleetOverviewToDispatch } from "@features/dispatch/model/dispatchAdapter";
import { DispatchBoard } from "@widgets/dispatch-board/ui/DispatchBoard";

export default function DispatchPage() {
  const { session, activeRole, setActiveRole } = useDemoSession();

  const tenant = useMemo<FleetTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const { overview, isLoading, errorStatus, errorMessage, reload } =
    useFleetOverview(tenant, {
      connectionErrorMessage:
        "No se pudo cargar la Torre de Control. Verifica que el backend esté activo.",
    });

  const viewModel = useMemo(
    () => (overview ? mapFleetOverviewToDispatch(overview) : null),
    [overview],
  );

  return (
    <DispatchBoard
      subtitle={viewModel?.subtitle ?? "Cargando plantilla desde PostgreSQL..."}
      driversCount={viewModel?.driversCount ?? 0}
      rows={viewModel?.rows ?? []}
      detailsByDriverId={viewModel?.detailsByDriverId ?? {}}
      isLoading={isLoading}
      errorMessage={errorMessage}
      isForbidden={errorStatus === 403}
      onRetry={() => void reload()}
      onSwitchToTrafficRole={() => setActiveRole("traffic_manager")}
    />
  );
}
