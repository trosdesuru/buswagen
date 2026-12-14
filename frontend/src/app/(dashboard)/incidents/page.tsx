"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import type { IncidentTenantContext } from "@entities/incident/model/incidentTypes";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { t } from "@shared/i18n";
import { Card } from "@shared/ui/atoms/Card";
import { IncidentsConsoleWidget } from "@widgets/incidents-console/ui/IncidentsConsoleWidget";

function IncidentsPageContent() {
  const { session, activeRole } = useDemoSession();
  const searchParams = useSearchParams();

  const tenant = useMemo<IncidentTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const initialExpeditionId = searchParams.get("expeditionId");
  const initialReportExpeditionId = searchParams.get("reportExpeditionId");

  return (
    <IncidentsConsoleWidget
      tenant={tenant}
      initialExpeditionId={initialExpeditionId}
      initialReportExpeditionId={initialReportExpeditionId}
    />
  );
}

export default function IncidentsPage() {
  return (
    <Suspense fallback={<Card>{t("common.loading")}</Card>}>
      <IncidentsPageContent />
    </Suspense>
  );
}
