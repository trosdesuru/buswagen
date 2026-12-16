"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  EXPEDITION_STATUS_META,
  type DailyExpeditionItem,
  type DispatchTenantContext,
  type ExpeditionStatus,
} from "@entities/dispatch/model/dispatchTypes";
import type { DriverItem, VehicleItem } from "@entities/fleet/model/fleetTypes";
import type {
  DispatchExpeditionRow,
  DispatchExpeditionsViewModel,
} from "@features/dispatch/model/dispatchAdapter";
import { DispatchScheduleBar } from "@features/dispatch/ui/DispatchScheduleBar";
import { ExpeditionAssignForm } from "@features/dispatch/ui/ExpeditionAssignForm";
import { cn } from "@shared/lib/cn";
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
import {
  DispatchApiError,
  downloadExpeditionPdfDocument,
  triggerBrowserPdfDownload,
  type ExpeditionPdfDocumentKind,
} from "@entities/dispatch/api/dispatchApi";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import "./dispatch-board.css";

type ExpeditionSortKey = "serviceCode" | "plannedStartIso" | "statusLabel";
type ExpeditionStatusFilter = "all" | ExpeditionStatus;

const EXPEDITION_COLUMNS: readonly DataTableColumn<ExpeditionSortKey>[] = [
  { id: "service", label: "Servicio / Línea", sortKey: "serviceCode" },
  { id: "schedule", label: "Franja horaria", sortKey: "plannedStartIso" },
  { id: "status", label: "Estado", sortKey: "statusLabel" },
  { id: "vehicle", label: "Vehículo" },
  { id: "driver", label: "Conductor/a" },
  { id: "actions", label: "Acciones", align: "right" },
];

interface StatusFilterPillConfig {
  readonly id: ExpeditionStatusFilter;
  readonly label: string;
}

const STATUS_FILTER_PILLS: readonly StatusFilterPillConfig[] = [
  { id: "all", label: "Todas" },
  { id: "unassigned", label: "Sin asignar" },
  { id: "in_progress", label: "En ruta" },
  { id: "scheduled", label: "Programadas" },
  { id: "incident", label: "Incidencias" },
];

function compareExpeditionRows(
  a: DispatchExpeditionRow,
  b: DispatchExpeditionRow,
  key: ExpeditionSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  return a[key].localeCompare(b[key], "es") * factor;
}

function getFilterCount(
  filterId: ExpeditionStatusFilter,
  viewModel: DispatchExpeditionsViewModel | null,
): number {
  if (!viewModel) {
    return 0;
  }
  if (filterId === "all") {
    return viewModel.totalExpeditionsCount;
  }
  if (filterId === "unassigned") {
    return viewModel.unassignedCount;
  }
  if (filterId === "in_progress") {
    return viewModel.inProgressCount;
  }
  if (filterId === "scheduled") {
    return viewModel.scheduledCount;
  }
  if (filterId === "incident") {
    return viewModel.incidentCount;
  }
  return 0;
}

function getRowActionLabel(
  row: DispatchExpeditionRow,
  canPlan: boolean,
): string {
  if (!canPlan) {
    return "Detalle";
  }
  return row.isUnassigned ? "Asignar" : "Editar";
}

interface DispatchKpiStripProps {
  readonly isLoading: boolean;
  readonly viewModel: DispatchExpeditionsViewModel | null;
}

function DispatchKpiStrip({
  isLoading,
  viewModel,
}: Readonly<DispatchKpiStripProps>) {
  const inProgressCount = viewModel?.inProgressCount ?? 0;
  const scheduledCount = viewModel?.scheduledCount ?? 0;
  const unassignedCount = viewModel?.unassignedCount ?? 0;
  const incidentCount = viewModel?.incidentCount ?? 0;
  const availableDrivers = viewModel?.availableDriversCount ?? 0;
  const reserveVehicles = viewModel?.reserveVehiclesCount ?? 0;
  const activeVehicles = viewModel?.activeVehiclesCount ?? 0;
  const totalVehicles = viewModel?.totalVehiclesCount ?? 0;

  return (
    <section
      className="bw-dispatch-board__kpis"
      aria-label="Indicadores operativos de la jornada"
    >
      <Card
        variant="default"
        padding="md"
        className="bw-dispatch-board__kpi-card"
      >
        <span className="bw-dispatch-board__kpi-label">
          Expediciones en ruta
        </span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <>
            <span className="bw-dispatch-board__kpi-value bw-dispatch-board__kpi-value--accent">
              {inProgressCount} activas
            </span>
            <span className="bw-dispatch-board__kpi-meta">
              {scheduledCount} programadas en turno
            </span>
          </>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-dispatch-board__kpi-card"
      >
        <span className="bw-dispatch-board__kpi-label">
          Pendientes de asignar
        </span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <>
            <span
              className={cn(
                "bw-dispatch-board__kpi-value",
                unassignedCount > 0 && "bw-dispatch-board__kpi-value--warning",
              )}
            >
              {unassignedCount} servicios
            </span>
            <span className="bw-dispatch-board__kpi-meta">
              {unassignedCount === 0
                ? "Toda la jornada cubierta"
                : "Requieren bus y conductor"}
            </span>
          </>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-dispatch-board__kpi-card"
      >
        <span className="bw-dispatch-board__kpi-label">
          Incidencias en pista
        </span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <>
            <span
              className={cn(
                "bw-dispatch-board__kpi-value",
                incidentCount > 0 && "bw-dispatch-board__kpi-value--danger",
              )}
            >
              {incidentCount} alertas
            </span>
            <span className="bw-dispatch-board__kpi-meta">
              {incidentCount === 0
                ? "Sin incidencias abiertas"
                : "Relevo en caliente disponible"}
            </span>
          </>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-dispatch-board__kpi-card"
      >
        <span className="bw-dispatch-board__kpi-label">Reserva operativa</span>
        {isLoading ? (
          <Skeleton width="7rem" height="2rem" />
        ) : (
          <>
            <span className="bw-dispatch-board__kpi-value">
              {availableDrivers} cond. · {reserveVehicles} buses
            </span>
            <span className="bw-dispatch-board__kpi-meta">
              {activeVehicles}/{totalVehicles} vehículos operativos
            </span>
          </>
        )}
      </Card>
    </section>
  );
}

interface ExpeditionTableRowProps {
  readonly row: DispatchExpeditionRow;
  readonly isSelected: boolean;
  readonly canPlan: boolean;
  readonly onSelect: (expeditionId: string) => void;
}

function ExpeditionTableRow({
  row,
  isSelected,
  canPlan,
  onSelect,
}: Readonly<ExpeditionTableRowProps>) {
  function handleSelect(): void {
    onSelect(row.id);
  }

  return (
    <tr aria-selected={isSelected || undefined}>
      <td>
        <div className="bw-dispatch-board__service-cell">
          <span className="bw-dispatch-board__service-code">
            {row.serviceCode}
          </span>
          <span className="bw-dispatch-board__cell-copy">
            <Button
              variant="ghost"
              size="xs"
              className="bw-dispatch-board__service-btn"
              onClick={handleSelect}
            >
              {row.lineCode} · {row.lineName}
            </Button>
            <span className="bw-dispatch-board__cell-meta">
              {row.routeSummary} · {row.defaultDepot}
            </span>
          </span>
        </div>
      </td>

      <td>
        <span className="bw-dispatch-board__cell-copy">
          <span className="bw-dispatch-board__cell-primary">
            {row.scheduleWindow}
          </span>
          <span className="bw-dispatch-board__cell-meta">
            {row.durationLabel}
          </span>
        </span>
      </td>

      <td>
        <Badge tone={row.statusTone} label={row.statusLabel} />
      </td>

      <td>
        <div className="bw-dispatch-board__resource-cell">
          <Avatar kind="vehicle" />
          <span className="bw-dispatch-board__cell-copy">
            <span
              className={cn(
                "bw-dispatch-board__cell-primary",
                !row.hasVehicle && "bw-dispatch-board__cell-primary--muted",
              )}
            >
              {row.vehicleLabel}
            </span>
            {row.vehicleMeta ? (
              <span className="bw-dispatch-board__cell-meta">
                {row.vehicleMeta}
              </span>
            ) : null}
          </span>
        </div>
      </td>

      <td>
        <div className="bw-dispatch-board__resource-cell">
          <Avatar kind="employee" />
          <span className="bw-dispatch-board__cell-copy">
            <span
              className={cn(
                "bw-dispatch-board__cell-primary",
                !row.hasDriver && "bw-dispatch-board__cell-primary--muted",
              )}
            >
              {row.driverLabel}
            </span>
            {row.driverMeta ? (
              <span className="bw-dispatch-board__cell-meta">
                {row.driverMeta}
              </span>
            ) : null}
          </span>
        </div>
      </td>

      <td className="bw-data-table__cell--right">
        <div className="bw-dispatch-board__row-actions">
          {row.isIncident ? (
            <Link
              href={`/incidents?expeditionId=${encodeURIComponent(row.id)}`}
              className="bw-button bw-button--danger bw-button--xs"
            >
              <AppIcon name="alert" size={13} />
              <span>Relevar</span>
            </Link>
          ) : null}

          <Button
            variant={row.isUnassigned && canPlan ? "primary" : "secondary"}
            size="xs"
            onClick={handleSelect}
          >
            {getRowActionLabel(row, canPlan)}
          </Button>
        </div>
      </td>
    </tr>
  );
}

interface ExpeditionSideDrawerProps {
  readonly tenant: DispatchTenantContext;
  readonly expedition: DailyExpeditionItem;
  readonly canPlan: boolean;
  readonly vehicles: readonly VehicleItem[];
  readonly drivers: readonly DriverItem[];
  readonly onClose: () => void;
  readonly onSaved: (updated: DailyExpeditionItem) => void;
}

function ExpeditionSideDrawer({
  tenant,
  expedition,
  canPlan,
  vehicles,
  drivers,
  onClose,
  onSaved,
}: Readonly<ExpeditionSideDrawerProps>) {
  const statusMeta = EXPEDITION_STATUS_META[expedition.status];
  const [downloadingKind, setDownloadingKind] =
    useState<ExpeditionPdfDocumentKind | null>(null);
  const [pdfErrorMessage, setPdfErrorMessage] = useState<string | null>(null);

  async function handleDownloadPdf(
    kind: ExpeditionPdfDocumentKind,
  ): Promise<void> {
    setDownloadingKind(kind);
    setPdfErrorMessage(null);
    try {
      const doc = await downloadExpeditionPdfDocument(
        tenant,
        expedition.id,
        kind,
        expedition.service_code,
      );
      triggerBrowserPdfDownload(doc.blob, doc.filename);
    } catch (error: unknown) {
      setPdfErrorMessage(
        error instanceof DispatchApiError
          ? error.message
          : "No se pudo descargar el documento PDF.",
      );
    } finally {
      setDownloadingKind(null);
    }
  }

  return (
    <SideDrawer
      title={`${expedition.service_code} · ${expedition.line.line_code}`}
      subtitle={expedition.line.name}
      leading={<AppIcon name="services" size={20} />}
      closeLabel="Cerrar panel de expedición"
      onClose={onClose}
    >
      {expedition.status === "incident" ? (
        <output className="bw-dispatch-drawer__incident-box">
          <span className="bw-dispatch-drawer__incident-box-title">
            <AppIcon name="alert" size={15} />
            <span>Expedición con incidencia activa en pista</span>
          </span>
          <p>
            Para ejecutar un relevo en caliente y registrar trazabilidad de
            avería o ausencia, abre esta expedición en la Consola de
            Incidencias.
          </p>
          <div>
            <Link
              href={`/incidents?expeditionId=${encodeURIComponent(expedition.id)}`}
              className="bw-button bw-button--danger bw-button--xs"
            >
              Abrir consola de relevo
            </Link>
          </div>
        </output>
      ) : null}

      <dl className="bw-dispatch-drawer__meta-list">
        <div className="bw-dispatch-drawer__meta-row">
          <dt>Recorrido</dt>
          <dd>
            {expedition.line.origin} → {expedition.line.destination}
          </dd>
        </div>
        <div className="bw-dispatch-drawer__meta-row">
          <dt>Cochera base</dt>
          <dd>{expedition.line.default_depot}</dd>
        </div>
        <div className="bw-dispatch-drawer__meta-row">
          <dt>Distancia estimada</dt>
          <dd>{expedition.line.estimated_km.toFixed(1)} km</dd>
        </div>
        <div className="bw-dispatch-drawer__meta-row">
          <dt>Estado actual</dt>
          <dd>
            <Badge tone={statusMeta.tone} label={statusMeta.label} />
          </dd>
        </div>
      </dl>

      <div className="bw-dispatch-assign-form__summary">
        <div className="bw-dispatch-assign-form__summary-head">
          <span className="bw-dispatch-assign-form__summary-route">
            Puente PDF Dual (Cabina y Pasaje)
          </span>
          <Badge tone="neutral" label="RGPD efímero" />
        </div>
        <p className="bw-dispatch-assign-form__summary-meta">
          Descarga directa en memoria para cabina (con QR de picaje RRHH) o
          control de pasaje autorizado.
        </p>
        <div className="bw-dispatch-board__row-actions">
          <Button
            variant="secondary"
            size="xs"
            isLoading={downloadingKind === "service-sheet"}
            disabled={downloadingKind !== null}
            onClick={() => void handleDownloadPdf("service-sheet")}
          >
            <AppIcon name="download" size={13} />
            <span>Hoja Servicio (QR)</span>
          </Button>

          <Button
            variant="secondary"
            size="xs"
            isLoading={downloadingKind === "passenger-manifest"}
            disabled={downloadingKind !== null}
            onClick={() => void handleDownloadPdf("passenger-manifest")}
          >
            <AppIcon name="download" size={13} />
            <span>Hoja de Pasaje</span>
          </Button>
        </div>
        {pdfErrorMessage ? (
          <p className="bw-dispatch-assign-form__alert" role="alert">
            {pdfErrorMessage}
          </p>
        ) : null}
      </div>

      {canPlan ? (
        <ExpeditionAssignForm
          key={expedition.id}
          tenant={tenant}
          expedition={expedition}
          vehicles={vehicles}
          drivers={drivers}
          onSaved={onSaved}
          onCancel={onClose}
        />
      ) : (
        <dl className="bw-dispatch-drawer__meta-list">
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Vehículo asignado</dt>
            <dd>
              {expedition.vehicle
                ? `${expedition.vehicle.fleet_code} · ${expedition.vehicle.plate_number}`
                : "Sin asignar"}
            </dd>
          </div>
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Conductor asignado</dt>
            <dd>
              {expedition.driver ? expedition.driver.full_name : "Sin asignar"}
            </dd>
          </div>
          {expedition.notes ? (
            <div className="bw-dispatch-drawer__meta-row">
              <dt>Notas</dt>
              <dd>{expedition.notes}</dd>
            </div>
          ) : null}
        </dl>
      )}
    </SideDrawer>
  );
}
export interface DispatchBoardProps {
  readonly tenant: DispatchTenantContext;
  readonly organizationName: string;
  readonly canPlan: boolean;
  readonly serviceDate: string;
  readonly isCustomDate: boolean;
  readonly viewModel: DispatchExpeditionsViewModel | null;
  readonly vehicles: readonly VehicleItem[];
  readonly drivers: readonly DriverItem[];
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
  organizationName,
  canPlan,
  serviceDate,
  isCustomDate,
  viewModel,
  vehicles,
  drivers,
  isLoading,
  errorMessage,
  isForbidden,
  onServiceDateChange,
  onRetry,
  onBoardChanged,
  onSwitchToTrafficRole,
}: Readonly<DispatchBoardProps>) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<ExpeditionStatusFilter>("all");
  const [sortKey, setSortKey] = useState<ExpeditionSortKey>("plannedStartIso");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [selectedExpeditionId, setSelectedExpeditionId] = useState<
    string | null
  >(null);

  function handleSort(columnKey: ExpeditionSortKey): void {
    if (sortKey === columnKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(columnKey);
    setSortDirection("asc");
  }

  const visibleRows = useMemo(() => {
    const rows = viewModel?.expeditions ?? [];
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const byStatus = rows.filter((row) => {
      if (statusFilter === "all") {
        return true;
      }
      if (statusFilter === "unassigned") {
        return row.isUnassigned;
      }
      return row.status === statusFilter;
    });

    const filtered = normalizedQuery
      ? byStatus.filter((row) =>
          `${row.serviceCode} ${row.lineCode} ${row.lineName} ${row.vehicleLabel} ${row.driverLabel}`
            .toLocaleLowerCase()
            .includes(normalizedQuery),
        )
      : byStatus;

    return [...filtered].sort((a, b) =>
      compareExpeditionRows(a, b, sortKey, sortDirection),
    );
  }, [viewModel, query, statusFilter, sortKey, sortDirection]);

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

  const selectedExpedition = selectedExpeditionId
    ? viewModel?.expeditionsById[selectedExpeditionId]
    : undefined;

  const incidentCount = viewModel?.incidentCount ?? 0;

  function handleDateChange(nextDate: string | undefined): void {
    setSelectedExpeditionId(null);
    onServiceDateChange(nextDate);
  }

  function handleSaved(): void {
    setSelectedExpeditionId(null);
    onBoardChanged();
  }

  return (
    <div className="bw-dispatch-board">
      <header className="bw-dispatch-board__header">
        <div className="bw-dispatch-board__header-copy">
          <h1 className="bw-dispatch-board__title">
            Torre de Control · {organizationName}
          </h1>

          <p className="bw-dispatch-board__subtitle">
            Supervisión de expediciones en tiempo real, asignación de flota y
            conducción y control de incidencias en pista.
          </p>
        </div>

        <div className="bw-dispatch-board__header-actions">
          <Link
            href="/services"
            className="bw-button bw-button--secondary bw-button--sm"
          >
            <AppIcon name="services" size={14} />
            <span>Catálogo de líneas</span>
          </Link>

          <Link
            href="/incidents"
            className={cn(
              "bw-button bw-button--sm",
              incidentCount > 0 ? "bw-button--danger" : "bw-button--secondary",
            )}
          >
            <AppIcon name="alert" size={14} />
            <span>
              {incidentCount > 0
                ? `Incidencias (${incidentCount})`
                : "Consola de Incidencias"}
            </span>
          </Link>
        </div>
      </header>

      <DispatchScheduleBar
        tenant={tenant}
        serviceDate={serviceDate}
        isCustomDate={isCustomDate}
        isLoading={isLoading}
        canPlan={canPlan}
        onServiceDateChange={handleDateChange}
        onExpeditionsGenerated={onBoardChanged}
      />

      <DispatchKpiStrip isLoading={isLoading} viewModel={viewModel} />

      {!isLoading && incidentCount > 0 ? (
        <div className="bw-dispatch-board__incident-banner" role="status">
          <div className="bw-dispatch-board__incident-banner-copy">
            <AppIcon name="alert" size={18} />
            <span>
              Hay{" "}
              <strong>
                {incidentCount === 1
                  ? "1 expedición con incidencia activa"
                  : `${incidentCount} expediciones con incidencias activas`}
              </strong>{" "}
              en esta jornada operativa.
            </span>
          </div>

          <Link
            href="/incidents"
            className="bw-button bw-button--danger bw-button--xs"
          >
            Gestionar relevos en /incidents
          </Link>
        </div>
      ) : null}

      <div
        className="bw-dispatch-board__filters"
        role="group"
        aria-label="Filtrar expediciones por estado"
      >
        <AppIcon
          name="filter"
          size={15}
          className="bw-dispatch-board__filter-icon"
        />
        {STATUS_FILTER_PILLS.map((pill) => {
          const isActive = statusFilter === pill.id;
          const count = getFilterCount(pill.id, viewModel);
          return (
            <Button
              key={pill.id}
              variant={isActive ? "primary" : "ghost"}
              size="xs"
              aria-pressed={isActive}
              onClick={() => setStatusFilter(pill.id)}
            >
              {pill.label} ({count})
            </Button>
          );
        })}
      </div>

      <DataTableCard<ExpeditionSortKey>
        title="Expediciones de la jornada"
        subtitle={
          viewModel?.subtitle ?? "Cargando expediciones desde PostgreSQL..."
        }
        titleBadge={
          <Badge
            tone="neutral"
            label={`${viewModel?.totalExpeditionsCount ?? 0} servicios`}
          />
        }
        ariaLabel="Expediciones operativas de la jornada"
        columns={EXPEDITION_COLUMNS}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onSort={handleSort}
        search={{
          label: "Buscar expediciones",
          placeholder: "Servicio, línea, vehículo o conductor...",
          value: query,
          onChange: setQuery,
        }}
        isLoading={isLoading}
        isEmpty={visibleRows.length === 0}
        emptyMessage="No hay expediciones que coincidan con los filtros seleccionados."
      >
        {visibleRows.map((row) => (
          <ExpeditionTableRow
            key={row.id}
            row={row}
            isSelected={row.id === selectedExpeditionId}
            canPlan={canPlan}
            onSelect={setSelectedExpeditionId}
          />
        ))}
      </DataTableCard>

      {selectedExpedition ? (
        <ExpeditionSideDrawer
          tenant={tenant}
          expedition={selectedExpedition}
          canPlan={canPlan}
          vehicles={vehicles}
          drivers={drivers}
          onClose={() => setSelectedExpeditionId(null)}
          onSaved={handleSaved}
        />
      ) : null}
    </div>
  );
}
