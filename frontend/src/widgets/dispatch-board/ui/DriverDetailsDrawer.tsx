"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  DispatchDriverDetails,
  DispatchServiceItem,
} from "@features/dispatch/model/dispatchAdapter";
import { cn } from "@shared/lib/cn";
import { AppIcon, Avatar, Badge, Button } from "@shared/ui/atoms";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import "./dispatch-board.css";

type DrawerTabId = "operativa" | "inspeccion" | "rrhh" | "calendario";

interface DrawerTabConfig {
  readonly id: DrawerTabId;
  readonly label: string;
}

const DRAWER_TABS: readonly DrawerTabConfig[] = [
  { id: "operativa", label: "Operativa" },
  { id: "inspeccion", label: "Inspección" },
  { id: "rrhh", label: "RRHH" },
  { id: "calendario", label: "Calendario" },
];

function formatRegistrationDate(isoValue: string): string {
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) {
    return "Fecha no disponible";
  }
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

interface ServiceIncidentShortcutProps {
  readonly service: DispatchServiceItem;
  readonly canReportIncident: boolean;
}

function ServiceIncidentShortcut({
  service,
  canReportIncident,
}: Readonly<ServiceIncidentShortcutProps>) {
  if (service.isIncident) {
    return (
      <Link
        href={`/incidents?expeditionId=${encodeURIComponent(service.id)}`}
        className="bw-dispatch-board__incident-link"
      >
        <AppIcon name="alert" size={12} />
        <span>Relevar</span>
      </Link>
    );
  }

  if (canReportIncident && service.isReportable) {
    return (
      <Link
        href={`/incidents?reportExpeditionId=${encodeURIComponent(service.id)}`}
        className="bw-dispatch-drawer__report-link"
      >
        <AppIcon name="alert" size={12} />
        <span>Reportar</span>
      </Link>
    );
  }

  return null;
}

interface DrawerServiceListProps {
  readonly title: string;
  readonly services: readonly DispatchServiceItem[];
  readonly emptyMessage: string;
  readonly canReportIncident: boolean;
  readonly onEditService?: (serviceId: string) => void;
}

function DrawerServiceList({
  title,
  services,
  emptyMessage,
  canReportIncident,
  onEditService,
}: Readonly<DrawerServiceListProps>) {
  return (
    <section className="bw-dispatch-drawer__section" aria-label={title}>
      <h3 className="bw-dispatch-drawer__section-title">{title}</h3>

      {services.length === 0 ? (
        <p className="bw-dispatch-drawer__empty">{emptyMessage}</p>
      ) : (
        services.map((service) => (
          <div
            key={service.id}
            className={cn(
              "bw-dispatch-drawer__service-row",
              service.selected && "bw-dispatch-drawer__service-row--selected",
            )}
          >
            <div className="bw-dispatch-drawer__service-vehicle">
              <Avatar kind="vehicle" />
              <span className="bw-dispatch-board__cell-copy">
                <span className="bw-dispatch-board__cell-primary">
                  {service.vehicleLabel}
                </span>
                <span className="bw-dispatch-board__cell-meta">
                  {service.vehicleMeta}
                </span>
              </span>
            </div>

            <span className="bw-dispatch-board__cell-copy">
              <span className="bw-dispatch-board__cell-primary">
                {service.serviceLabel}
              </span>
              <span className="bw-dispatch-board__cell-meta">
                {service.serviceSchedule}
              </span>
            </span>

            <div className="bw-dispatch-drawer__service-actions">
              {service.statusLabel ? (
                <Badge
                  tone={service.statusTone ?? "info"}
                  label={service.statusLabel}
                />
              ) : null}

              <div className="bw-dispatch-drawer__service-links">
                <ServiceIncidentShortcut
                  service={service}
                  canReportIncident={canReportIncident}
                />

                {onEditService ? (
                  <Button
                    variant="borderless"
                    size="xs"
                    onClick={() => onEditService(service.id)}
                  >
                    Editar
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ))
      )}
    </section>
  );
}

interface DrawerTabPanelProps {
  readonly activeTab: DrawerTabId;
  readonly driver: DispatchDriverDetails;
  readonly canReportIncident: boolean;
  readonly onEditService?: (serviceId: string) => void;
}

function DrawerTabPanel({
  activeTab,
  driver,
  canReportIncident,
  onEditService,
}: Readonly<DrawerTabPanelProps>) {
  if (activeTab === "inspeccion") {
    return (
      <section
        className="bw-dispatch-drawer__section"
        aria-label="Datos de inspección"
      >
        <h3 className="bw-dispatch-drawer__section-title">
          Validación en pista
        </h3>
        <dl className="bw-dispatch-drawer__meta-list">
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Permiso D / CAP</dt>
            <dd>{driver.licenseNumber}</dd>
          </div>
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Estado operativo</dt>
            <dd>{driver.statusLabel}</dd>
          </div>
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Teléfono de contacto</dt>
            <dd>{driver.phone ?? "Sin teléfono asignado"}</dd>
          </div>
        </dl>
      </section>
    );
  }

  if (activeTab === "rrhh") {
    return (
      <section
        className="bw-dispatch-drawer__section"
        aria-label="Datos de RRHH"
      >
        <h3 className="bw-dispatch-drawer__section-title">
          Ficha laboral y cuadrante
        </h3>
        <dl className="bw-dispatch-drawer__meta-list">
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Código de legajo</dt>
            <dd>{driver.employeeCode}</dd>
          </div>
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Horas mensuales</dt>
            <dd>{driver.monthlyHoursLabel}</dd>
          </div>
          <div className="bw-dispatch-drawer__meta-row">
            <dt>Alta en plantilla</dt>
            <dd>{formatRegistrationDate(driver.createdAt)}</dd>
          </div>
        </dl>
      </section>
    );
  }

  if (activeTab === "calendario") {
    return (
      <section
        className="bw-dispatch-drawer__section"
        aria-label="Calendario de turnos"
      >
        <h3 className="bw-dispatch-drawer__section-title">
          Planificación semanal
        </h3>
        <p className="bw-dispatch-drawer__empty">
          Las expediciones regulares y relevos programados aparecerán aquí al
          activar el módulo de líneas regulares.
        </p>
      </section>
    );
  }

  return (
    <>
      <DrawerServiceList
        title="Servicios activos"
        services={driver.activeServices}
        emptyMessage="Sin servicios activos asignados en este turno."
        canReportIncident={canReportIncident}
        onEditService={onEditService}
      />
      <DrawerServiceList
        title="Próximos servicios"
        services={driver.upcomingServices}
        emptyMessage="Sin próximos servicios programados."
        canReportIncident={canReportIncident}
        onEditService={onEditService}
      />
    </>
  );
}

export interface DriverDetailsDrawerProps {
  readonly driver: DispatchDriverDetails;
  readonly canReportIncident?: boolean;
  readonly onClose: () => void;
  readonly onEditService?: (serviceId: string) => void;
}

export function DriverDetailsDrawer({
  driver,
  canReportIncident = false,
  onClose,
  onEditService,
}: Readonly<DriverDetailsDrawerProps>) {
  const [activeTab, setActiveTab] = useState<DrawerTabId>("operativa");

  return (
    <SideDrawer
      title={driver.fullName}
      ariaLabel={`Detalles de ${driver.fullName}`}
      closeLabel="Cerrar detalles del conductor"
      leading={<Avatar kind="employee" size="lg" />}
      subtitle={
        <>
          <span>{driver.employeeCode}</span>
          <span>·</span>
          <span>{driver.licenseNumber}</span>
          <Badge tone={driver.statusTone} label={driver.statusLabel} />
        </>
      }
      onClose={onClose}
    >
      <div
        className="bw-dispatch-drawer__tabs"
        role="tablist"
        aria-label="Secciones del conductor"
      >
        {DRAWER_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={cn(
                "bw-dispatch-drawer__tab",
                isActive && "bw-dispatch-drawer__tab--active",
              )}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <DrawerTabPanel
        activeTab={activeTab}
        driver={driver}
        canReportIncident={canReportIncident}
        onEditService={onEditService}
      />
    </SideDrawer>
  );
}
