"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBus,
  IconCheck,
  IconClock,
  IconFilter,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconUser,
} from "@tabler/icons-react";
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
import { useIncidentsWorkspace } from "@features/incidents/model/useIncidentsWorkspace";
import { IncidentToneBadge } from "@features/incidents/ui/IncidentBadges";
import { IncidentReliefDrawer } from "@features/incidents/ui/IncidentReliefDrawer";
import { ReportIncidentModal } from "@features/incidents/ui/ReportIncidentModal";
import { apiRequest } from "@shared/api/client";
import { t } from "@shared/i18n";

interface IncidentsConsoleWidgetProps {
  tenant: IncidentTenantContext;
}

interface KpiCardProps {
  label: string;
  value: number;
  accentClass: string;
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

const SEVERITY_FILTER_OPTIONS: ReadonlyArray<{
  value: IncidentSeverity | "all";
  label: string;
}> = [
  { value: "all", label: "Todas las severidades" },
  { value: "critical", label: t("incidents.severities.critical") },
  { value: "high", label: t("incidents.severities.high") },
  { value: "medium", label: t("incidents.severities.medium") },
  { value: "low", label: t("incidents.severities.low") },
];

function KpiCard({ label, value, accentClass }: Readonly<KpiCardProps>) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${accentClass}`}>
        {value}
      </p>
    </div>
  );
}

function ForbiddenStateCard({ message }: Readonly<{ message: string }>) {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
        <IconShieldLock size={22} />
      </div>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-amber-800">
        {t("errors.forbiddenBadge")}
      </p>
      <h2 className="mt-1 text-base font-semibold text-slate-900">
        {t("incidents.title")}
      </h2>
      <p className="mt-1.5 text-sm text-slate-600">{message}</p>
    </section>
  );
}

function IncidentRowCard({
  item,
  isSelected,
  onSelect,
}: Readonly<IncidentRowCardProps>) {
  const cardBorder = isSelected
    ? "border-slate-900 ring-1 ring-slate-900"
    : "border-slate-200 hover:border-slate-300";

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-xs transition-colors ${cardBorder}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
              {item.serviceCode}
            </span>
            <IncidentToneBadge
              label={item.statusLabel}
              tone={item.statusTone}
              withDot
            />
            <IncidentToneBadge
              label={item.severityLabel}
              tone={item.severityTone}
            />
            <span className="text-xs font-medium text-slate-500">
              {item.typeLabel}
            </span>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {item.title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {item.lineLabel} · {item.scheduleWindow} UTC
            </p>
          </div>

          {item.description ? (
            <p className="line-clamp-2 text-xs text-slate-600">
              {item.description}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <IconBus size={14} className="text-slate-400" />
              {item.originalVehicleLabel}
              {item.replacementVehicleLabel ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <IconArrowRight size={12} />
                  {item.replacementVehicleLabel}
                </span>
              ) : null}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <IconUser size={14} className="text-slate-400" />
              {item.originalDriverLabel}
              {item.replacementDriverLabel ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <IconArrowRight size={12} />
                  {item.replacementDriverLabel}
                </span>
              ) : null}
            </span>

            <span className="inline-flex items-center gap-1 text-slate-500">
              <IconClock size={14} className="text-slate-400" />
              {item.reportedAtLabel} UTC · {item.reportedByRoleLabel}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center sm:self-center">
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              item.canResolve
                ? "bg-slate-900 text-white hover:bg-slate-800"
                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {item.canResolve ? t("incidents.resolveAction") : "Ver detalle"}
          </button>
        </div>
      </div>
    </article>
  );
}

function IncidentsFilterBar({
  filters,
  onFiltersChange,
}: Readonly<IncidentsFilterBarProps>) {
  return (
    <section
      aria-label="Filtros de incidencias"
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <IconFilter size={15} className="mr-1 text-slate-400" />
        {STATUS_FILTER_OPTIONS.map((option) => {
          const isActive = (filters.incidentStatus ?? "all") === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() =>
                onFiltersChange({
                  ...filters,
                  incidentStatus:
                    option.value === "all" ? undefined : option.value,
                })
              }
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <label
          htmlFor="incidents-severity-filter"
          className="text-xs font-medium text-slate-500"
        >
          Severidad
        </label>
        <select
          id="incidents-severity-filter"
          value={filters.severity ?? "all"}
          onChange={(event) => {
            const value = event.target.value as IncidentSeverity | "all";
            onFiltersChange({
              ...filters,
              severity: value === "all" ? undefined : value,
            });
          }}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
        >
          {SEVERITY_FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </section>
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
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        {t("common.loading")}
      </div>
    );
  }

  const items = viewModel?.items ?? [];
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-medium text-slate-700">
          {t("incidents.emptyList")}
        </p>
      </div>
    );
  }

  return (
    <section aria-label="Listado de incidencias" className="space-y-3">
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
  const [todayExpeditions, setTodayExpeditions] = useState<
    DailyExpeditionItem[]
  >([]);
  const [isLoadingExpeditions, setIsLoadingExpeditions] =
    useState<boolean>(false);

  const stableTenant = useMemo<IncidentTenantContext>(
    () => ({ orgSlug: tenant.orgSlug, role: tenant.role }),
    [tenant.orgSlug, tenant.role],
  );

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
    clearMutationFeedback();
    setIsReportModalOpen(true);
  }, [clearMutationFeedback]);

  const handleReportSubmit = useCallback(
    async (payload: IncidentCreatePayload) => {
      const created = await reportIncident(payload);
      if (created !== null) {
        setIsReportModalOpen(false);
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
      <div className="py-8">
        <ForbiddenStateCard
          message={errorMessage ?? t("errors.forbiddenDefault")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {t("incidents.title")}
            </h1>
            {viewModel ? (
              <IncidentToneBadge
                label={viewModel.openBadgeLabel}
                tone={viewModel.openCount > 0 ? "danger" : "success"}
                withDot
              />
            ) : null}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {viewModel ? viewModel.subtitle : t("incidents.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <IconRefresh size={15} />
            Actualizar
          </button>

          {viewModel?.canReport ? (
            <button
              type="button"
              onClick={handleOpenReportModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <IconPlus size={15} />
              {t("incidents.reportAction")}
            </button>
          ) : null}
        </div>
      </header>

      {viewModel ? (
        <section
          aria-label="Resumen de incidencias"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <KpiCard
            label={t("incidents.statuses.open")}
            value={viewModel.openCount}
            accentClass={
              viewModel.openCount > 0 ? "text-rose-600" : "text-slate-900"
            }
          />
          <KpiCard
            label={t("incidents.statuses.in_progress")}
            value={viewModel.inProgressCount}
            accentClass="text-amber-600"
          />
          <KpiCard
            label={t("incidents.statuses.resolved")}
            value={viewModel.resolvedCount}
            accentClass="text-emerald-600"
          />
        </section>
      ) : null}

      <IncidentsFilterBar filters={filters} onFiltersChange={setFilters} />

      {lastSuccessMessage ? (
        <output className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span className="inline-flex items-center gap-2">
            <IconCheck size={15} />
            {lastSuccessMessage}
          </span>
          <button
            type="button"
            onClick={clearMutationFeedback}
            className="text-emerald-700 underline-offset-2 hover:underline"
          >
            {t("common.close")}
          </button>
        </output>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          <span className="inline-flex items-center gap-2">
            <IconAlertTriangle size={15} />
            {errorMessage}
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
          >
            {t("common.retry")}
          </button>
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
          expeditions={todayExpeditions}
          isLoadingExpeditions={isLoadingExpeditions}
          isSubmitting={isSubmitting}
          errorMessage={mutationError}
          onClose={() => setIsReportModalOpen(false)}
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
