"use client";

import { useState } from "react";
import { cn } from "@shared/lib/cn";
import { Badge, Button, Card, type BadgeTone } from "../atoms";
import type { EmployeeAssignment } from "../molecules/EmployeeAssignmentRow";
import { EmployeeAssignmentTable } from "./EmployeeAssignmentTable";
import {
  EmployeeDetailsDrawer,
  type EmployeeDetailsSummary,
} from "./EmployeeDetailsDrawer";
import "./dispatch-workspace.css";

export interface DispatchWorkspaceProps {
  readonly organizationName?: string;
  readonly userName?: string;
  readonly roleLabel?: string;
  readonly roleTone?: BadgeTone;
  readonly subtitle: string;
  readonly employees: readonly EmployeeAssignment[];
  readonly detailsByDriverId: Readonly<Record<string, EmployeeDetailsSummary>>;
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly isForbidden: boolean;
  readonly onRetry: () => void;
  readonly onSwitchToTrafficRole: () => void;
}

interface DispatchPrimaryPanelProps {
  readonly subtitle: string;
  readonly employees: readonly EmployeeAssignment[];
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly isForbidden: boolean;
  readonly selectedDriverId: string | null;
  readonly showDetailsButton: boolean;
  readonly onSelectEmployee: (rowKey: string) => void;
  readonly onOpenDetails: () => void;
  readonly onRetry: () => void;
  readonly onSwitchToTrafficRole: () => void;
}

function DispatchPrimaryPanel({
  subtitle,
  employees,
  isLoading,
  errorMessage,
  isForbidden,
  selectedDriverId,
  showDetailsButton,
  onSelectEmployee,
  onOpenDetails,
  onRetry,
  onSwitchToTrafficRole,
}: Readonly<DispatchPrimaryPanelProps>) {
  if (isForbidden) {
    return (
      <Card
        as="section"
        variant="default"
        padding="lg"
        className="bw-dispatch-table-card"
      >
        <div>
          <Badge tone="danger" label="Acceso restringido · RBAC 403" />
        </div>
        <h2>Tu perfil actual no puede consultar la Torre de Control</h2>
        <p>
          {errorMessage ??
            "El rol activo carece del permiso fleet:read en el servidor multi-tenant."}
        </p>
        <div>
          <Button variant="primary" size="sm" onClick={onSwitchToTrafficRole}>
            Cambiar a Jefatura de Tráfico
          </Button>
        </div>
      </Card>
    );
  }

  if (errorMessage) {
    return (
      <Card
        as="section"
        variant="default"
        padding="lg"
        className="bw-dispatch-table-card"
      >
        <div role="alert">{errorMessage}</div>
        <div>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Reintentar conexión
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <EmployeeAssignmentTable
      title="Plantilla operativa"
      subtitle={subtitle}
      employees={employees}
      isLoading={isLoading}
      selectedDriverId={selectedDriverId}
      showDetailsButton={showDetailsButton}
      onSelectEmployee={onSelectEmployee}
      onOpenDetails={onOpenDetails}
    />
  );
}

export function DispatchWorkspace({
  subtitle,
  employees,
  detailsByDriverId,
  isLoading,
  errorMessage,
  isForbidden,
  onRetry,
  onSwitchToTrafficRole,
}: Readonly<DispatchWorkspaceProps>) {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);

  const hasValidSelection =
    selectedDriverId !== null && Boolean(detailsByDriverId[selectedDriverId]);
  const resolvedSelectedId = hasValidSelection
    ? selectedDriverId
    : employees[0]?.rowKey ?? null;

  const selectedEmployeeDetails = resolvedSelectedId
    ? detailsByDriverId[resolvedSelectedId]
    : undefined;

  const showDrawer =
    drawerOpen &&
    Boolean(selectedEmployeeDetails) &&
    !isForbidden &&
    !errorMessage;

  function handleSelectEmployee(rowKey: string): void {
    setSelectedDriverId(rowKey);
    setDrawerOpen(true);
  }

  return (
    <div
      className={cn(
        "bw-app-shell__dispatch-stage",
        showDrawer && "bw-app-shell__dispatch-stage--with-drawer",
      )}
    >
      <div className="bw-app-shell__dispatch-primary">
        <DispatchPrimaryPanel
          subtitle={subtitle}
          employees={employees}
          isLoading={isLoading}
          errorMessage={errorMessage}
          isForbidden={isForbidden}
          selectedDriverId={resolvedSelectedId}
          showDetailsButton={!drawerOpen && Boolean(selectedEmployeeDetails)}
          onSelectEmployee={handleSelectEmployee}
          onOpenDetails={() => setDrawerOpen(true)}
          onRetry={onRetry}
          onSwitchToTrafficRole={onSwitchToTrafficRole}
        />
      </div>

      {showDrawer && selectedEmployeeDetails ? (
        <EmployeeDetailsDrawer
          employee={selectedEmployeeDetails}
          onClose={() => setDrawerOpen(false)}
        />
      ) : null}
    </div>
  );
}
