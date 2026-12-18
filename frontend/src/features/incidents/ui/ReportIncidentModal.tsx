"use client";

import { useMemo, useState, type SyntheticEvent } from "react";
import type { DailyExpeditionItem } from "@entities/dispatch";
import {
  isIncidentSeverity,
  isIncidentType,
  type IncidentCreatePayload,
  type IncidentSeverity,
  type IncidentType,
} from "@entities/incident";
import { t } from "@shared/i18n";
import { formatOperationalTime } from "@shared/lib/date";
import {
  AppIcon,
  Button,
  Checkbox,
  Input,
  Select,
  Textarea,
  type SelectOption,
} from "@shared/ui/atoms";
import { AlertBanner, FormField } from "@shared/ui/molecules";
import { Modal } from "@shared/ui/organisms";

const REPORT_INCIDENT_FORM_ID = "report-incident-form";

export interface ReportIncidentModalProps {
  readonly expeditions: readonly DailyExpeditionItem[];
  readonly initialExpeditionId?: string | null;
  readonly isLoadingExpeditions: boolean;
  readonly isSubmitting: boolean;
  readonly errorMessage: string | null;
  readonly onClose: () => void;
  readonly onSubmit: (payload: IncidentCreatePayload) => Promise<void>;
}

interface ExpeditionFieldProps {
  readonly expeditions: readonly DailyExpeditionItem[];
  readonly isLoading: boolean;
  readonly selectedId: string;
  readonly disabled: boolean;
  readonly onChange: (expeditionId: string) => void;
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
  const windowLabel = `${formatOperationalTime(exp.planned_start)}–${formatOperationalTime(exp.planned_end)}`;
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
  disabled,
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
      <p className="bw-incident-drawer__empty-note">{t("common.loading")}</p>
    );
  }

  if (options.length === 0) {
    return (
      <AlertBanner tone="warning" live="off">
        No hay expediciones activas o programadas para hoy.
      </AlertBanner>
    );
  }

  return (
    <FormField id="incident-expedition" label="Expedición afectada" required>
      {(controlProps) => (
        <Select
          {...controlProps}
          options={options}
          value={selectedId}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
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

  const modalFooter = (
    <>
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
        form={REPORT_INCIDENT_FORM_ID}
        variant="primary"
        size="sm"
        isLoading={isSubmitting}
        disabled={!canSubmit}
      >
        {t("incidents.reportAction")}
      </Button>
    </>
  );

  return (
    <Modal
      open
      size="md"
      title={t("incidents.reportAction")}
      subtitle="Registra un parte en tiempo real asociado a una expedición de hoy."
      leading={
        <span className="bw-incident-modal__icon" aria-hidden="true">
          <AppIcon name="alert" size={20} />
        </span>
      }
      closeLabel={t("common.close")}
      closeDisabled={isSubmitting}
      footer={modalFooter}
      onClose={onClose}
    >
      <form
        id={REPORT_INCIDENT_FORM_ID}
        onSubmit={(event) => void handleSubmit(event)}
        className="bw-incident-drawer__form"
      >
        <ExpeditionSelectField
          expeditions={reportableExpeditions}
          isLoading={isLoadingExpeditions}
          selectedId={effectiveExpeditionId}
          disabled={isSubmitting}
          onChange={setSelectedExpeditionId}
        />

        <div className="bw-incident-modal__grid">
          <FormField id="incident-type" label="Tipo de incidencia">
            {(controlProps) => (
              <Select
                {...controlProps}
                options={INCIDENT_TYPE_OPTIONS}
                value={incidentType}
                disabled={isSubmitting}
                onChange={(event) => {
                  const nextType = event.target.value;
                  if (isIncidentType(nextType)) {
                    setIncidentType(nextType);
                  }
                }}
              />
            )}
          </FormField>

          <FormField id="incident-severity" label="Severidad">
            {(controlProps) => (
              <Select
                {...controlProps}
                options={SEVERITY_OPTIONS}
                value={severity}
                disabled={isSubmitting}
                onChange={(event) => {
                  const nextSeverity = event.target.value;
                  if (isIncidentSeverity(nextSeverity)) {
                    setSeverity(nextSeverity);
                  }
                }}
              />
            )}
          </FormField>
        </div>

        <FormField
          id="incident-title"
          label="Resumen breve (mínimo 4 caracteres)"
          required
        >
          {(controlProps) => (
            <Input
              {...controlProps}
              minLength={4}
              maxLength={140}
              value={title}
              disabled={isSubmitting}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ej. Pérdida de presión en puerta central en Plaza Cataluña"
            />
          )}
        </FormField>

        <FormField
          id="incident-description"
          label="Detalles operativos (opcional)"
        >
          {(controlProps) => (
            <Textarea
              {...controlProps}
              rows={3}
              maxLength={500}
              value={description}
              disabled={isSubmitting}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Ubicación exacta, estado del pasaje o necesidad de grúa/relevo..."
            />
          )}
        </FormField>

        <label className="bw-incident-drawer__checkbox">
          <Checkbox
            checked={markExpeditionAsIncident}
            disabled={isSubmitting}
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
          <AlertBanner tone="danger">{errorMessage}</AlertBanner>
        ) : null}
      </form>
    </Modal>
  );
}
