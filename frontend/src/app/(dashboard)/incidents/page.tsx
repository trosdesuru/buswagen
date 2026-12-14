"use client";

import { useMemo } from "react";
import type { IncidentTenantContext } from "@entities/incident/model/incidentTypes";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { IncidentsConsoleWidget } from "@widgets/incidents-console/ui/IncidentsConsoleWidget";

export default function IncidentsPage() {
  const { session, activeRole } = useDemoSession();

  const tenant = useMemo<IncidentTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  return <IncidentsConsoleWidget tenant={tenant} />;
}
