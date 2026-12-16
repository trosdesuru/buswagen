"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconArrowRight, IconClock, IconShieldLock } from "@tabler/icons-react";
import { z } from "zod";
import { dailyExpeditionSchema } from "@entities/dispatch/model/dispatchSchemas";
import type { DailyExpeditionItem } from "@entities/dispatch/model/dispatchTypes";
import type {
  IncidentCreatePayload,
  IncidentResolvePayload,
  IncidentSeverity,
  IncidentStatus,
  IncidentTenantContext,
  IncidentsOverviewFilters,
} from "@entities/incident/model/incidentTypes";
import type {
  IncidentCardViewModel,
  IncidentsOverviewViewModel,
} from "@features/incidents/model/incidentAdapter";
import { useTenantEventStream } from "@shared/api/useTenantEventStream";
import { useIncidentsWorkspace } from "@features/incidents/model/useIncidentsWorkspace";
import { IncidentToneBadge } from "@features/incidents/ui/IncidentBadges";
import { IncidentReliefDrawer } from "@features/incidents/ui/IncidentReliefDrawer";
import { ReportIncidentModal } from "@features/incidents/ui/ReportIncidentModal";
import { apiRequest } from "@shared/api/client";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon } from "@shared/ui/atoms/AppIcon";
import { Badge } from "@shared/ui/atoms/Badge";
import { Button } from "@shared/ui/atoms/Button";
import { Card } from "@shared/ui/atoms/Card";
import { Select, type SelectOption } from "@shared/ui/atoms/Select";
import "./incidents-console.css";

interface IncidentsConsoleWidgetProps {
  tenant: IncidentTenantContext;
  initialExpeditionId?: string | null;
  initialReportExpeditionId?: string | null;
}

interface KpiCardProps {
  label: string;
  value: number;
  toneClass?: string;
}

interface IncidentRowCardProps {
  item: IncidentCardViewModel;
  isSelected: boolean;
  onSelect: (incidentId: string) => void;
}

interface IncidentsFilterBarProps {
  filters: IncidentsOverviewFilters;
  onFiltersChange: (nextFilters: IncidentsOverviewFilters) => void;
}

interface IncidentsListSectionProps {
  isLoading: boolean;
  viewModel: IncidentsOverviewViewModel | null;
  selectedIncidentId: string | null;
  onSelect: (incidentId: string) => void;
}

const dailyExpeditionListSchema = z.array(dailyExpeditionSchema);

const STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: IncidentStatus | "all";
  label: string;
}> = [
  { value: "all", label: t("common.all") },
  { value: "open", label: t("incidents.statuses.open") },
  { value: "in_progress", label: t("incidents.statuses.in_progress") },
  { value: "resolved", label: t("incidents.statuses.resolved") },
];

const SEVERITY_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: "all", label: "Todas las severidades" },
  { value: "critical", label: t("incidents.severities.critical") },
  { value: "high", label: t("incidents.severities.high") },
  { value: "medium", label: t("incidents.severities.medium") },
  { value: "low", label: t("incidents.severities.low") },
];

function findIncidentByExpeditionId(
  items: readonly IncidentCardViewModel[],
  expeditionId: string,
): IncidentCardViewModel | undefined {
  const activeMatch = items.find(
    (item) => item.raw.expedition_id === expeditionId && !item.isResolved,
  );
  if (activeMatch) {
    return activeMatch;
  }
  return items.find((item) => item.raw.expedition_id === expeditionId);
}

function KpiCard({ label, value, toneClass }: Readonly<KpiCardProps>) {
  return (
    <Card className="bw-incidents__kpi-card">
      <p className="bw-incidents__kpi-label">{label}</p>
      <p className={cn("bw-incidents__kpi-value", toneClass)}>{value}</p>
    </Card>
  );
}

function ForbiddenStateCard({ message }: Readonly<{ message: string }>) {
  return (
    <Card as="section" padding="lg" className="bw-incidents__forbidden">
      <div className="bw-incidents__forbidden-header">
        <IconShieldLock size={20} stroke={1.75} aria-hidden="true" />
        <Badge tone="warning" label={t("errors.forbiddenBadge")} />
      </div>
      <h2 className="bw-incidents__forbidden-title">{t("incidents.title")}</h2>
      <p className="bw-incidents__forbidden-desc">{message}</p>
    </Card>
  );
}

function IncidentRowCard({
  item,
  isSelected,
  onSelect,
}: Readonly<IncidentRowCardProps>) {
  return (
    <Card
      as="article"
      className={cn(
        "bw-incidents__row-card",
        isSelected && "bw-incidents__row-card--selected",
      )}
    >
      <div className="bw-incidents__row-layout">
        <div className="bw-incidents__row-main">
          <div className="bw-incidents__row-badges">
            <span className="bw-incidents__service-code">
              {item.serviceCode}
            </span>
            <IncidentToneBadge
              label={item.statusLabel}
              tone={item.statusTone}
            />
            <IncidentToneBadge
              label={item.severityLabel}
              tone={item.severityTone}
            />
            <span className="bw-incidents__type-label">{item.typeLabel}</span>
          </div>

          <div>
            <h3 className="bw-incidents__row-title">{item.title}</h3>
            <p className="bw-incidents__row-line">
              {item.lineLabel} · {item.scheduleWindow} UTC
            </p>
          </div>

          {item.description ? (
            <p className="bw-incidents__row-description">{item.description}</p>
          ) : null}

          <div className="bw-incidents__row-meta">
            <span className="bw-incidents__meta-item">
              <AppIcon name="fleet" size={14} />
              <span>{item.originalVehicleLabel}</span>
              {item.replacementVehicleLabel ? (
                <span className="bw-incidents__relief-arrow">
                  <IconArrowRight size={13} stroke={1.75} aria-hidden="true" />
                  {item.replacementVehicleLabel}
                </span>
              ) : null}
            </span>

            <span className="bw-incidents__meta-item">
              <AppIcon name="profile" size={14} />
              <span>{item.originalDriverLabel}</span>
              {item.replacementDriverLabel ? (
                <span className="bw-incidents__relief-arrow">
                  <IconArrowRight size={13} stroke={1.75} aria-hidden="true" />
                  {item.replacementDriverLabel}
                </span>
              ) : null}
            </span>

            <span className="bw-incidents__meta-item tabular-nums">
              <IconClock size={14} stroke={1.75} aria-hidden="true" />
              <span>
                {item.reportedAtLabel} UTC · {item.reportedByRoleLabel}
              </span>
            </span>
          </div>
        </div>

        <div className="bw-incidents__row-cta">
          <Button
            variant={item.canResolve ? "primary" : "secondary"}
            size="sm"
            onClick={() => onSelect(item.id)}
          >
            {item.canResolve ? t("incidents.resolveAction") : "Ver detalle"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function IncidentsFilterBar({
  filters,
  onFiltersChange,
}: Readonly<IncidentsFilterBarProps>) {
  return (
    <Card
      as="section"
      aria-label="Filtros de incidencias"
      className="bw-incidents__filters-card"
    >
      <div className="bw-incidents__status-pills">
        <AppIcon
          name="filter"
          size={15}
          className="bw-incidents__filter-icon"
        />
        {STATUS_FILTER_OPTIONS.map((option) => {
          const isActive = (filters.incidentStatus ?? "all") === option.value;
          return (
            <Button
              key={option.value}
              variant={isActive ? "primary" : "ghost"}
              size="xs"
              aria-pressed={isActive}
              onClick={() =>
                onFiltersChange({
                  ...filters,
                  incidentStatus:
                    option.value === "all" ? undefined : option.value,
                })
              }
            >
              {option.label}
            </Button>
          );
        })}
      </div>

      <div className="bw-incidents__severity-filter">
        <Select
          id="incidents-severity-filter"
          label="Severidad"
          controlSize="sm"
          options={SEVERITY_FILTER_OPTIONS}
          value={filters.severity ?? "all"}
          onChange={(event) => {
            const value = event.target.value as IncidentSeverity | "all";
            onFiltersChange({
              ...filters,
              severity: value === "all" ? undefined : value,
            });
          }}
        />
      </div>
    </Card>
  );
}

function IncidentsListSection({
  isLoading,
  viewModel,
  selectedIncidentId,
  onSelect,
}: Readonly<IncidentsListSectionProps>) {
  if (isLoading && !viewModel) {
    return (
      <Card className="bw-incidents__empty-card">{t("common.loading")}</Card>
    );
  }

  const items = viewModel?.items ?? [];
  if (items.length === 0) {
    return (
      <Card variant="subtle" className="bw-incidents__empty-card">
        <p>{t("incidents.emptyList")}</p>
      </Card>
    );
  }

  return (
    <section aria-label="Listado de incidencias" className="bw-incidents__list">
      {items.map((item) => (
        <IncidentRowCard
          key={item.id}
          item={item}
          isSelected={selectedIncidentId === item.id}
          onSelect={onSelect}
        />
      ))}
    </section>
  );
}

export function IncidentsConsoleWidget({
  tenant,
  initialExpeditionId = null,
  initialReportExpeditionId = null,
}: Readonly<IncidentsConsoleWidgetProps>) {
  const {
    viewModel,
    filters,
    setFilters,
    isLoading,
    errorMessage,
    isForbidden,
    selectedIncident,
    selectIncident,
    reliefCandidates,
    isLoadingCandidates,
    candidatesError,
    isSubmitting,
    mutationError,
    lastSuccessMessage,
    clearMutationFeedback,
    refresh,
    reportIncident,
    resolveIncident,
  } = useIncidentsWorkspace(tenant);

  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [reportDefaultExpeditionId, setReportDefaultExpeditionId] = useState<
    string | null
  >(null);
  const [todayExpeditions, setTodayExpeditions] = useState<
    DailyExpeditionItem[]
  >([]);
  const [isLoadingExpeditions, setIsLoadingExpeditions] =
    useState<boolean>(false);

  const handledExpeditionRef = useRef<string | null>(null);
  const handledReportExpeditionRef = useRef<string | null>(null);

  const stableTenant = useMemo<IncidentTenantContext>(
    () => ({ orgSlug: tenant.orgSlug, role: tenant.role }),
    [tenant.orgSlug, tenant.role],
  );

  useTenantEventStream({
    tenant: stableTenant,
    enabled: !isForbidden,
    onEvent: () => {
      void refresh();
    },
  });

  useEffect(() => {
    if (!initialExpeditionId || !viewModel) {
      return;
    }
    if (handledExpeditionRef.current === initialExpeditionId) {
      return;
    }

    handledExpeditionRef.current = initialExpeditionId;
    const matched = findIncidentByExpeditionId(
      viewModel.items,
      initialExpeditionId,
    );
    if (matched) {
      selectIncident(matched.id);
    }
  }, [initialExpeditionId, viewModel, selectIncident]);

  useEffect(() => {
    if (!initialReportExpeditionId || !viewModel?.canReport) {
      return;
    }
    if (handledReportExpeditionRef.current === initialReportExpeditionId) {
      return;
    }

    handledReportExpeditionRef.current = initialReportExpeditionId;
    setReportDefaultExpeditionId(initialReportExpeditionId);
    clearMutationFeedback();
    setIsReportModalOpen(true);
  }, [initialReportExpeditionId, viewModel, clearMutationFeedback]);

  useEffect(() => {
    if (!isReportModalOpen) {
      return;
    }

    const controller = new AbortController();
    setIsLoadingExpeditions(true);

    void apiRequest<DailyExpeditionItem[]>("/api/v1/dispatch/expeditions", {
      method: "GET",
      tenant: stableTenant,
      signal: controller.signal,
      schema: dailyExpeditionListSchema,
      fallbackErrorMessage: "No se pudieron cargar las expediciones del día.",
    })
      .then((items) => {
        setTodayExpeditions(items);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setTodayExpeditions([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingExpeditions(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [isReportModalOpen, stableTenant]);

  const handleOpenReportModal = useCallback(() => {
    setReportDefaultExpeditionId(null);
    clearMutationFeedback();
    setIsReportModalOpen(true);
  }, [clearMutationFeedback]);

  const handleCloseReportModal = useCallback(() => {
    setIsReportModalOpen(false);
    setReportDefaultExpeditionId(null);
  }, []);

  const handleReportSubmit = useCallback(
    async (payload: IncidentCreatePayload) => {
      const created = await reportIncident(payload);
      if (created !== null) {
        setIsReportModalOpen(false);
        setReportDefaultExpeditionId(null);
      }
    },
    [reportIncident],
  );

  const handleResolveSubmit = useCallback(
    async (incidentId: string, payload: IncidentResolvePayload) => {
      await resolveIncident(incidentId, payload);
    },
    [resolveIncident],
  );

  if (isForbidden) {
    return (
      <section className="bw-incidents">
        <ForbiddenStateCard
          message={errorMessage ?? t("errors.forbiddenDefault")}
        />
      </section>
    );
  }

  return (
    <div className="bw-incidents">
      <header className="bw-incidents__header">
        <div className="bw-incidents__header-copy">
          <div className="bw-incidents__title-row">
            <h1 className="bw-incidents__title">{t("incidents.title")}</h1>
            {viewModel ? (
              <IncidentToneBadge
                label={viewModel.openBadgeLabel}
                tone={viewModel.openCount > 0 ? "danger" : "success"}
              />
            ) : null}
          </div>
          <p className="bw-incidents__subtitle">
            {viewModel ? viewModel.subtitle : t("incidents.subtitle")}
          </p>
        </div>

        <div className="bw-incidents__actions">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refresh()}
            disabled={isLoading}
          >
            <AppIcon name="refresh" />
            Actualizar
          </Button>

          {viewModel?.canReport ? (
            <Button variant="primary" size="sm" onClick={handleOpenReportModal}>
              <AppIcon name="plus" />
              {t("incidents.reportAction")}
            </Button>
          ) : null}
        </div>
      </header>

      {viewModel ? (
        <section
          aria-label="Resumen de incidencias"
          className="bw-incidents__kpis"
        >
          <KpiCard
            label={t("incidents.statuses.open")}
            value={viewModel.openCount}
            toneClass={
              viewModel.openCount > 0
                ? "bw-incidents__kpi-value--danger"
                : undefined
            }
          />
          <KpiCard
            label={t("incidents.statuses.in_progress")}
            value={viewModel.inProgressCount}
            toneClass="bw-incidents__kpi-value--warning"
          />
          <KpiCard
            label={t("incidents.statuses.resolved")}
            value={viewModel.resolvedCount}
            toneClass="bw-incidents__kpi-value--success"
          />
        </section>
      ) : null}

      <IncidentsFilterBar filters={filters} onFiltersChange={setFilters} />

      {lastSuccessMessage ? (
        <output className="bw-incidents__feedback bw-incidents__feedback--success">
          <span className="bw-incidents__feedback-copy">
            <AppIcon name="check" />
            {lastSuccessMessage}
          </span>
          <Button
            variant="borderless"
            size="xs"
            onClick={clearMutationFeedback}
          >
            {t("common.close")}
          </Button>
        </output>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="bw-incidents__feedback bw-incidents__feedback--danger"
        >
          <span className="bw-incidents__feedback-copy">
            <AppIcon name="alert" />
            {errorMessage}
          </span>
          <Button variant="secondary" size="xs" onClick={() => void refresh()}>
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      <IncidentsListSection
        isLoading={isLoading}
        viewModel={viewModel}
        selectedIncidentId={selectedIncident?.id ?? null}
        onSelect={selectIncident}
      />

      {isReportModalOpen ? (
        <ReportIncidentModal
          key={reportDefaultExpeditionId ?? "default"}
          expeditions={todayExpeditions}
          initialExpeditionId={reportDefaultExpeditionId}
          isLoadingExpeditions={isLoadingExpeditions}
          isSubmitting={isSubmitting}
          errorMessage={mutationError}
          onClose={handleCloseReportModal}
          onSubmit={handleReportSubmit}
        />
      ) : null}

      {selectedIncident ? (
        <IncidentReliefDrawer
          key={`${selectedIncident.id}-v${selectedIncident.version}`}
          incident={selectedIncident}
          candidates={reliefCandidates}
          isLoadingCandidates={isLoadingCandidates}
          candidatesError={candidatesError}
          isSubmitting={isSubmitting}
          mutationError={mutationError}
          onClose={() => selectIncident(null)}
          onResolve={handleResolveSubmit}
        />
      ) : null}
    </div>
  );
}
