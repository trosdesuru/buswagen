"use client";

import { useEffect, useMemo, useState, type SyntheticEvent } from "react";
import type { DailyExpeditionItem } from "@entities/dispatch/model/dispatchTypes";
import type {
  IncidentCreatePayload,
  IncidentSeverity,
  IncidentType,
} from "@entities/incident/model/incidentTypes";
import { t } from "@shared/i18n";
import { AppIcon } from "@shared/ui/atoms/AppIcon";
import { Button } from "@shared/ui/atoms/Button";
import { Card } from "@shared/ui/atoms/Card";
import { Input } from "@shared/ui/atoms/Input";
import { Select, type SelectOption } from "@shared/ui/atoms/Select";
import { formatUtcTime } from "../model/incidentAdapter";

interface ReportIncidentModalProps {
  expeditions: readonly DailyExpeditionItem[];
  initialExpeditionId?: string | null;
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

const INCIDENT_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: "breakdown", label: t("incidents.types.breakdown") },
  { value: "delay", label: t("incidents.types.delay") },
  { value: "driver_absence", label: t("incidents.types.driver_absence") },
  { value: "accident", label: t("incidents.types.accident") },
  { value: "route_cut", label: t("incidents.types.route_cut") },
];

const SEVERITY_OPTIONS: readonly SelectOption[] = [
  { value: "low", label: t("incidents.severities.low") },
  { value: "medium", label: t("incidents.severities.medium") },
  { value: "high", label: t("incidents.severities.high") },
  { value: "critical", label: t("incidents.severities.critical") },
];

function formatExpeditionOption(exp: DailyExpeditionItem): string {
  const windowLabel = `${formatUtcTime(exp.planned_start)}–${formatUtcTime(exp.planned_end)}`;
  const busLabel = exp.vehicle ? exp.vehicle.fleet_code : "Sin bus";
  const driverLabel = exp.driver ? exp.driver.full_name : "Sin conductor";
  return `${exp.service_code} (${exp.line.line_code} · ${windowLabel}) — ${busLabel} · ${driverLabel}`;
}

function resolveSelectedExpeditionId(
  selectedId: string,
  initialId: string | null | undefined,
  expeditions: readonly DailyExpeditionItem[],
): string {
  if (selectedId) {
    return selectedId;
  }
  if (initialId && expeditions.some((exp) => exp.id === initialId)) {
    return initialId;
  }
  return expeditions[0]?.id ?? "";
}

function ExpeditionSelectField({
  expeditions,
  isLoading,
  selectedId,
  onChange,
}: Readonly<ExpeditionFieldProps>) {
  const options = useMemo<SelectOption[]>(
    () =>
      expeditions.map((exp) => ({
        value: exp.id,
        label: formatExpeditionOption(exp),
      })),
    [expeditions],
  );

  if (isLoading) {
    return (
      <div className="bw-incident-drawer__empty-note">
        {t("common.loading")}
      </div>
    );
  }

  if (options.length === 0) {
    return (
      <div className="bw-incidents__feedback bw-incidents__feedback--warning">
        No hay expediciones activas o programadas para hoy.
      </div>
    );
  }

  return (
    <Select
      id="incident-expedition"
      label="Expedición afectada"
      required
      options={options}
      value={selectedId}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function ReportIncidentModal({
  expeditions,
  initialExpeditionId = null,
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

  const effectiveExpeditionId = resolveSelectedExpeditionId(
    selectedExpeditionId,
    initialExpeditionId,
    reportableExpeditions,
  );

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
      className="bw-incident-modal"
    >
      <button
        type="button"
        aria-label={t("common.close")}
        disabled={isSubmitting}
        onClick={onClose}
        className="bw-incident-modal__backdrop"
      />

      <Card
        variant="elevated"
        padding="none"
        className="bw-incident-modal__panel"
      >
        <header className="bw-incident-modal__header">
          <div className="bw-incident-modal__heading">
            <span className="bw-incident-modal__icon" aria-hidden="true">
              <AppIcon name="alert" size={20} />
            </span>
            <div>
              <h2
                id="report-incident-modal-title"
                className="bw-incident-modal__title"
              >
                {t("incidents.reportAction")}
              </h2>
              <p className="bw-incident-modal__subtitle">
                Registra un parte en tiempo real asociado a una expedición de
                hoy.
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t("common.close")}
          >
            <AppIcon name="close" />
          </Button>
        </header>

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="bw-incident-modal__form"
        >
          <ExpeditionSelectField
            expeditions={reportableExpeditions}
            isLoading={isLoadingExpeditions}
            selectedId={effectiveExpeditionId}
            onChange={setSelectedExpeditionId}
          />

          <div className="bw-incident-modal__grid">
            <Select
              id="incident-type"
              label="Tipo de incidencia"
              options={INCIDENT_TYPE_OPTIONS}
              value={incidentType}
              onChange={(event) =>
                setIncidentType(event.target.value as IncidentType)
              }
            />

            <Select
              id="incident-severity"
              label="Severidad"
              options={SEVERITY_OPTIONS}
              value={severity}
              onChange={(event) =>
                setSeverity(event.target.value as IncidentSeverity)
              }
            />
          </div>

          <Input
            id="incident-title"
            label="Resumen breve (mínimo 4 caracteres)"
            required
            minLength={4}
            maxLength={140}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ej. Pérdida de presión en puerta central en Plaza Cataluña"
          />

          <div className="bw-field bw-field--full">
            <label htmlFor="incident-description" className="bw-field__label">
              Detalles operativos (opcional)
            </label>
            <textarea
              id="incident-description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Ubicación exacta, estado del pasaje o necesidad de grúa/relevo..."
              className="bw-incident-textarea"
            />
          </div>

          <label className="bw-incident-drawer__checkbox">
            <input
              type="checkbox"
              checked={markExpeditionAsIncident}
              onChange={(event) =>
                setMarkExpeditionAsIncident(event.target.checked)
              }
            />
            <span>
              Marcar inmediatamente la expedición en estado{" "}
              <strong>Incidencia</strong> en la Torre de Control
            </span>
          </label>

          {errorMessage ? (
            <div
              role="alert"
              className="bw-incidents__feedback bw-incidents__feedback--danger"
            >
              {errorMessage}
            </div>
          ) : null}

          <footer className="bw-incident-modal__footer">
            <Button
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              disabled={!canSubmit}
            >
              {t("incidents.reportAction")}
            </Button>
          </footer>
        </form>
      </Card>
    </dialog>
  );
}
