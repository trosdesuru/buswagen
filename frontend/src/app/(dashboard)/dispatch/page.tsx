"use client";

import { useMemo, useState } from "react";
import {
  canPlanDispatch,
  type DailyExpeditionItem,
  type DispatchTenantContext,
} from "@entities/dispatch/model/dispatchTypes";
import { useDispatchBoard } from "@entities/dispatch/model/useDispatchBoard";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { mapDispatchBoardToViewModel } from "@features/dispatch/model/dispatchAdapter";
import { DispatchBoard } from "@widgets/dispatch-board/ui/DispatchBoard";

export default function DispatchPage() {
  const { session, activeRole, setActiveRole } = useDemoSession();
  const [selectedDate, setSelectedDate] = useState<string | undefined>(
    undefined,
  );

  const tenant = useMemo<DispatchTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const { board, isLoading, errorStatus, errorMessage, reload } =
    useDispatchBoard(tenant, { serviceDate: selectedDate });

  const viewModel = useMemo(
    () => (board ? mapDispatchBoardToViewModel(board) : null),
    [board],
  );

  const drivers = useMemo(
    () => (board ? board.drivers.map((item) => item.driver) : []),
    [board],
  );

  const expeditionsById = useMemo<Record<string, DailyExpeditionItem>>(() => {
    if (!board) {
      return {};
    }
    const index: Record<string, DailyExpeditionItem> = {};
    for (const exp of board.unassigned_expeditions) {
      index[exp.id] = exp;
    }
    for (const row of board.drivers) {
      for (const exp of row.active_expeditions) {
        index[exp.id] = exp;
      }
      for (const exp of row.upcoming_expeditions) {
        index[exp.id] = exp;
      }
    }
    return index;
  }, [board]);

  const activeServiceDate = selectedDate ?? board?.service_date ?? "";

  return (
    <DispatchBoard
      tenant={tenant}
      canPlan={canPlanDispatch(activeRole)}
      serviceDate={activeServiceDate}
      isCustomDate={selectedDate !== undefined}
      subtitle={
        viewModel?.subtitle ?? "Cargando expediciones desde PostgreSQL..."
      }
      driversCount={viewModel?.driversCount ?? 0}
      rows={viewModel?.rows ?? []}
      detailsByDriverId={viewModel?.detailsByDriverId ?? {}}
      vehicles={board?.vehicles ?? []}
      drivers={drivers}
      expeditionsById={expeditionsById}
      unassignedExpeditions={board?.unassigned_expeditions ?? []}
      isLoading={isLoading}
      errorMessage={errorMessage}
      isForbidden={errorStatus === 403}
      onServiceDateChange={setSelectedDate}
      onRetry={() => void reload()}
      onBoardChanged={() => void reload()}
      onSwitchToTrafficRole={() => setActiveRole("traffic_manager")}
    />
  );
}
