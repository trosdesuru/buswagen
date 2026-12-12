"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DRIVER_STATUS_META,
  VEHICLE_STATUS_META,
  canWriteFleet,
  type DriverItem,
  type FleetTenantContext,
  type VehicleItem,
} from "@entities/fleet/model/fleetTypes";
import { useFleetOverview } from "@entities/fleet/model/useFleetOverview";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import type {
  OperationalRole,
  RoleDefinition,
  StoredDemoSession,
} from "@features/demo-shell/model/roleConfig";
import { DriverCreateForm } from "@features/fleet/ui/DriverCreateForm";
import { VehicleCreateForm } from "@features/fleet/ui/VehicleCreateForm";
import { cn } from "@shared/lib/cn";
import { Avatar, Badge, Button, Card, Skeleton } from "@shared/ui/atoms";
import { AppIcon } from "@shared/ui/atoms/AppIcon";
import {
  DataTableCard,
  type DataTableColumn,
  type SortDirection,
} from "@shared/ui/molecules/DataTableCard";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import "./fleet-board.css";

type ActiveFleetDrawer = "vehicle" | "driver" | null;
type VehicleSortKey = "fleet_code" | "plate_number" | "capacity" | "status";
type DriverSortKey = "employee_code" | "full_name" | "status";

const VEHICLE_COLUMNS: readonly DataTableColumn<VehicleSortKey>[] = [
  { id: "vehicle", label: "Vehículo", sortKey: "fleet_code" },
  { id: "plate", label: "Matrícula", sortKey: "plate_number" },
  { id: "depot", label: "Cochera" },
  { id: "capacity", label: "Plazas", sortKey: "capacity", align: "right" },
  { id: "status", label: "Estado", sortKey: "status" },
];

const DRIVER_COLUMNS: readonly DataTableColumn<DriverSortKey>[] = [
  { id: "driver", label: "Conductor/a", sortKey: "full_name" },
  { id: "license", label: "Permiso / CAP" },
  { id: "phone", label: "Teléfono" },
  { id: "status", label: "Estado", sortKey: "status" },
];

function compareVehicles(
  a: VehicleItem,
  b: VehicleItem,
  key: VehicleSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  if (key === "capacity") {
    return (a.capacity - b.capacity) * factor;
  }
  if (key === "status") {
    return (
      VEHICLE_STATUS_META[a.status].label.localeCompare(
        VEHICLE_STATUS_META[b.status].label,
        "es",
      ) * factor
    );
  }
  return a[key].localeCompare(b[key], "es") * factor;
}

function compareDrivers(
  a: DriverItem,
  b: DriverItem,
  key: DriverSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  if (key === "status") {
    return (
      DRIVER_STATUS_META[a.status].label.localeCompare(
        DRIVER_STATUS_META[b.status].label,
        "es",
      ) * factor
    );
  }
  return a[key].localeCompare(b[key], "es") * factor;
}

interface FleetForbiddenViewProps {
  readonly roleDefinition: RoleDefinition;
  readonly errorMessage: string | null;
  readonly onSelectRole: (role: OperationalRole) => void;
}

function FleetForbiddenView({
  roleDefinition,
  errorMessage,
  onSelectRole,
}: Readonly<FleetForbiddenViewProps>) {
  return (
    <div className="bw-fleet-board">
      <Card
        variant="default"
        padding="lg"
        as="section"
        className="bw-fleet-board__forbidden"
      >
        <div className="bw-fleet-board__badges">
          <Badge tone="danger" label="Acceso restringido · RBAC 403" />
          <Badge tone={roleDefinition.badgeTone} label={roleDefinition.label} />
        </div>

        <h1 className="bw-fleet-board__forbidden-title">
          Tu perfil actual no tiene acceso a los maestros de flota
        </h1>

        <p className="bw-fleet-board__forbidden-desc">
          {errorMessage ??
            "El servidor multi-tenant ha bloqueado la consulta porque este rol carece del permiso fleet:read."}
        </p>

        <div className="bw-fleet-board__actions">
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

interface FleetHeaderBarProps {
  readonly session: StoredDemoSession;
  readonly roleDefinition: RoleDefinition;
  readonly hasWriteAccess: boolean;
  readonly activeDrawer: ActiveFleetDrawer;
  readonly onToggleDrawer: (target: Exclude<ActiveFleetDrawer, null>) => void;
}

function FleetHeaderBar({
  session,
  roleDefinition,
  hasWriteAccess,
  activeDrawer,
  onToggleDrawer,
}: Readonly<FleetHeaderBarProps>) {
  return (
    <header className="bw-fleet-board__header">
      <div className="bw-fleet-board__header-copy">
        <div className="bw-fleet-board__badges">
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

        <h1 className="bw-fleet-board__title">
          Maestros de Flota y Conductores
        </h1>

        <p className="bw-fleet-board__subtitle">
          Inventario multi-empresa ({session.demoOrgSlug}) sincronizado con
          Torre de Control para asignación diaria de servicios.
        </p>
      </div>

      {hasWriteAccess ? (
        <div className="bw-fleet-board__actions">
          <Button
            variant={activeDrawer === "vehicle" ? "secondary" : "primary"}
            size="sm"
            onClick={() => onToggleDrawer("vehicle")}
          >
            <AppIcon name="plus" size={14} />
            <span>
              {activeDrawer === "vehicle" ? "Cerrar alta" : "Nuevo vehículo"}
            </span>
          </Button>
          <Button
            variant={activeDrawer === "driver" ? "secondary" : "primary"}
            size="sm"
            onClick={() => onToggleDrawer("driver")}
          >
            <AppIcon name="plus" size={14} />
            <span>
              {activeDrawer === "driver" ? "Cerrar alta" : "Nuevo conductor"}
            </span>
          </Button>
        </div>
      ) : null}
    </header>
  );
}

interface FleetKpiStripProps {
  readonly isLoading: boolean;
  readonly vehiclesCount: number;
  readonly maintenanceCount: number;
  readonly driversCount: number;
  readonly availableDriversCount: number;
}

function FleetKpiStrip({
  isLoading,
  vehiclesCount,
  maintenanceCount,
  driversCount,
  availableDriversCount,
}: Readonly<FleetKpiStripProps>) {
  return (
    <section
      className="bw-fleet-board__kpis"
      aria-label="Indicadores de flota y plantilla"
    >
      <Card variant="default" padding="md" className="bw-fleet-board__kpi-card">
        <span className="bw-fleet-board__kpi-label">
          Flota total registrada
        </span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-fleet-board__kpi-value">
            {vehiclesCount} buses
          </span>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-fleet-board__kpi-card">
        <span className="bw-fleet-board__kpi-label">
          Inmovilizados en taller
        </span>
        {isLoading ? (
          <Skeleton width="5rem" height="2rem" />
        ) : (
          <span
            className={cn(
              "bw-fleet-board__kpi-value",
              maintenanceCount > 0 && "bw-fleet-board__kpi-value--danger",
            )}
          >
            {maintenanceCount} unidades
          </span>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-fleet-board__kpi-card">
        <span className="bw-fleet-board__kpi-label">
          Plantilla de conducción
        </span>
        {isLoading ? (
          <Skeleton width="7rem" height="2rem" />
        ) : (
          <span className="bw-fleet-board__kpi-value">
            {driversCount} conductores
          </span>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-fleet-board__kpi-card">
        <span className="bw-fleet-board__kpi-label">
          Disponibles para turno
        </span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-fleet-board__kpi-value bw-fleet-board__kpi-value--accent">
            {availableDriversCount} libres
          </span>
        )}
      </Card>
    </section>
  );
}

interface VehiclesDataTableProps {
  readonly vehicles: readonly VehicleItem[];
  readonly isLoading: boolean;
}

function VehiclesDataTable({
  vehicles,
  isLoading,
}: Readonly<VehiclesDataTableProps>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<VehicleSortKey>("fleet_code");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  function handleSort(columnKey: VehicleSortKey): void {
    if (sortKey === columnKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(columnKey);
    setSortDirection("asc");
  }

  const visibleVehicles = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = normalized
      ? vehicles.filter((v) =>
          `${v.fleet_code} ${v.plate_number} ${v.model_name} ${v.depot_name}`
            .toLocaleLowerCase()
            .includes(normalized),
        )
      : vehicles;

    return [...filtered].sort((a, b) =>
      compareVehicles(a, b, sortKey, sortDirection),
    );
  }, [vehicles, query, sortKey, sortDirection]);

  return (
    <DataTableCard<VehicleSortKey>
      title="Vehículos de Flota"
      subtitle="Autocares registrados por cochera y estado operativo"
      titleBadge={
        <Badge tone="neutral" label={`${vehicles.length} unidades`} />
      }
      columns={VEHICLE_COLUMNS}
      sortKey={sortKey}
      sortDirection={sortDirection}
      onSort={handleSort}
      search={{
        label: "Buscar vehículos",
        placeholder: "Código, matrícula o modelo...",
        value: query,
        onChange: setQuery,
      }}
      isLoading={isLoading}
      isEmpty={visibleVehicles.length === 0}
      emptyMessage="No hay vehículos que coincidan con la búsqueda."
    >
      {visibleVehicles.map((vehicle) => {
        const meta = VEHICLE_STATUS_META[vehicle.status];
        return (
          <tr key={vehicle.id}>
            <td>
              <div className="bw-fleet-board__entity-cell">
                <Avatar kind="vehicle" />
                <span className="bw-fleet-board__cell-copy">
                  <span className="bw-fleet-board__cell-primary bw-fleet-board__num">
                    {vehicle.fleet_code}
                  </span>
                  <span className="bw-fleet-board__cell-meta">
                    {vehicle.model_name}
                  </span>
                </span>
              </div>
            </td>
            <td className="bw-fleet-board__cell-primary bw-fleet-board__num">
              {vehicle.plate_number}
            </td>
            <td>{vehicle.depot_name}</td>
            <td className="bw-data-table__cell--right bw-fleet-board__num">
              {vehicle.capacity}
            </td>
            <td>
              <Badge tone={meta.tone} label={meta.label} />
            </td>
          </tr>
        );
      })}
    </DataTableCard>
  );
}

function updateTableSort<T>(
  sortKey: T,
  columnKey: T,
  setSortKey: (nextKey: T) => void,
  setSortDirection: (
    nextDirection: SortDirection | ((previous: SortDirection) => SortDirection),
  ) => void,
): void {
  if (sortKey === columnKey) {
    setSortDirection((previous) => (previous === "asc" ? "desc" : "asc"));
    return;
  }
  setSortKey(columnKey);
  setSortDirection("asc");
}

interface DriversDataTableProps {
  readonly drivers: readonly DriverItem[];
  readonly isLoading: boolean;
}

function DriversDataTable({
  drivers,
  isLoading,
}: Readonly<DriversDataTableProps>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<DriverSortKey>("employee_code");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  function handleSort(columnKey: DriverSortKey): void {
    updateTableSort(sortKey, columnKey, setSortKey, setSortDirection);
  }

  const visibleDrivers = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = normalized
      ? drivers.filter((d) =>
          `${d.employee_code} ${d.full_name} ${d.license_number}`
            .toLocaleLowerCase()
            .includes(normalized),
        )
      : drivers;

    return [...filtered].sort((a, b) =>
      compareDrivers(a, b, sortKey, sortDirection),
    );
  }, [drivers, query, sortKey, sortDirection]);

  return (
    <DataTableCard<DriverSortKey>
      title="Plantilla de Conductores"
      subtitle="Personal habilitado con permiso D / CAP y disponibilidad"
      titleBadge={<Badge tone="neutral" label={`${drivers.length} activos`} />}
      columns={DRIVER_COLUMNS}
      sortKey={sortKey}
      sortDirection={sortDirection}
      onSort={handleSort}
      search={{
        label: "Buscar conductores",
        placeholder: "Nombre, legajo o permiso...",
        value: query,
        onChange: setQuery,
      }}
      isLoading={isLoading}
      isEmpty={visibleDrivers.length === 0}
      emptyMessage="No hay conductores que coincidan con la búsqueda."
    >
      {visibleDrivers.map((driver) => {
        const meta = DRIVER_STATUS_META[driver.status];
        return (
          <tr key={driver.id}>
            <td>
              <div className="bw-fleet-board__entity-cell">
                <Avatar kind="employee" />
                <span className="bw-fleet-board__cell-copy">
                  <span className="bw-fleet-board__cell-primary">
                    {driver.full_name}
                  </span>
                  <span className="bw-fleet-board__cell-meta">
                    {driver.employee_code}
                  </span>
                </span>
              </div>
            </td>
            <td className="bw-fleet-board__num">{driver.license_number}</td>
            <td className="bw-fleet-board__num">
              {driver.phone ?? "Sin teléfono"}
            </td>
            <td>
              <Badge tone={meta.tone} label={meta.label} />
            </td>
          </tr>
        );
      })}
    </DataTableCard>
  );
}

interface FleetCreateDrawerProps {
  readonly activeDrawer: Exclude<ActiveFleetDrawer, null>;
  readonly tenant: FleetTenantContext;
  readonly onVehicleCreated: (created: VehicleItem) => void;
  readonly onDriverCreated: (created: DriverItem) => void;
  readonly onClose: () => void;
}

function FleetCreateDrawer({
  activeDrawer,
  tenant,
  onVehicleCreated,
  onDriverCreated,
  onClose,
}: Readonly<FleetCreateDrawerProps>) {
  if (activeDrawer === "vehicle") {
    return (
      <SideDrawer
        title="Alta de Vehículo"
        subtitle={`Organización: ${tenant.orgSlug}`}
        leading={<AppIcon name="fleet" size={20} />}
        closeLabel="Cerrar alta de vehículo"
        onClose={onClose}
      >
        <VehicleCreateForm
          tenant={tenant}
          embedded
          onCreated={onVehicleCreated}
          onCancel={onClose}
        />
      </SideDrawer>
    );
  }

  return (
    <SideDrawer
      title="Alta de Conductor/a"
      subtitle={`Organización: ${tenant.orgSlug}`}
      leading={<AppIcon name="drivers" size={20} />}
      closeLabel="Cerrar alta de conductor"
      onClose={onClose}
    >
      <DriverCreateForm
        tenant={tenant}
        embedded
        onCreated={onDriverCreated}
        onCancel={onClose}
      />
    </SideDrawer>
  );
}

export function FleetBoard() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();
  const [activeDrawer, setActiveDrawer] = useState<ActiveFleetDrawer>(null);

  const tenant = useMemo<FleetTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const {
    overview,
    isLoading,
    errorStatus,
    errorMessage,
    reload,
    appendVehicle,
    appendDriver,
  } = useFleetOverview(tenant);

  const hasWriteAccess = canWriteFleet(activeRole);

  useEffect(() => {
    if (!hasWriteAccess) {
      setActiveDrawer(null);
    }
  }, [hasWriteAccess]);

  if (errorStatus === 403) {
    return (
      <FleetForbiddenView
        roleDefinition={roleDefinition}
        errorMessage={errorMessage}
        onSelectRole={setActiveRole}
      />
    );
  }

  const vehicles = overview?.vehicles ?? [];
  const drivers = overview?.drivers ?? [];
  const maintenanceCount = vehicles.filter(
    (v) => v.status === "maintenance",
  ).length;
  const availableDriversCount = drivers.filter(
    (d) => d.status === "available",
  ).length;
  const showReadOnlyNotice = !hasWriteAccess && !isLoading && !errorMessage;

  function handleToggleDrawer(target: Exclude<ActiveFleetDrawer, null>): void {
    setActiveDrawer((prev) => (prev === target ? null : target));
  }

  return (
    <div className="bw-fleet-board">
      <FleetHeaderBar
        session={session}
        roleDefinition={roleDefinition}
        hasWriteAccess={hasWriteAccess}
        activeDrawer={activeDrawer}
        onToggleDrawer={handleToggleDrawer}
      />

      {showReadOnlyNotice ? (
        <output className="bw-fleet-board__notice">
          <p className="bw-fleet-board__notice-text">
            Estás visualizando la flota en modo{" "}
            <strong>solo lectura ({roleDefinition.label})</strong>. Para dar de
            alta autocares o conductores, cambia al perfil de{" "}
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
        <div className="bw-fleet-board__error-banner" role="alert">
          <span>{errorMessage}</span>
          <Button variant="ghost" size="sm" onClick={() => void reload()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      <FleetKpiStrip
        isLoading={isLoading}
        vehiclesCount={vehicles.length}
        maintenanceCount={maintenanceCount}
        driversCount={drivers.length}
        availableDriversCount={availableDriversCount}
      />

      <div
        className={cn(
          "bw-fleet-board__workspace",
          activeDrawer !== null && "bw-fleet-board__workspace--with-drawer",
        )}
      >
        <section
          className="bw-fleet-board__tables"
          aria-label="Listados maestros de vehículos y conductores"
        >
          <VehiclesDataTable vehicles={vehicles} isLoading={isLoading} />
          <DriversDataTable drivers={drivers} isLoading={isLoading} />
        </section>

        {activeDrawer !== null ? (
          <FleetCreateDrawer
            activeDrawer={activeDrawer}
            tenant={tenant}
            onVehicleCreated={(created) => {
              appendVehicle(created);
              setActiveDrawer(null);
            }}
            onDriverCreated={(created) => {
              appendDriver(created);
              setActiveDrawer(null);
            }}
            onClose={() => setActiveDrawer(null)}
          />
        ) : null}
      </div>
    </div>
  );
}
