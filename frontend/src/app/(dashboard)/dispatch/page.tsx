"use client";

import { useMemo } from "react";
import type { DispatchTenantContext } from "@entities/dispatch/model/dispatchTypes";
import { useDispatchBoard } from "@entities/dispatch/model/useDispatchBoard";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { mapDispatchBoardToViewModel } from "@features/dispatch/model/dispatchAdapter";
import { DispatchBoard } from "@widgets/dispatch-board/ui/DispatchBoard";

export default function DispatchPage() {
  const { session, activeRole, setActiveRole } = useDemoSession();

  const tenant = useMemo<DispatchTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const { board, isLoading, errorStatus, errorMessage, reload } =
    useDispatchBoard(tenant);

  const viewModel = useMemo(
    () => (board ? mapDispatchBoardToViewModel(board) : null),
    [board],
  );

  return (
    <DispatchBoard
      subtitle={
        viewModel?.subtitle ?? "Cargando expediciones desde PostgreSQL..."
      }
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
