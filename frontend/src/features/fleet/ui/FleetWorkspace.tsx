"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import type {
  OperationalRole,
  RoleDefinition,
} from "@features/demo-shell/model/roleConfig";
import { Badge, Button, Card, Skeleton } from "@shared/ui/atoms";
import {
  FleetApiError,
  fetchFleetOverview,
  type TenantRequestHeaders,
} from "../api/fleetApi";
import {
  DRIVER_STATUS_META,
  VEHICLE_STATUS_META,
  canWriteFleet,
  type DriverItem,
  type FleetOverviewData,
  type VehicleItem,
} from "../model/fleetTypes";
import { DriverCreateForm } from "./DriverCreateForm";
import { VehicleCreateForm } from "./VehicleCreateForm";
import "./fleet.css";

interface FleetOverviewState {
  readonly overview: FleetOverviewData | null;
  readonly isLoading: boolean;
  readonly errorStatus: number | null;
  readonly errorMessage: string | null;
}

function useFleetOverview(tenant: TenantRequestHeaders) {
  const [state, setState] = useState<FleetOverviewState>({
    overview: null,
    isLoading: true,
    errorStatus: null,
    errorMessage: null,
  });

  const loadOverview = useCallback(
    async (signal?: AbortSignal) => {
      setState((prev) => ({
        ...prev,
        isLoading: true,
        errorStatus: null,
        errorMessage: null,
      }));

      try {
        const data = await fetchFleetOverview(tenant, signal);
        setState({
          overview: data,
          isLoading: false,
          errorStatus: null,
          errorMessage: null,
        });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const isApiError = error instanceof FleetApiError;
        setState({
          overview: null,
          isLoading: false,
          errorStatus: isApiError ? error.status : null,
          errorMessage: isApiError
            ? error.message
            : "No se pudo conectar con el servidor de flota. Verifica que el backend esté activo.",
        });
      }
    },
    [tenant],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  const appendVehicle = useCallback((created: VehicleItem) => {
    setState((prev) => {
      if (!prev.overview) {
        return prev;
      }
      const nextVehicles = [...prev.overview.vehicles, created].sort((a, b) =>
        a.fleet_code.localeCompare(b.fleet_code),
      );
      return {
        ...prev,
        overview: { ...prev.overview, vehicles: nextVehicles },
      };
    });
  }, []);

  const appendDriver = useCallback((created: DriverItem) => {
    setState((prev) => {
      if (!prev.overview) {
        return prev;
      }
      const nextDrivers = [...prev.overview.drivers, created].sort((a, b) =>
        a.employee_code.localeCompare(b.employee_code),
      );
      return {
        ...prev,
        overview: { ...prev.overview, drivers: nextDrivers },
      };
    });
  }, []);

  return {
    ...state,
    reload: loadOverview,
    appendVehicle,
    appendDriver,
  };
}

interface FleetForbiddenCardProps {
  readonly roleDefinition: RoleDefinition;
  readonly errorMessage: string | null;
  readonly onSelectRole: (role: OperationalRole) => void;
}

function FleetForbiddenCard({
  roleDefinition,
  errorMessage,
  onSelectRole,
}: FleetForbiddenCardProps) {
  return (
    <div className="bw-fleet">
      <Card
        variant="default"
        padding="lg"
        as="section"
        className="bw-fleet__forbidden"
      >
        <div className="bw-fleet__badges">
          <Badge tone="danger" label="Acceso restringido · RBAC 403" />
          <Badge tone={roleDefinition.badgeTone} label={roleDefinition.label} />
        </div>

        <h1 className="bw-fleet__forbidden-title">
          Tu perfil actual no tiene acceso a los maestros de flota
        </h1>

        <p className="bw-fleet__forbidden-desc">
          {errorMessage ??
            "El servidor multi-tenant ha bloqueado la consulta porque este rol carece del permiso fleet:read."}
        </p>

        <div className="bw-fleet__header-actions">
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

interface FleetKpiSectionProps {
  readonly isLoading: boolean;
  readonly vehiclesCount: number;
  readonly maintenanceCount: number;
  readonly driversCount: number;
  readonly availableDriversCount: number;
}

function FleetKpiSection({
  isLoading,
  vehiclesCount,
  maintenanceCount,
  driversCount,
  availableDriversCount,
}: FleetKpiSectionProps) {
  const maintenanceClassName =
    maintenanceCount > 0
      ? "bw-fleet__kpi-value bw-fleet__kpi-value--danger"
      : "bw-fleet__kpi-value";

  return (
    <section
      className="bw-fleet__kpis"
      aria-label="Indicadores de flota y plantilla"
    >
      <Card variant="default" padding="md" className="bw-fleet__kpi-card">
        <span className="bw-fleet__kpi-label">Flota total registrada</span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-fleet__kpi-value">{vehiclesCount} buses</span>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-fleet__kpi-card">
        <span className="bw-fleet__kpi-label">Inmovilizados en taller</span>
        {isLoading ? (
          <Skeleton width="5rem" height="2rem" />
        ) : (
          <span className={maintenanceClassName}>
            {maintenanceCount} unidades
          </span>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-fleet__kpi-card">
        <span className="bw-fleet__kpi-label">Plantilla de conducción</span>
        {isLoading ? (
          <Skeleton width="7rem" height="2rem" />
        ) : (
          <span className="bw-fleet__kpi-value">
            {driversCount} conductores
          </span>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-fleet__kpi-card">
        <span className="bw-fleet__kpi-label">Disponibles para turno</span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-fleet__kpi-value bw-fleet__kpi-value--accent">
            {availableDriversCount} libres
          </span>
        )}
      </Card>
    </section>
  );
}

interface VehiclesTableCardProps {
  readonly isLoading: boolean;
  readonly vehicles: readonly VehicleItem[];
}

function VehiclesTableCard({ isLoading, vehicles }: VehiclesTableCardProps) {
  return (
    <Card
      variant="default"
      padding="lg"
      as="article"
      className="bw-fleet-panel"
    >
      <div className="bw-fleet-panel__head">
        <h2 className="bw-fleet-panel__title">Vehículos de Flota</h2>
        <Badge tone="neutral" label={`${vehicles.length} unidades`} />
      </div>

      {isLoading ? (
        <div className="bw-fleet__skeleton-list">
          <Skeleton height="2.75rem" />
          <Skeleton height="2.75rem" />
          <Skeleton height="2.75rem" />
        </div>
      ) : (
        <div className="bw-fleet-table-wrap">
          <table className="bw-fleet-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Matrícula y Modelo</th>
                <th>Cochera</th>
                <th>Plazas</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => {
                const meta = VEHICLE_STATUS_META[vehicle.status];
                return (
                  <tr key={vehicle.id}>
                    <td className="bw-fleet-table__primary bw-fleet-table__num">
                      {vehicle.fleet_code}
                    </td>
                    <td>
                      <span className="bw-fleet-table__primary bw-fleet-table__num">
                        {vehicle.plate_number}
                      </span>
                      <span className="bw-fleet-table__sub">
                        {vehicle.model_name}
                      </span>
                    </td>
                    <td>{vehicle.depot_name}</td>
                    <td className="bw-fleet-table__num">{vehicle.capacity}</td>
                    <td>
                      <Badge tone={meta.tone} label={meta.label} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

interface DriversTableCardProps {
  readonly isLoading: boolean;
  readonly drivers: readonly DriverItem[];
}

function DriversTableCard({ isLoading, drivers }: DriversTableCardProps) {
  return (
    <Card
      variant="default"
      padding="lg"
      as="article"
      className="bw-fleet-panel"
    >
      <div className="bw-fleet-panel__head">
        <h2 className="bw-fleet-panel__title">Plantilla de Conductores</h2>
        <Badge tone="neutral" label={`${drivers.length} activos`} />
      </div>

      {isLoading ? (
        <div className="bw-fleet__skeleton-list">
          <Skeleton height="2.75rem" />
          <Skeleton height="2.75rem" />
          <Skeleton height="2.75rem" />
        </div>
      ) : (
        <div className="bw-fleet-table-wrap">
          <table className="bw-fleet-table">
            <thead>
              <tr>
                <th>Legajo</th>
                <th>Conductor/a</th>
                <th>Permiso / CAP</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((driver) => {
                const meta = DRIVER_STATUS_META[driver.status];
                return (
                  <tr key={driver.id}>
                    <td className="bw-fleet-table__primary bw-fleet-table__num">
                      {driver.employee_code}
                    </td>
                    <td>
                      <span className="bw-fleet-table__primary">
                        {driver.full_name}
                      </span>
                      <span className="bw-fleet-table__sub bw-fleet-table__num">
                        {driver.phone ?? "Sin teléfono asignado"}
                      </span>
                    </td>
                    <td className="bw-fleet-table__num">
                      {driver.license_number}
                    </td>
                    <td>
                      <Badge tone={meta.tone} label={meta.label} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

interface FleetWorkspaceHeaderProps {
  readonly session: ReturnType<typeof useDemoSession>["session"];
  readonly roleDefinition: RoleDefinition;
  readonly hasWriteAccess: boolean;
  readonly showVehicleForm: boolean;
  readonly showDriverForm: boolean;
  readonly onToggleVehicleForm: () => void;
  readonly onToggleDriverForm: () => void;
}

function FleetWorkspaceHeader({
  session,
  roleDefinition,
  hasWriteAccess,
  showVehicleForm,
  showDriverForm,
  onToggleVehicleForm,
  onToggleDriverForm,
}: FleetWorkspaceHeaderProps) {
  return (
    <header className="bw-fleet__header">
      <div className="bw-fleet__header-copy">
        <div className="bw-fleet__badges">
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

        <h1 className="bw-fleet__title">Maestros de Flota y Conductores</h1>

        <p className="bw-fleet__subtitle">
          Inventario aislado por empresa ({session.demoOrgSlug}) con estado
          operativo en tiempo real para la planificación de líneas regulares.
        </p>
      </div>

      {hasWriteAccess ? (
        <div className="bw-fleet__header-actions">
          <Button
            variant={showVehicleForm ? "secondary" : "primary"}
            size="sm"
            onClick={onToggleVehicleForm}
          >
            {showVehicleForm ? "Cerrar alta vehículo" : "+ Nuevo vehículo"}
          </Button>
          <Button
            variant={showDriverForm ? "secondary" : "primary"}
            size="sm"
            onClick={onToggleDriverForm}
          >
            {showDriverForm ? "Cerrar alta conductor" : "+ Nuevo conductor"}
          </Button>
        </div>
      ) : null}
    </header>
  );
}

interface FleetNoticeProps {
  readonly roleDefinition: RoleDefinition;
  readonly onActivateEditMode: () => void;
}

function FleetReadOnlyNotice({
  roleDefinition,
  onActivateEditMode,
}: FleetNoticeProps) {
  return (
    <output className="bw-fleet__notice">
      <p className="bw-fleet__notice-text">
        Estás visualizando la flota en modo{" "}
        <strong>solo lectura ({roleDefinition.label})</strong>. Para dar de alta
        autocares o conductores, cambia al perfil de{" "}
        <strong>Jefatura de Tráfico</strong> o{" "}
        <strong>Dirección / Admin</strong>.
      </p>
      <Button variant="secondary" size="sm" onClick={onActivateEditMode}>
        Activar modo edición (Tráfico)
      </Button>
    </output>
  );
}

interface FleetErrorBannerProps {
  readonly errorMessage: string;
  readonly onReload: () => void;
}

function FleetErrorBanner({ errorMessage, onReload }: FleetErrorBannerProps) {
  return (
    <div className="bw-fleet-form__error" role="alert">
      {errorMessage}{" "}
      <Button variant="ghost" size="sm" onClick={onReload}>
        Reintentar
      </Button>
    </div>
  );
}

interface FleetCreateFormsProps {
  readonly tenant: TenantRequestHeaders;
  readonly showVehicleForm: boolean;
  readonly showDriverForm: boolean;
  readonly onVehicleCreated: (created: VehicleItem) => void;
  readonly onDriverCreated: (created: DriverItem) => void;
  readonly onCancelVehicle: () => void;
  readonly onCancelDriver: () => void;
}

function FleetCreateForms({
  tenant,
  showVehicleForm,
  showDriverForm,
  onVehicleCreated,
  onDriverCreated,
  onCancelVehicle,
  onCancelDriver,
}: FleetCreateFormsProps) {
  return (
    <div className="bw-fleet__forms-grid">
      {showVehicleForm ? (
        <VehicleCreateForm
          tenant={tenant}
          onCreated={onVehicleCreated}
          onCancel={onCancelVehicle}
        />
      ) : null}

      {showDriverForm ? (
        <DriverCreateForm
          tenant={tenant}
          onCreated={onDriverCreated}
          onCancel={onCancelDriver}
        />
      ) : null}
    </div>
  );
}

export function FleetWorkspace() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();

  const [showVehicleForm, setShowVehicleForm] = useState<boolean>(false);
  const [showDriverForm, setShowDriverForm] = useState<boolean>(false);

  const tenant = useMemo<TenantRequestHeaders>(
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
      setShowVehicleForm(false);
      setShowDriverForm(false);
    }
  }, [hasWriteAccess]);

  if (errorStatus === 403) {
    return (
      <FleetForbiddenCard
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

  return (
    <div className="bw-fleet">
      <header className="bw-fleet__header">
        <div className="bw-fleet__header-copy">
          <div className="bw-fleet__badges">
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

          <h1 className="bw-fleet__title">Maestros de Flota y Conductores</h1>

          <p className="bw-fleet__subtitle">
            Inventario aislado por empresa ({session.demoOrgSlug}) con estado
            operativo en tiempo real para la planificación de líneas regulares.
          </p>
        </div>

        {hasWriteAccess ? (
          <div className="bw-fleet__header-actions">
            <Button
              variant={showVehicleForm ? "secondary" : "primary"}
              size="sm"
              onClick={() => setShowVehicleForm((prev) => !prev)}
            >
              {showVehicleForm ? "Cerrar alta vehículo" : "+ Nuevo vehículo"}
            </Button>
            <Button
              variant={showDriverForm ? "secondary" : "primary"}
              size="sm"
              onClick={() => setShowDriverForm((prev) => !prev)}
            >
              {showDriverForm ? "Cerrar alta conductor" : "+ Nuevo conductor"}
            </Button>
          </div>
        ) : null}
      </header>

      {showReadOnlyNotice ? (
        <output className="bw-fleet__notice">
          <p className="bw-fleet__notice-text">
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
        <div className="bw-fleet-form__error" role="alert">
          {errorMessage}{" "}
          <Button variant="ghost" size="sm" onClick={() => void reload()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {showVehicleForm || showDriverForm ? (
        <div className="bw-fleet__forms-grid">
          {showVehicleForm ? (
            <VehicleCreateForm
              tenant={tenant}
              onCreated={(created) => {
                appendVehicle(created);
                setShowVehicleForm(false);
              }}
              onCancel={() => setShowVehicleForm(false)}
            />
          ) : null}

          {showDriverForm ? (
            <DriverCreateForm
              tenant={tenant}
              onCreated={(created) => {
                appendDriver(created);
                setShowDriverForm(false);
              }}
              onCancel={() => setShowDriverForm(false)}
            />
          ) : null}
        </div>
      ) : null}

      <FleetKpiSection
        isLoading={isLoading}
        vehiclesCount={vehicles.length}
        maintenanceCount={maintenanceCount}
        driversCount={drivers.length}
        availableDriversCount={availableDriversCount}
      />

      <section
        className="bw-fleet__tables-grid"
        aria-label="Listados maestros de vehículos y conductores"
      >
        <VehiclesTableCard isLoading={isLoading} vehicles={vehicles} />
        <DriversTableCard isLoading={isLoading} drivers={drivers} />
      </section>
    </div>
  );
}
