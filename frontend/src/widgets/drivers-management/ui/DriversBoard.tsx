"use client";

import { useEffect, useMemo, useState } from "react";
import {
  canPlanDispatch,
  type DailyExpeditionItem,
  type DispatchTenantContext,
} from "@entities/dispatch/model/dispatchTypes";
import { useDispatchBoard } from "@entities/dispatch/model/useDispatchBoard";
import {
  canWriteFleet,
  type DriverItem,
  type VehicleItem,
} from "@entities/fleet/model/fleetTypes";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import type {
  OperationalRole,
  RoleDefinition,
  StoredDemoSession,
} from "@features/demo-shell/model/roleConfig";
import {
  mapDispatchBoardToViewModel,
  type DispatchDriverDetails,
  type DispatchDriverRow,
} from "@features/dispatch/model/dispatchAdapter";
import { DriverDetailsDrawer } from "@features/dispatch/ui/DriverDetailsDrawer";
import { ExpeditionAssignForm } from "@features/dispatch/ui/ExpeditionAssignForm";
import { DriverCreateForm } from "@features/fleet/ui/DriverCreateForm";
import {
  AppIcon,
  Avatar,
  Badge,
  Button,
  Card,
  Skeleton,
} from "@shared/ui/atoms";
import {
  DataTableCard,
  type DataTableColumn,
  type SortDirection,
} from "@shared/ui/molecules/DataTableCard";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import "./drivers-board.css";

type DriverBoardSortKey = "fullName" | "statusLabel" | "monthlyHoursPercent";

const DRIVER_BOARD_COLUMNS: readonly DataTableColumn<DriverBoardSortKey>[] = [
  { id: "driver", label: "Conductor/a", sortKey: "fullName" },
  { id: "status", label: "Estado", sortKey: "statusLabel" },
  { id: "service", label: "Servicio asignado" },
  { id: "vehicle", label: "Vehículo" },
  { id: "next", label: "Siguiente servicio" },
  { id: "hours", label: "Horas mensuales", sortKey: "monthlyHoursPercent" },
  {
    id: "actions",
    label: "Acciones",
    align: "center",
    visuallyHidden: true,
  },
];

function compareDriverRows(
  a: DispatchDriverRow,
  b: DispatchDriverRow,
  key: DriverBoardSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  if (key === "monthlyHoursPercent") {
    return (a.monthlyHoursPercent - b.monthlyHoursPercent) * factor;
  }
  return a[key].localeCompare(b[key], "es") * factor;
}

interface DriversForbiddenViewProps {
  readonly roleDefinition: RoleDefinition;
  readonly errorMessage: string | null;
  readonly onSelectRole: (role: OperationalRole) => void;
}

function DriversForbiddenView({
  roleDefinition,
  errorMessage,
  onSelectRole,
}: Readonly<DriversForbiddenViewProps>) {
  return (
    <div className="bw-drivers-board">
      <Card
        variant="default"
        padding="lg"
        as="section"
        className="bw-drivers-board__forbidden"
      >
        <div className="bw-drivers-board__badges">
          <Badge tone="danger" label="Acceso restringido · RBAC 403" />
          <Badge tone={roleDefinition.badgeTone} label={roleDefinition.label} />
        </div>

        <h1 className="bw-drivers-board__forbidden-title">
          Tu perfil actual no tiene acceso a la plantilla de conductores
        </h1>

        <p className="bw-drivers-board__forbidden-desc">
          {errorMessage ??
            "El servidor multi-tenant ha bloqueado la consulta porque este rol carece del permiso dispatch:read."}
        </p>

        <div className="bw-drivers-board__actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => onSelectRole("traffic_manager")}
          >
            Cambiar a Jefatura de Tráfico
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectRole("inspector")}
          >
            Cambiar a Inspección (Solo lectura)
          </Button>
        </div>
      </Card>
    </div>
  );
}

interface DriversHeaderBarProps {
  readonly session: StoredDemoSession;
  readonly roleDefinition: RoleDefinition;
  readonly hasWriteAccess: boolean;
  readonly isCreateOpen: boolean;
  readonly onToggleCreate: () => void;
}

function DriversHeaderBar({
  session,
  roleDefinition,
  hasWriteAccess,
  isCreateOpen,
  onToggleCreate,
}: Readonly<DriversHeaderBarProps>) {
  return (
    <header className="bw-drivers-board__header">
      <div className="bw-drivers-board__header-copy">
        <div className="bw-drivers-board__badges">
          <Badge
            tone={roleDefinition.badgeTone}
            label={`Rol: ${roleDefinition.label}`}
          />
          <Badge tone="neutral" label={session.demoOrgName} />
          <Badge
            tone={hasWriteAccess ? "success" : "info"}
            label={
              hasWriteAccess
                ? "Permiso: Lectura y Edición"
                : "Permiso: Solo Lectura"
            }
          />
        </div>

        <h1 className="bw-drivers-board__title">Plantilla de Conductores</h1>

        <p className="bw-drivers-board__subtitle">
          Control operativo de personal, permisos D / CAP, horas mensuales y
          servicios asignados en {session.demoOrgSlug}.
        </p>
      </div>

      {hasWriteAccess ? (
        <div className="bw-drivers-board__actions">
          <Button
            variant={isCreateOpen ? "secondary" : "primary"}
            size="sm"
            onClick={onToggleCreate}
          >
            <AppIcon name="plus" size={14} />
            <span>{isCreateOpen ? "Cerrar alta" : "Nuevo conductor"}</span>
          </Button>
        </div>
      ) : null}
    </header>
  );
}

interface DriversKpiStripProps {
  readonly isLoading: boolean;
  readonly totalDrivers: number;
  readonly availableCount: number;
  readonly onDutyCount: number;
  readonly unavailableCount: number;
}

function DriversKpiStrip({
  isLoading,
  totalDrivers,
  availableCount,
  onDutyCount,
  unavailableCount,
}: Readonly<DriversKpiStripProps>) {
  return (
    <section
      className="bw-drivers-board__kpis"
      aria-label="Indicadores de plantilla de conductores"
    >
      <Card
        variant="default"
        padding="md"
        className="bw-drivers-board__kpi-card"
      >
        <span className="bw-drivers-board__kpi-label">Plantilla total</span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-drivers-board__kpi-value">
            {totalDrivers} conductores
          </span>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-drivers-board__kpi-card"
      >
        <span className="bw-drivers-board__kpi-label">
          Disponibles en cochera
        </span>
        {isLoading ? (
          <Skeleton width="5rem" height="2rem" />
        ) : (
          <span className="bw-drivers-board__kpi-value bw-drivers-board__kpi-value--accent">
            {availableCount} libres
          </span>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-drivers-board__kpi-card"
      >
        <span className="bw-drivers-board__kpi-label">En servicio activo</span>
        {isLoading ? (
          <Skeleton width="5rem" height="2rem" />
        ) : (
          <span className="bw-drivers-board__kpi-value">
            {onDutyCount} en ruta
          </span>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-drivers-board__kpi-card"
      >
        <span className="bw-drivers-board__kpi-label">Descanso / Baja</span>
        {isLoading ? (
          <Skeleton width="5rem" height="2rem" />
        ) : (
          <span className="bw-drivers-board__kpi-value">
            {unavailableCount} no operativos
          </span>
        )}
      </Card>
    </section>
  );
}

interface DriverTableRowProps {
  readonly row: DispatchDriverRow;
  readonly isSelected: boolean;
  readonly onSelect: (rowKey: string) => void;
}

function DriverTableRow({
  row,
  isSelected,
  onSelect,
}: Readonly<DriverTableRowProps>) {
  function handleSelect(): void {
    onSelect(row.rowKey);
  }

  return (
    <tr aria-selected={isSelected || undefined}>
      <td>
        <div className="bw-dispatch-board__driver-cell">
          <Avatar kind="employee" />
          <span className="bw-dispatch-board__cell-copy">
            <Button
              variant="ghost"
              size="xs"
              className="bw-dispatch-board__driver-btn"
              onClick={handleSelect}
            >
              {row.fullName}
            </Button>
            <span className="bw-dispatch-board__cell-meta">
              {row.employeeCode}
            </span>
          </span>
        </div>
      </td>
      <td>
        <Badge tone={row.statusTone} label={row.statusLabel} />
      </td>
      <td>
        {row.assignDisabled ? (
          <Button variant="primary" size="xs" disabled>
            Asignar
          </Button>
        ) : (
          <span className="bw-dispatch-board__cell-copy">
            <span className="bw-dispatch-board__cell-primary">
              {row.assignedService}
            </span>
            {row.serviceDuration ? (
              <span className="bw-dispatch-board__cell-meta">
                {row.serviceDuration}
              </span>
            ) : null}
          </span>
        )}
      </td>
      <td>
        <span className="bw-dispatch-board__cell-copy">
          <span className="bw-dispatch-board__cell-primary">
            {row.vehicleLabel}
          </span>
          {row.vehicleMeta ? (
            <span className="bw-dispatch-board__cell-meta">
              {row.vehicleMeta}
            </span>
          ) : null}
        </span>
      </td>
      <td>
        <span className="bw-dispatch-board__cell-copy">
          <span className="bw-dispatch-board__cell-primary">
            {row.nextService}
          </span>
          {row.nextServiceDuration ? (
            <span className="bw-dispatch-board__cell-meta">
              {row.nextServiceDuration}
            </span>
          ) : null}
        </span>
      </td>
      <td>
        <span className="bw-dispatch-board__hours-cell">
          <progress
            className="bw-dispatch-board__hours-progress"
            value={row.monthlyHoursPercent}
            max={100}
            aria-label={`Horas mensuales: ${row.monthlyHoursPercent}%`}
          >
            {row.monthlyHoursPercent}%
          </progress>
          <span className="bw-dispatch-board__cell-meta">
            {row.monthlyHoursLabel}
          </span>
        </span>
      </td>
      <td className="bw-data-table__cell--center">
        <Button
          variant="dots-vertical"
          size="sm"
          onClick={handleSelect}
          aria-label={`Ver detalles de ${row.fullName}`}
        />
      </td>
    </tr>
  );
}

interface DriversSidePanelProps {
  readonly tenant: DispatchTenantContext;
  readonly hasWriteAccess: boolean;
  readonly canPlan: boolean;
  readonly isCreateOpen: boolean;
  readonly editingExpedition: DailyExpeditionItem | undefined;
  readonly selectedDriver: DispatchDriverDetails | undefined;
  readonly drawerOpen: boolean;
  readonly vehicles: readonly VehicleItem[];
  readonly drivers: readonly DriverItem[];
  readonly onCloseCreate: () => void;
  readonly onCloseEditor: () => void;
  readonly onCloseDriverDrawer: () => void;
  readonly onEditExpedition: (expeditionId: string) => void;
  readonly onDriverCreated: (created: DriverItem) => void;
  readonly onAssignmentSaved: (updated: DailyExpeditionItem) => void;
}

function DriversSidePanel({
  tenant,
  hasWriteAccess,
  canPlan,
  isCreateOpen,
  editingExpedition,
  selectedDriver,
  drawerOpen,
  vehicles,
  drivers,
  onCloseCreate,
  onCloseEditor,
  onCloseDriverDrawer,
  onEditExpedition,
  onDriverCreated,
  onAssignmentSaved,
}: Readonly<DriversSidePanelProps>) {
  if (isCreateOpen && hasWriteAccess) {
    return (
      <SideDrawer
        title="Alta de Conductor/a"
        subtitle={`Organización: ${tenant.orgSlug}`}
        leading={<AppIcon name="drivers" size={20} />}
        closeLabel="Cerrar alta de conductor"
        onClose={onCloseCreate}
      >
        <DriverCreateForm
          tenant={tenant}
          embedded
          onCreated={onDriverCreated}
          onCancel={onCloseCreate}
        />
      </SideDrawer>
    );
  }

  if (editingExpedition && canPlan) {
    return (
      <SideDrawer
        title={`Asignar ${editingExpedition.service_code}`}
        subtitle={`${editingExpedition.line.line_code} · ${editingExpedition.line.name}`}
        leading={<AppIcon name="services" size={20} />}
        closeLabel="Cerrar asignación de expedición"
        onClose={onCloseEditor}
      >
        <ExpeditionAssignForm
          key={editingExpedition.id}
          tenant={tenant}
          expedition={editingExpedition}
          vehicles={vehicles}
          drivers={drivers}
          onSaved={onAssignmentSaved}
          onCancel={onCloseEditor}
        />
      </SideDrawer>
    );
  }

  if (drawerOpen && selectedDriver) {
    return (
      <DriverDetailsDrawer
        driver={selectedDriver}
        onClose={onCloseDriverDrawer}
        onEditService={canPlan ? onEditExpedition : undefined}
      />
    );
  }

  return null;
}

export function DriversBoard() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<DriverBoardSortKey>("fullName");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [editingExpeditionId, setEditingExpeditionId] = useState<string | null>(
    null,
  );

  const tenant = useMemo<DispatchTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const { board, isLoading, errorStatus, errorMessage, reload } =
    useDispatchBoard(tenant);

  const hasWriteAccess = canWriteFleet(activeRole);
  const canPlan = canPlanDispatch(activeRole);

  useEffect(() => {
    if (!hasWriteAccess) {
      setIsCreateOpen(false);
    }
    if (!canPlan) {
      setEditingExpeditionId(null);
    }
  }, [hasWriteAccess, canPlan]);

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

  const rows = viewModel?.rows ?? [];
  const detailsByDriverId = viewModel?.detailsByDriverId ?? {};

  const visibleRows = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = normalizedQuery
      ? rows.filter((row) =>
          `${row.fullName} ${row.employeeCode} ${row.statusLabel}`
            .toLocaleLowerCase()
            .includes(normalizedQuery),
        )
      : rows;

    return [...filtered].sort((a, b) =>
      compareDriverRows(a, b, sortKey, sortDirection),
    );
  }, [rows, query, sortKey, sortDirection]);

  if (errorStatus === 403) {
    return (
      <DriversForbiddenView
        roleDefinition={roleDefinition}
        errorMessage={errorMessage}
        onSelectRole={setActiveRole}
      />
    );
  }

  function handleSort(columnKey: DriverBoardSortKey): void {
    if (sortKey === columnKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(columnKey);
    setSortDirection("asc");
  }

  const onDutyCount = drivers.filter((d) => d.status === "on_duty").length;
  const unavailableCount = drivers.filter(
    (d) =>
      d.status === "rest" || d.status === "on_leave" || d.status === "inactive",
  ).length;

  const hasValidSelection =
    selectedDriverId !== null && Boolean(detailsByDriverId[selectedDriverId]);
  const resolvedSelectedId = hasValidSelection
    ? selectedDriverId
    : (rows[0]?.rowKey ?? null);

  const selectedDriver = resolvedSelectedId
    ? detailsByDriverId[resolvedSelectedId]
    : undefined;

  const editingExpedition = editingExpeditionId
    ? expeditionsById[editingExpeditionId]
    : undefined;

  const showSidePanel =
    (isCreateOpen && hasWriteAccess) ||
    Boolean(editingExpedition && canPlan) ||
    (drawerOpen && Boolean(selectedDriver));

  const showReadOnlyNotice = !hasWriteAccess && !isLoading && !errorMessage;

  function handleToggleCreate(): void {
    setEditingExpeditionId(null);
    setIsCreateOpen((prev) => !prev);
  }

  function handleSelectDriver(rowKey: string): void {
    setIsCreateOpen(false);
    setEditingExpeditionId(null);
    setSelectedDriverId(rowKey);
    setDrawerOpen(true);
  }

  function handleOpenEditor(expeditionId: string): void {
    setIsCreateOpen(false);
    setEditingExpeditionId(expeditionId);
    setDrawerOpen(true);
  }

  function handleDriverCreated(created: DriverItem): void {
    setIsCreateOpen(false);
    setSelectedDriverId(created.id);
    setDrawerOpen(true);
    void reload();
  }

  function handleAssignmentSaved(updated: DailyExpeditionItem): void {
    setEditingExpeditionId(null);
    if (updated.driver_id) {
      setSelectedDriverId(updated.driver_id);
    }
    setDrawerOpen(true);
    void reload();
  }

  return (
    <div className="bw-drivers-board">
      <DriversHeaderBar
        session={session}
        roleDefinition={roleDefinition}
        hasWriteAccess={hasWriteAccess}
        isCreateOpen={isCreateOpen}
        onToggleCreate={handleToggleCreate}
      />

      {showReadOnlyNotice ? (
        <output className="bw-drivers-board__notice">
          <p className="bw-drivers-board__notice-text">
            Estás consultando la plantilla de conductores en modo{" "}
            <strong>solo lectura ({roleDefinition.label})</strong>. Para dar de
            alta personal o modificar turnos, cambia al perfil de{" "}
            <strong>Jefatura de Tráfico</strong> o{" "}
            <strong>Dirección / Admin</strong>.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setActiveRole("traffic_manager")}
          >
            Activar modo edición (Tráfico)
          </Button>
        </output>
      ) : null}

      {errorMessage ? (
        <div className="bw-drivers-board__error-banner" role="alert">
          <span>{errorMessage}</span>
          <Button variant="ghost" size="sm" onClick={() => void reload()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      <DriversKpiStrip
        isLoading={isLoading}
        totalDrivers={board?.drivers_count ?? 0}
        availableCount={board?.available_drivers_count ?? 0}
        onDutyCount={onDutyCount}
        unavailableCount={unavailableCount}
      />

      <DataTableCard<DriverBoardSortKey>
        title="Plantilla operativa de conducción"
        subtitle="Personal habilitado, servicio asignado en la jornada y carga horaria mensual"
        titleBadge={
          <Badge
            tone="neutral"
            label={`${board?.drivers_count ?? 0} conductores`}
          />
        }
        ariaLabel="Plantilla operativa de conductores"
        columns={DRIVER_BOARD_COLUMNS}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onSort={handleSort}
        search={{
          label: "Buscar conductores",
          placeholder: "Buscar conductor, legajo o estado...",
          value: query,
          onChange: setQuery,
        }}
        actions={
          !showSidePanel && selectedDriver ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDrawerOpen(true)}
            >
              Ver detalles
            </Button>
          ) : null
        }
        isLoading={isLoading}
        isEmpty={visibleRows.length === 0}
        emptyMessage="No hay conductores que coincidan con la búsqueda."
      >
        {visibleRows.map((row) => (
          <DriverTableRow
            key={row.rowKey}
            row={row}
            isSelected={row.rowKey === resolvedSelectedId}
            onSelect={handleSelectDriver}
          />
        ))}
      </DataTableCard>

      <DriversSidePanel
        tenant={tenant}
        hasWriteAccess={hasWriteAccess}
        canPlan={canPlan}
        isCreateOpen={isCreateOpen}
        editingExpedition={editingExpedition}
        selectedDriver={selectedDriver}
        drawerOpen={drawerOpen}
        vehicles={board?.vehicles ?? []}
        drivers={drivers}
        onCloseCreate={() => setIsCreateOpen(false)}
        onCloseEditor={() => setEditingExpeditionId(null)}
        onCloseDriverDrawer={() => setDrawerOpen(false)}
        onEditExpedition={handleOpenEditor}
        onDriverCreated={handleDriverCreated}
        onAssignmentSaved={handleAssignmentSaved}
      />
    </div>
  );
}
