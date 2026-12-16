"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { z } from "zod";
import { dailyExpeditionSchema } from "@entities/dispatch/model/dispatchSchemas";
import {
  EXPEDITION_STATUS_META,
  type DailyExpeditionItem,
  type DispatchTenantContext,
  type LineScheduleTemplateItem,
  type RegularLineItem,
} from "@entities/dispatch/model/dispatchTypes";
import {
  DispatchApiError,
  downloadExpeditionPdfDocument,
  triggerBrowserPdfDownload,
  type ExpeditionPdfDocumentKind,
} from "@entities/dispatch/api/dispatchApi";
import { apiRequest, ApiClientError } from "@shared/api/client";
import { cn } from "@shared/lib/cn";
import { AppIcon, Badge, Button } from "@shared/ui/atoms";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";

type LineDrawerTabId = "ficha" | "horarios" | "expediciones";

interface LineDrawerTabConfig {
  readonly id: LineDrawerTabId;
  readonly label: string;
}

const LINE_DRAWER_TABS: readonly LineDrawerTabConfig[] = [
  { id: "ficha", label: "Ficha y Ruta" },
  { id: "horarios", label: "Horarios tipo" },
  { id: "expediciones", label: "Expediciones hoy" },
];

const WEEKDAY_SHORT_LABELS: Readonly<Record<string, string>> = {
  "1": "L",
  "2": "M",
  "3": "X",
  "4": "J",
  "5": "V",
  "6": "S",
  "7": "D",
};

const dailyExpeditionListSchema = z.array(dailyExpeditionSchema);

const UTC_CLOCK_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatUtcClock(isoDatetime: string): string {
  const parsed = new Date(isoDatetime);
  if (Number.isNaN(parsed.getTime())) {
    return "--:--";
  }
  return UTC_CLOCK_FORMATTER.format(parsed);
}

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

function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, totalMinutes);
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) {
    return `${minutes}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${minutes}m`;
}

function formatClock(rawTime: string): string {
  return rawTime.length >= 5 ? rawTime.slice(0, 5) : rawTime;
}

function formatWeekdaysSummary(weekdaysCsv: string): string {
  const normalized = weekdaysCsv
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .join(",");

  if (normalized === "1,2,3,4,5,6,7") {
    return "Todos los días";
  }
  if (normalized === "1,2,3,4,5") {
    return "L – V";
  }
  if (normalized === "6,7") {
    return "S – D";
  }

  return normalized
    .split(",")
    .map((code) => WEEKDAY_SHORT_LABELS[code] ?? code)
    .join(", ");
}

interface LineOverviewSectionProps {
  readonly line: RegularLineItem;
  readonly templatesCount: number;
  readonly todayExpeditionsCount: number;
}

function LineOverviewSection({
  line,
  templatesCount,
  todayExpeditionsCount,
}: Readonly<LineOverviewSectionProps>) {
  return (
    <section
      className="bw-services-drawer__section"
      aria-label="Ficha técnica de la línea regular"
    >
      <h3 className="bw-services-drawer__section-title">
        Especificación de concesión
      </h3>

      <dl className="bw-services-drawer__meta-list">
        <div className="bw-services-drawer__meta-row">
          <dt>Cabecera origen</dt>
          <dd>{line.origin}</dd>
        </div>
        <div className="bw-services-drawer__meta-row">
          <dt>Cabecera destino</dt>
          <dd>{line.destination}</dd>
        </div>
        <div className="bw-services-drawer__meta-row">
          <dt>Cochera base</dt>
          <dd>{line.default_depot}</dd>
        </div>
        <div className="bw-services-drawer__meta-row">
          <dt>Distancia estimada</dt>
          <dd>{line.estimated_km.toFixed(1)} km</dd>
        </div>
        <div className="bw-services-drawer__meta-row">
          <dt>Duración tipo</dt>
          <dd>{formatDurationMinutes(line.estimated_minutes)}</dd>
        </div>
        <div className="bw-services-drawer__meta-row">
          <dt>Turnos configurados</dt>
          <dd>{templatesCount} plantillas</dd>
        </div>
        <div className="bw-services-drawer__meta-row">
          <dt>Expediciones hoy</dt>
          <dd>{todayExpeditionsCount} servicios</dd>
        </div>
        <div className="bw-services-drawer__meta-row">
          <dt>Alta en catálogo</dt>
          <dd>{formatRegistrationDate(line.created_at)}</dd>
        </div>
      </dl>
    </section>
  );
}

interface LineTemplatesSectionProps {
  readonly templates: readonly LineScheduleTemplateItem[];
  readonly isLoading: boolean;
  readonly canPlan: boolean;
  readonly onAddTemplate: () => void;
}

function LineTemplatesSection({
  templates,
  isLoading,
  canPlan,
  onAddTemplate,
}: Readonly<LineTemplatesSectionProps>) {
  if (isLoading) {
    return (
      <p className="bw-services-drawer__empty">
        Cargando plantillas horarias...
      </p>
    );
  }

  return (
    <section
      className="bw-services-drawer__section"
      aria-label="Plantillas horarias de la línea"
    >
      <div className="bw-services-drawer__section-head">
        <h3 className="bw-services-drawer__section-title">
          Turnos tipo ({templates.length})
        </h3>
        {canPlan ? (
          <Button variant="secondary" size="xs" onClick={onAddTemplate}>
            <AppIcon name="plus" size={12} />
            <span>Añadir turno</span>
          </Button>
        ) : null}
      </div>

      {templates.length === 0 ? (
        <p className="bw-services-drawer__empty">
          Esta línea todavía no tiene horarios tipo configurados.
        </p>
      ) : (
        <div className="bw-services-drawer__list">
          {templates.map((tpl) => (
            <div key={tpl.id} className="bw-services-drawer__item-card">
              <div className="bw-services-drawer__item-top">
                <span className="bw-services-drawer__code">
                  {tpl.service_code}
                </span>
                <Badge
                  tone="neutral"
                  label={formatWeekdaysSummary(tpl.weekdays)}
                />
              </div>
              <p className="bw-services-drawer__item-primary">
                {formatClock(tpl.departure_time)} –{" "}
                {formatClock(tpl.arrival_time)}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

interface LineExpeditionsSectionProps {
  readonly tenant: DispatchTenantContext;
  readonly expeditions: readonly DailyExpeditionItem[];
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
}

function LineExpeditionsSection({
  tenant,
  expeditions,
  isLoading,
  errorMessage,
}: Readonly<LineExpeditionsSectionProps>) {
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function handleDownload(
    expedition: DailyExpeditionItem,
    kind: ExpeditionPdfDocumentKind,
  ): Promise<void> {
    const key = `${expedition.id}:${kind}`;
    setDownloadingKey(key);
    setDownloadError(null);
    try {
      const doc = await downloadExpeditionPdfDocument(
        tenant,
        expedition.id,
        kind,
        expedition.service_code,
      );
      triggerBrowserPdfDownload(doc.blob, doc.filename);
    } catch (error: unknown) {
      setDownloadError(
        error instanceof DispatchApiError
          ? error.message
          : "No se pudo descargar el PDF de la expedición.",
      );
    } finally {
      setDownloadingKey(null);
    }
  }

  if (isLoading) {
    return (
      <p className="bw-services-drawer__empty">
        Consultando expediciones de hoy...
      </p>
    );
  }

  if (errorMessage) {
    return (
      <p className="bw-services-drawer__empty" role="alert">
        {errorMessage}
      </p>
    );
  }

  if (expeditions.length === 0) {
    return (
      <p className="bw-services-drawer__empty">
        No hay expediciones generadas hoy para esta línea regular.
      </p>
    );
  }

  return (
    <section
      className="bw-services-drawer__section"
      aria-label="Expediciones activas hoy en esta línea"
    >
      <h3 className="bw-services-drawer__section-title">
        Servicios en jornada ({expeditions.length})
      </h3>

      {downloadError ? (
        <p className="bw-services-drawer__empty" role="alert">
          {downloadError}
        </p>
      ) : null}

      <div className="bw-services-drawer__list">
        {expeditions.map((exp) => {
          const statusMeta = EXPEDITION_STATUS_META[exp.status];
          const vehicleLabel = exp.vehicle
            ? `${exp.vehicle.fleet_code} · ${exp.vehicle.plate_number}`
            : "Sin vehículo";
          const driverLabel = exp.driver
            ? exp.driver.full_name
            : "Sin conductor";
          const sheetKey = `${exp.id}:service-sheet`;
          const manifestKey = `${exp.id}:passenger-manifest`;

          return (
            <div key={exp.id} className="bw-services-drawer__item-card">
              <div className="bw-services-drawer__item-top">
                <span className="bw-services-drawer__code">
                  {exp.service_code}
                </span>
                <Badge tone={statusMeta.tone} label={statusMeta.label} />
              </div>

              <p className="bw-services-drawer__item-primary">
                {formatUtcClock(exp.planned_start)} –{" "}
                {formatUtcClock(exp.planned_end)} ·{" "}
                {formatDurationMinutes(exp.duration_minutes)}
              </p>

              <div className="bw-services-drawer__item-meta">
                <span>{vehicleLabel}</span>
                <span>·</span>
                <span>{driverLabel}</span>
              </div>

              <div className="bw-services-drawer__item-actions">
                <Button
                  variant="secondary"
                  size="xs"
                  isLoading={downloadingKey === sheetKey}
                  disabled={downloadingKey !== null}
                  onClick={() => void handleDownload(exp, "service-sheet")}
                >
                  <AppIcon name="download" size={12} />
                  <span>Parte QR</span>
                </Button>

                <Button
                  variant="ghost"
                  size="xs"
                  isLoading={downloadingKey === manifestKey}
                  disabled={downloadingKey !== null}
                  onClick={() => void handleDownload(exp, "passenger-manifest")}
                >
                  <AppIcon name="download" size={12} />
                  <span>Hoja Pasaje</span>
                </Button>

                {exp.status === "incident" ? (
                  <Link
                    href={`/incidents?expeditionId=${encodeURIComponent(exp.id)}`}
                    className="bw-button bw-button--danger bw-button--xs"
                  >
                    <AppIcon name="alert" size={12} />
                    <span>Gestionar incidencia</span>
                  </Link>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export interface LineDetailsDrawerProps {
  readonly tenant: DispatchTenantContext;
  readonly line: RegularLineItem;
  readonly templates: readonly LineScheduleTemplateItem[];
  readonly isLoadingTemplates: boolean;
  readonly canPlan: boolean;
  readonly onAddTemplate: () => void;
  readonly onClose: () => void;
}

export function LineDetailsDrawer({
  tenant,
  line,
  templates,
  isLoadingTemplates,
  canPlan,
  onAddTemplate,
  onClose,
}: Readonly<LineDetailsDrawerProps>) {
  const [activeTab, setActiveTab] = useState<LineDrawerTabId>("ficha");
  const [todayExpeditions, setTodayExpeditions] = useState<
    readonly DailyExpeditionItem[]
  >([]);
  const [isLoadingExpeditions, setIsLoadingExpeditions] =
    useState<boolean>(true);
  const [expeditionsError, setExpeditionsError] = useState<string | null>(null);

  const stableTenant = useMemo<DispatchTenantContext>(
    () => ({ orgSlug: tenant.orgSlug, role: tenant.role }),
    [tenant.orgSlug, tenant.role],
  );

  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingExpeditions(true);
    setExpeditionsError(null);

    void apiRequest<DailyExpeditionItem[]>("/api/v1/dispatch/expeditions", {
      method: "GET",
      tenant: stableTenant,
      signal: controller.signal,
      schema: dailyExpeditionListSchema,
      fallbackErrorMessage:
        "No se pudieron cargar las expediciones de hoy para esta línea.",
    })
      .then((items) => {
        setTodayExpeditions(
          items.filter((expedition) => expedition.line_id === line.id),
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          error instanceof ApiClientError
            ? error.message
            : "No se pudieron consultar las expediciones de la jornada.";
        setExpeditionsError(message);
        setTodayExpeditions([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingExpeditions(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [stableTenant, line.id]);

  let tabContent: ReactNode;
  if (activeTab === "horarios") {
    tabContent = (
      <LineTemplatesSection
        templates={templates}
        isLoading={isLoadingTemplates}
        canPlan={canPlan}
        onAddTemplate={onAddTemplate}
      />
    );
  } else if (activeTab === "expediciones") {
    tabContent = (
      <LineExpeditionsSection
        tenant={stableTenant}
        expeditions={todayExpeditions}
        isLoading={isLoadingExpeditions}
        errorMessage={expeditionsError}
      />
    );
  } else {
    tabContent = (
      <LineOverviewSection
        line={line}
        templatesCount={templates.length}
        todayExpeditionsCount={todayExpeditions.length}
      />
    );
  }

  return (
    <SideDrawer
      title={`${line.line_code} · ${line.name}`}
      ariaLabel={`Detalles de la línea ${line.line_code}`}
      closeLabel="Cerrar detalles de la línea regular"
      leading={<AppIcon name="services" size={20} />}
      subtitle={
        <>
          <span>{line.default_depot}</span>
          <span>·</span>
          <Badge
            tone={line.is_active ? "success" : "neutral"}
            label={line.is_active ? "Activa" : "Inactiva"}
          />
        </>
      }
      footer={
        <div className="bw-services-drawer__footer">
          <Link
            href="/dispatch"
            className="bw-button bw-button--secondary bw-button--sm"
          >
            <AppIcon name="calendar" size={14} />
            <span>Ver en Torre de Control</span>
          </Link>

          {canPlan ? (
            <Button variant="primary" size="sm" onClick={onAddTemplate}>
              <AppIcon name="plus" size={14} />
              <span>Añadir plantilla</span>
            </Button>
          ) : null}
        </div>
      }
      onClose={onClose}
    >
      <div
        className="bw-services-drawer__tabs"
        role="tablist"
        aria-label="Secciones de la línea regular"
      >
        {LINE_DRAWER_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={cn(
                "bw-services-drawer__tab",
                isActive && "bw-services-drawer__tab--active",
              )}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {tabContent}
    </SideDrawer>
  );
}
