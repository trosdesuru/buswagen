"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  EXPEDITION_STATUS_META,
  type DailyExpeditionItem,
  type DispatchTenantContext,
} from "@entities/dispatch/model/dispatchTypes";
import type { DriverItem, VehicleItem } from "@entities/fleet/model/fleetTypes";
import type {
  DispatchDriverDetails,
  DispatchDriverRow,
} from "@features/dispatch/model/dispatchAdapter";
import { DispatchScheduleBar } from "@features/dispatch/ui/DispatchScheduleBar";
import { ExpeditionAssignForm } from "@features/dispatch/ui/ExpeditionAssignForm";
import { canReportIncident } from "@features/incidents/model/incidentAdapter";
import { cn } from "@shared/lib/cn";
import { AppIcon, Avatar, Badge, Button, Card } from "@shared/ui/atoms";
import {
  DataTableCard,
  type DataTableColumn,
  type SortDirection,
} from "@shared/ui/molecules/DataTableCard";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import { DriverDetailsDrawer } from "./DriverDetailsDrawer";
import "./dispatch-board.css";

type DispatchSortKey = "fullName" | "statusLabel" | "monthlyHoursPercent";

const DISPATCH_COLUMNS: readonly DataTableColumn<DispatchSortKey>[] = [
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

const UTC_CLOCK_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatExpeditionWindow(expedition: DailyExpeditionItem): string {
  const start = new Date(expedition.planned_start);
  const end = new Date(expedition.planned_end);
  const startLabel = Number.isNaN(start.getTime())
    ? "--:--"
    : UTC_CLOCK_FORMATTER.format(start);
  const endLabel = Number.isNaN(end.getTime())
    ? "--:--"
    : UTC_CLOCK_FORMATTER.format(end);
  return `${startLabel} – ${endLabel}`;
}

function compareDriverRows(
  a: DispatchDriverRow,
  b: DispatchDriverRow,
  key: DispatchSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  if (key === "monthlyHoursPercent") {
    return (a.monthlyHoursPercent - b.monthlyHoursPercent) * factor;
  }
  return a[key].localeCompare(b[key], "es") * factor;
}

interface UnassignedExpeditionsCardProps {
  readonly expeditions: readonly DailyExpeditionItem[];
  readonly editingExpeditionId: string | null;
  readonly canPlan: boolean;
  readonly onSelectExpedition: (expeditionId: string) => void;
}

function UnassignedExpeditionsCard({
  expeditions,
  editingExpeditionId,
  canPlan,
  onSelectExpedition,
}: Readonly<UnassignedExpeditionsCardProps>) {
  return (
    <Card
      as="section"
      variant="default"
      padding="md"
      className="bw-dispatch-unassigned"
      aria-label="Expediciones pendientes de asignar"
    >
      <div className="bw-dispatch-unassigned__header">
        <div className="bw-dispatch-unassigned__title-group">
          <h2 className="bw-dispatch-unassigned__title">
            Servicios sin asignar
          </h2>
          <Badge tone="warning" label={`${expeditions.length} pendientes`} />
        </div>
        <span className="bw-dispatch-unassigned__hint">
          {canPlan
            ? "Asigna vehículo y conductor desde el panel lateral"
            : "Modo solo lectura"}
        </span>
      </div>

      <div className="bw-dispatch-unassigned__list">
        {expeditions.map((expedition) => {
          const statusMeta = EXPEDITION_STATUS_META[expedition.status];
          const isEditing = expedition.id === editingExpeditionId;

          return (
            <div
              key={expedition.id}
              className={cn(
                "bw-dispatch-unassigned__row",
                isEditing && "bw-dispatch-unassigned__row--active",
              )}
            >
              <div className="bw-dispatch-unassigned__info">
                <span className="bw-dispatch-board__cell-primary">
                  {expedition.line.line_code} · {expedition.line.name}
                </span>
                <span className="bw-dispatch-board__cell-meta">
                  {expedition.service_code} ·{" "}
                  {formatExpeditionWindow(expedition)}
                  {expedition.notes ? ` · ${expedition.notes}` : ""}
                </span>
              </div>

              <div className="bw-dispatch-unassigned__actions">
                <Badge tone={statusMeta.tone} label={statusMeta.label} />
                {expedition.status === "incident" ? (
                  <Link
                    href={`/incidents?expeditionId=${encodeURIComponent(expedition.id)}`}
                    className="bw-dispatch-board__incident-link"
                  >
                    <AppIcon name="alert" size={12} />
                    <span>Ver incidencia</span>
                  </Link>
                ) : null}
                {canPlan ? (
                  <Button
                    variant={isEditing ? "secondary" : "primary"}
                    size="xs"
                    onClick={() => onSelectExpedition(expedition.id)}
                  >
                    {isEditing ? "Editando" : "Asignar"}
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

interface DispatchDriverTableRowProps {
  readonly row: DispatchDriverRow;
  readonly isSelected: boolean;
  readonly onSelect: (rowKey: string) => void;
}

function DispatchDriverTableRow({
  row,
  isSelected,
  onSelect,
}: Readonly<DispatchDriverTableRowProps>) {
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
            {row.primaryIsIncident && row.primaryExpeditionId ? (
              <Link
                href={`/incidents?expeditionId=${encodeURIComponent(row.primaryExpeditionId)}`}
                className="bw-dispatch-board__incident-link"
              >
                <AppIcon name="alert" size={12} />
                <span>Incidencia · Relevar</span>
              </Link>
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

interface DispatchSidePanelProps {
  readonly tenant: DispatchTenantContext;
  readonly canPlan: boolean;
  readonly canReport: boolean;
  readonly vehicles: readonly VehicleItem[];
  readonly drivers: readonly DriverItem[];
  readonly editingExpedition: DailyExpeditionItem | undefined;
  readonly selectedDriver: DispatchDriverDetails | undefined;
  readonly drawerOpen: boolean;
  readonly onCloseEditor: () => void;
  readonly onCloseDriverDrawer: () => void;
  readonly onEditExpedition: (expeditionId: string) => void;
  readonly onAssignmentSaved: (updated: DailyExpeditionItem) => void;
}

function DispatchSidePanel({
  tenant,
  canPlan,
  canReport,
  vehicles,
  drivers,
  editingExpedition,
  selectedDriver,
  drawerOpen,
  onCloseEditor,
  onCloseDriverDrawer,
  onEditExpedition,
  onAssignmentSaved,
}: Readonly<DispatchSidePanelProps>) {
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
        canReportIncident={canReport}
        onClose={onCloseDriverDrawer}
        onEditService={canPlan ? onEditExpedition : undefined}
      />
    );
  }

  return null;
}

export interface DispatchBoardProps {
  readonly tenant: DispatchTenantContext;
  readonly canPlan: boolean;
  readonly serviceDate: string;
  readonly isCustomDate: boolean;
  readonly subtitle: string;
  readonly driversCount: number;
  readonly rows: readonly DispatchDriverRow[];
  readonly detailsByDriverId: Readonly<Record<string, DispatchDriverDetails>>;
  readonly vehicles: readonly VehicleItem[];
  readonly drivers: readonly DriverItem[];
  readonly expeditionsById: Readonly<Record<string, DailyExpeditionItem>>;
  readonly unassignedExpeditions: readonly DailyExpeditionItem[];
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly isForbidden: boolean;
  readonly onServiceDateChange: (nextDate: string | undefined) => void;
  readonly onRetry: () => void;
  readonly onBoardChanged: () => void;
  readonly onSwitchToTrafficRole: () => void;
}

export function DispatchBoard({
  tenant,
  canPlan,
  serviceDate,
  isCustomDate,
  subtitle,
  driversCount,
  rows,
  detailsByDriverId,
  vehicles,
  drivers,
  expeditionsById,
  unassignedExpeditions,
  isLoading,
  errorMessage,
  isForbidden,
  onServiceDateChange,
  onRetry,
  onBoardChanged,
  onSwitchToTrafficRole,
}: Readonly<DispatchBoardProps>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<DispatchSortKey>("fullName");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [editingExpeditionId, setEditingExpeditionId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!canPlan) {
      setEditingExpeditionId(null);
    }
  }, [canPlan]);

  function handleSort(columnKey: DispatchSortKey): void {
    if (sortKey === columnKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(columnKey);
    setSortDirection("asc");
  }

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

  if (isForbidden) {
    return (
      <Card
        as="section"
        variant="default"
        padding="lg"
        className="bw-dispatch-board__state-card"
      >
        <div>
          <Badge tone="danger" label="Acceso restringido · RBAC 403" />
        </div>
        <h2 className="bw-dispatch-board__state-title">
          Tu perfil actual no puede consultar la Torre de Control
        </h2>
        <p className="bw-dispatch-board__state-desc">
          {errorMessage ??
            "El rol activo carece del permiso dispatch:read en el servidor multi-tenant."}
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
        className="bw-dispatch-board__state-card"
      >
        <p className="bw-dispatch-board__state-desc" role="alert">
          {errorMessage}
        </p>
        <div>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Reintentar conexión
          </Button>
        </div>
      </Card>
    );
  }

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

  const isEditingOpen = Boolean(editingExpedition && canPlan);
  const showSidePanel =
    isEditingOpen || (drawerOpen && Boolean(selectedDriver));
  const canReport = canReportIncident(tenant.role);

  function handleDateChange(nextDate: string | undefined): void {
    setEditingExpeditionId(null);
    onServiceDateChange(nextDate);
  }

  function handleSelectDriver(rowKey: string): void {
    setEditingExpeditionId(null);
    setSelectedDriverId(rowKey);
    setDrawerOpen(true);
  }

  function handleOpenEditor(expeditionId: string): void {
    setEditingExpeditionId(expeditionId);
    setDrawerOpen(true);
  }

  function handleSaved(updated: DailyExpeditionItem): void {
    setEditingExpeditionId(null);
    if (updated.driver_id) {
      setSelectedDriverId(updated.driver_id);
    }
    setDrawerOpen(true);
    onBoardChanged();
  }

  return (
    <div className="bw-dispatch-board">
      <div className="bw-dispatch-board__primary">
        <DispatchScheduleBar
          tenant={tenant}
          serviceDate={serviceDate}
          isCustomDate={isCustomDate}
          isLoading={isLoading}
          canPlan={canPlan}
          onServiceDateChange={handleDateChange}
          onExpeditionsGenerated={onBoardChanged}
        />

        {!isLoading && unassignedExpeditions.length > 0 ? (
          <UnassignedExpeditionsCard
            expeditions={unassignedExpeditions}
            editingExpeditionId={editingExpeditionId}
            canPlan={canPlan}
            onSelectExpedition={handleOpenEditor}
          />
        ) : null}

        <DataTableCard<DispatchSortKey>
          title="Torre de Control · Plantilla operativa"
          subtitle={subtitle}
          titleBadge={
            <Badge tone="neutral" label={`${driversCount} conductores`} />
          }
          ariaLabel="Asignaciones de conductores"
          columns={DISPATCH_COLUMNS}
          sortKey={sortKey}
          sortDirection={sortDirection}
          onSort={handleSort}
          search={{
            label: "Buscar conductores",
            placeholder: "Buscar conductor o código...",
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
            <DispatchDriverTableRow
              key={row.rowKey}
              row={row}
              isSelected={row.rowKey === resolvedSelectedId}
              onSelect={handleSelectDriver}
            />
          ))}
        </DataTableCard>
      </div>

      <DispatchSidePanel
        tenant={tenant}
        canPlan={canPlan}
        canReport={canReport}
        vehicles={vehicles}
        drivers={drivers}
        editingExpedition={editingExpedition}
        selectedDriver={selectedDriver}
        drawerOpen={drawerOpen}
        onCloseEditor={() => setEditingExpeditionId(null)}
        onCloseDriverDrawer={() => setDrawerOpen(false)}
        onEditExpedition={handleOpenEditor}
        onAssignmentSaved={handleSaved}
      />
    </div>
  );
}
