"use client";

import { useEffect, useMemo, useState, type SyntheticEvent } from "react";
import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import type { DailyExpeditionItem } from "@entities/dispatch/model/dispatchTypes";
import type {
  IncidentCreatePayload,
  IncidentSeverity,
  IncidentType,
} from "@entities/incident/model/incidentTypes";
import { t } from "@shared/i18n";
import { formatUtcTime } from "../model/incidentAdapter";

interface ReportIncidentModalProps {
  expeditions: readonly DailyExpeditionItem[];
  isLoadingExpeditions: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: IncidentCreatePayload) => Promise<void>;
}

interface ExpeditionFieldProps {
  expeditions: readonly DailyExpeditionItem[];
  isLoading: boolean;
  selectedId: string;
  onChange: (expeditionId: string) => void;
}

const INCIDENT_TYPE_OPTIONS: readonly IncidentType[] = [
  "breakdown",
  "delay",
  "driver_absence",
  "accident",
  "route_cut",
];

const SEVERITY_OPTIONS: readonly IncidentSeverity[] = [
  "low",
  "medium",
  "high",
  "critical",
];

function formatExpeditionOption(exp: DailyExpeditionItem): string {
  const windowLabel = `${formatUtcTime(exp.planned_start)}–${formatUtcTime(exp.planned_end)}`;
  const busLabel = exp.vehicle ? exp.vehicle.fleet_code : "Sin bus";
  const driverLabel = exp.driver ? exp.driver.full_name : "Sin conductor";
  return `${exp.service_code} (${exp.line.line_code} · ${windowLabel}) — ${busLabel} · ${driverLabel}`;
}

function ExpeditionSelectField({
  expeditions,
  isLoading,
  selectedId,
  onChange,
}: Readonly<ExpeditionFieldProps>) {
  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
        {t("common.loading")}
      </div>
    );
  }

  if (expeditions.length === 0) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
        No hay expediciones activas o programadas para hoy.
      </div>
    );
  }

  return (
    <select
      id="incident-expedition"
      value={selectedId}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
    >
      {expeditions.map((exp) => (
        <option key={exp.id} value={exp.id}>
          {formatExpeditionOption(exp)}
        </option>
      ))}
    </select>
  );
}

export function ReportIncidentModal({
  expeditions,
  isLoadingExpeditions,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: Readonly<ReportIncidentModalProps>) {
  const reportableExpeditions = useMemo(
    () =>
      expeditions.filter(
        (exp) => exp.status !== "completed" && exp.status !== "cancelled",
      ),
    [expeditions],
  );

  const [selectedExpeditionId, setSelectedExpeditionId] = useState<string>("");
  const [incidentType, setIncidentType] = useState<IncidentType>("breakdown");
  const [severity, setSeverity] = useState<IncidentSeverity>("high");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [markExpeditionAsIncident, setMarkExpeditionAsIncident] =
    useState<boolean>(true);

  const effectiveExpeditionId =
    selectedExpeditionId || reportableExpeditions[0]?.id || "";

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSubmitting, onClose]);

  const trimmedTitle = title.trim();
  const canSubmit =
    !isSubmitting &&
    !isLoadingExpeditions &&
    effectiveExpeditionId.length > 0 &&
    trimmedTitle.length >= 4;

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    const cleanedDescription = description.trim();
    await onSubmit({
      expedition_id: effectiveExpeditionId,
      incident_type: incidentType,
      severity,
      title: trimmedTitle,
      description: cleanedDescription.length > 0 ? cleanedDescription : null,
      mark_expedition_as_incident: markExpeditionAsIncident,
    });
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="report-incident-modal-title"
      className="fixed inset-0 z-50 m-0 flex h-screen max-h-none w-screen max-w-none items-center justify-center border-0 bg-transparent p-4"
    >
      <button
        type="button"
        aria-label={t("common.close")}
        disabled={isSubmitting}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <IconAlertTriangle size={20} stroke={1.8} />
            </div>
            <div>
              <h2
                id="report-incident-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {t("incidents.reportAction")}
              </h2>
              <p className="text-xs text-slate-500">
                Registra un parte en tiempo real asociado a una expedición de
                hoy.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t("common.close")}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <IconX size={18} />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="p-6">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="incident-expedition"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Expedición afectada
              </label>
              <ExpeditionSelectField
                expeditions={reportableExpeditions}
                isLoading={isLoadingExpeditions}
                selectedId={effectiveExpeditionId}
                onChange={setSelectedExpeditionId}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="incident-type"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Tipo de incidencia
                </label>
                <select
                  id="incident-type"
                  value={incidentType}
                  onChange={(event) =>
                    setIncidentType(event.target.value as IncidentType)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  {INCIDENT_TYPE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {t(`incidents.types.${option}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="incident-severity"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Severidad
                </label>
                <select
                  id="incident-severity"
                  value={severity}
                  onChange={(event) =>
                    setSeverity(event.target.value as IncidentSeverity)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  {SEVERITY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {t(`incidents.severities.${option}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="incident-title"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Resumen breve (mínimo 4 caracteres)
              </label>
              <input
                id="incident-title"
                type="text"
                required
                minLength={4}
                maxLength={140}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ej. Pérdida de presión en puerta central en Plaza Cataluña"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="incident-description"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Detalles operativos (opcional)
              </label>
              <textarea
                id="incident-description"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Ubicación exacta, estado del pasaje o necesidad de grúa/relevo..."
                className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={markExpeditionAsIncident}
                onChange={(event) =>
                  setMarkExpeditionAsIncident(event.target.checked)
                }
                className="h-4 w-4 rounded border-slate-300 text-slate-900"
              />
              <span>
                Marcar inmediatamente la expedición en estado{" "}
                <strong>Incidencia</strong> en la Torre de Control
              </span>
            </label>

            {errorMessage ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
              >
                {errorMessage}
              </div>
            ) : null}
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? t("common.saving") : t("incidents.reportAction")}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
