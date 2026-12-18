"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DispatchApiError,
  EXPEDITION_STATUS_META,
  downloadExpeditionPdfDocument,
  fetchDailyExpeditions,
  triggerBrowserPdfDownload,
  type DailyExpeditionItem,
  type DispatchTenantContext,
  type ExpeditionPdfDocumentKind,
  type LineScheduleTemplateItem,
  type RegularLineItem,
} from "@entities/dispatch";
import { t } from "@shared/i18n";
import { formatOperationalDate, formatOperationalTime } from "@shared/lib/date";
import { AppIcon, Badge, Button, ButtonLink } from "@shared/ui/atoms";
import {
  AlertBanner,
  EmptyState,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from "@shared/ui/molecules";
import { SideDrawer } from "@shared/ui/organisms";

const WEEKDAY_SHORT_LABELS: Readonly<Record<string, string>> = {
  "1": "L",
  "2": "M",
  "3": "X",
  "4": "J",
  "5": "V",
  "6": "S",
  "7": "D",
};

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
          <dd>
            {formatOperationalDate(line.created_at, {
              invalidFallback: "Fecha no disponible",
            })}
          </dd>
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
        <EmptyState
          icon="calendar"
          title="Esta línea todavía no tiene horarios tipo configurados."
          compact
        />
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
    return <AlertBanner tone="danger">{errorMessage}</AlertBanner>;
  }

  if (expeditions.length === 0) {
    return (
      <EmptyState
        icon="services"
        title="No hay expediciones generadas hoy para esta línea regular."
        compact
      />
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
        <AlertBanner tone="danger" onDismiss={() => setDownloadError(null)}>
          {downloadError}
        </AlertBanner>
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
                {formatOperationalTime(exp.planned_start)} –{" "}
                {formatOperationalTime(exp.planned_end)} ·{" "}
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
                  <ButtonLink
                    href={`/incidents?expeditionId=${encodeURIComponent(exp.id)}`}
                    variant="danger"
                    size="xs"
                  >
                    <AppIcon name="alert" size={12} />
                    <span>Gestionar incidencia</span>
                  </ButtonLink>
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

    void fetchDailyExpeditions(stableTenant, undefined, controller.signal)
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
          error instanceof DispatchApiError
            ? error.message
            : t("errors.connectionFailed");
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

  return (
    <SideDrawer
      title={`${line.line_code} · ${line.name}`}
      ariaLabel={`Detalles de la línea ${line.line_code}`}
      closeLabel={t("common.close")}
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
          <ButtonLink href="/dispatch" variant="secondary" size="sm">
            <AppIcon name="calendar" size={14} />
            <span>Ver en Torre de Control</span>
          </ButtonLink>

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
      <Tabs defaultValue="ficha">
        <TabList ariaLabel="Secciones de la línea regular">
          <Tab value="ficha">Ficha y Ruta</Tab>
          <Tab value="horarios">Horarios tipo</Tab>
          <Tab value="expediciones">Expediciones hoy</Tab>
        </TabList>

        <TabPanel value="ficha">
          <LineOverviewSection
            line={line}
            templatesCount={templates.length}
            todayExpeditionsCount={todayExpeditions.length}
          />
        </TabPanel>

        <TabPanel value="horarios">
          <LineTemplatesSection
            templates={templates}
            isLoading={isLoadingTemplates}
            canPlan={canPlan}
            onAddTemplate={onAddTemplate}
          />
        </TabPanel>

        <TabPanel value="expediciones">
          <LineExpeditionsSection
            tenant={stableTenant}
            expeditions={todayExpeditions}
            isLoading={isLoadingExpeditions}
            errorMessage={expeditionsError}
          />
        </TabPanel>
      </Tabs>
    </SideDrawer>
  );
}
