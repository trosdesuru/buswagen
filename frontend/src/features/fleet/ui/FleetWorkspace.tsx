"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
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

export function FleetWorkspace() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();

  const [overview, setOverview] = useState<FleetOverviewData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showVehicleForm, setShowVehicleForm] = useState<boolean>(false);
  const [showDriverForm, setShowDriverForm] = useState<boolean>(false);

  const tenant = useMemo<TenantRequestHeaders>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const hasWriteAccess = canWriteFleet(activeRole);

  const loadOverview = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setErrorStatus(null);
      setErrorMessage(null);

      try {
        const data = await fetchFleetOverview(tenant, signal);
        setOverview(data);
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof FleetApiError) {
          setErrorStatus(error.status);
          setErrorMessage(error.message);
        } else {
          setErrorStatus(null);
          setErrorMessage(
            "No se pudo conectar con el servidor de flota. Verifica que el backend esté activo.",
          );
        }
        setOverview(null);
      } finally {
        setIsLoading(false);
      }
    },
    [tenant],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  useEffect(() => {
    if (!hasWriteAccess) {
      setShowVehicleForm(false);
      setShowDriverForm(false);
    }
  }, [hasWriteAccess]);

  function handleVehicleCreated(created: VehicleItem) {
    setOverview((prev) => {
      if (!prev) {
        return prev;
      }
      const nextVehicles = [...prev.vehicles, created].sort((a, b) =>
        a.fleet_code.localeCompare(b.fleet_code),
      );
      return { ...prev, vehicles: nextVehicles };
    });
    setShowVehicleForm(false);
  }

  function handleDriverCreated(created: DriverItem) {
    setOverview((prev) => {
      if (!prev) {
        return prev;
      }
      const nextDrivers = [...prev.drivers, created].sort((a, b) =>
        a.employee_code.localeCompare(b.employee_code),
      );
      return { ...prev, drivers: nextDrivers };
    });
    setShowDriverForm(false);
  }

  if (errorStatus === 403) {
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
            <Badge
              tone={roleDefinition.badgeTone}
              label={roleDefinition.label}
            />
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
              onClick={() => setActiveRole("traffic_manager")}
            >
              Cambiar a Jefatura de Tráfico
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActiveRole("inspector")}
            >
              Cambiar a Inspección (Solo lectura)
            </Button>
          </div>
        </Card>
      </div>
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

      {!hasWriteAccess && !isLoading && !errorMessage ? (
        <div className="bw-fleet__notice" role="status">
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
        </div>
      ) : null}

      {errorMessage && errorStatus !== 403 ? (
        <div className="bw-fleet-form__error" role="alert">
          {errorMessage}{" "}
          <Button variant="ghost" size="sm" onClick={() => void loadOverview()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {showVehicleForm || showDriverForm ? (
        <div className="bw-fleet__forms-grid">
          {showVehicleForm ? (
            <VehicleCreateForm
              tenant={tenant}
              onCreated={handleVehicleCreated}
              onCancel={() => setShowVehicleForm(false)}
            />
          ) : null}

          {showDriverForm ? (
            <DriverCreateForm
              tenant={tenant}
              onCreated={handleDriverCreated}
              onCancel={() => setShowDriverForm(false)}
            />
          ) : null}
        </div>
      ) : null}

      <section
        className="bw-fleet__kpis"
        aria-label="Indicadores de flota y plantilla"
      >
        <Card variant="default" padding="md" className="bw-fleet__kpi-card">
          <span className="bw-fleet__kpi-label">Flota total registrada</span>
          {isLoading ? (
            <Skeleton width="6rem" height="2rem" />
          ) : (
            <span className="bw-fleet__kpi-value">{vehicles.length} buses</span>
          )}
        </Card>

        <Card variant="default" padding="md" className="bw-fleet__kpi-card">
          <span className="bw-fleet__kpi-label">Inmovilizados en taller</span>
          {isLoading ? (
            <Skeleton width="5rem" height="2rem" />
          ) : (
            <span
              className={
                maintenanceCount > 0
                  ? "bw-fleet__kpi-value bw-fleet__kpi-value--danger"
                  : "bw-fleet__kpi-value"
              }
            >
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
              {drivers.length} conductores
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

      <section
        className="bw-fleet__tables-grid"
        aria-label="Listados maestros de vehículos y conductores"
      >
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
                        <td className="bw-fleet-table__num">
                          {vehicle.capacity}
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
      </section>
    </div>
  );
}
