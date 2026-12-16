"use client";

import { useMemo, useState } from "react";
import {
  canPlanDispatch,
  type DispatchTenantContext,
} from "@entities/dispatch/model/dispatchTypes";
import { useDispatchBoard } from "@entities/dispatch/model/useDispatchBoard";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { mapDispatchBoardToExpeditionsViewModel } from "@features/dispatch/model/dispatchAdapter";
import { useTenantEventStream } from "@shared/api/useTenantEventStream";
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

  const { board, isLoading, errorStatus, errorMessage, reload, silentReload } =
    useDispatchBoard(tenant, { serviceDate: selectedDate });

  useTenantEventStream({
    tenant,
    enabled: errorStatus !== 403,
    onEvent: () => {
      void silentReload();
    },
  });

  const viewModel = useMemo(
    () => (board ? mapDispatchBoardToExpeditionsViewModel(board) : null),
    [board],
  );

  const drivers = useMemo(
    () => (board ? board.drivers.map((item) => item.driver) : []),
    [board],
  );

  const activeServiceDate = selectedDate ?? board?.service_date ?? "";

  return (
    <DispatchBoard
      tenant={tenant}
      organizationName={session.demoOrgName}
      canPlan={canPlanDispatch(activeRole)}
      serviceDate={activeServiceDate}
      isCustomDate={selectedDate !== undefined}
      viewModel={viewModel}
      vehicles={board?.vehicles ?? []}
      drivers={drivers}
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
