"use client";

import { useMemo, useState } from "react";
import type {
  DispatchDriverDetails,
  DispatchDriverRow,
} from "@features/dispatch/model/dispatchAdapter";
import { cn } from "@shared/lib/cn";
import { Avatar, Badge, Button, Card } from "@shared/ui/atoms";
import {
  DataTableCard,
  type DataTableColumn,
  type SortDirection,
} from "@shared/ui/molecules/DataTableCard";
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

export interface DispatchBoardProps {
  readonly subtitle: string;
  readonly driversCount: number;
  readonly rows: readonly DispatchDriverRow[];
  readonly detailsByDriverId: Readonly<Record<string, DispatchDriverDetails>>;
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly isForbidden: boolean;
  readonly onRetry: () => void;
  readonly onSwitchToTrafficRole: () => void;
}

export function DispatchBoard({
  subtitle,
  driversCount,
  rows,
  detailsByDriverId,
  isLoading,
  errorMessage,
  isForbidden,
  onRetry,
  onSwitchToTrafficRole,
}: Readonly<DispatchBoardProps>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<DispatchSortKey>("fullName");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);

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

  const showDrawer = drawerOpen && Boolean(selectedDriver);

  function handleSelectDriver(rowKey: string): void {
    setSelectedDriverId(rowKey);
    setDrawerOpen(true);
  }

  return (
    <div
      className={cn(
        "bw-dispatch-board",
        showDrawer && "bw-dispatch-board--with-drawer",
      )}
    >
      <div className="bw-dispatch-board__primary">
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
            !drawerOpen && selectedDriver ? (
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

      {showDrawer && selectedDriver ? (
        <DriverDetailsDrawer
          driver={selectedDriver}
          onClose={() => setDrawerOpen(false)}
        />
      ) : null}
    </div>
  );
}
