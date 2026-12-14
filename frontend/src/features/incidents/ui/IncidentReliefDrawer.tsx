"use client";

import { useState, type ReactNode, type SyntheticEvent } from "react";
import {
  IconClock,
  IconShieldLock,
  IconTool,
  IconUserCheck,
} from "@tabler/icons-react";
import type {
  IncidentResolutionStatus,
  IncidentResolvePayload,
} from "@entities/incident/model/incidentTypes";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon } from "@shared/ui/atoms/AppIcon";
import { Badge } from "@shared/ui/atoms/Badge";
import { Button } from "@shared/ui/atoms/Button";
import { Select, type SelectOption } from "@shared/ui/atoms/Select";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import type {
  DriverReliefOptionViewModel,
  IncidentCardViewModel,
  ReliefCandidatesViewModel,
  VehicleReliefOptionViewModel,
} from "../model/incidentAdapter";
import { IncidentToneBadge } from "./IncidentBadges";

interface IncidentReliefDrawerProps {
  incident: IncidentCardViewModel;
  candidates: ReliefCandidatesViewModel | null;
  isLoadingCandidates: boolean;
  candidatesError: string | null;
  isSubmitting: boolean;
  mutationError: string | null;
  onClose: () => void;
  onResolve: (
    incidentId: string,
    payload: IncidentResolvePayload,
  ) => Promise<void>;
}

interface VehicleCandidatesSectionProps {
  vehicles: readonly VehicleReliefOptionViewModel[];
  isLoading: boolean;
  errorMessage: string | null;
  selectedVehicleId: string;
  onSelect: (vehicleId: string) => void;
}

interface DriverCandidatesSectionProps {
  drivers: readonly DriverReliefOptionViewModel[];
  isLoading: boolean;
  errorMessage: string | null;
  selectedDriverId: string;
  onSelect: (driverId: string) => void;
}

interface HotSwapFormProps {
  incident: IncidentCardViewModel;
  candidates: ReliefCandidatesViewModel | null;
  isLoadingCandidates: boolean;
  candidatesError: string | null;
  mutationError: string | null;
  targetStatus: IncidentResolutionStatus;
  selectedVehicleId: string;
  selectedDriverId: string;
  markVehicleMaintenance: boolean;
  markDriverOnLeave: boolean;
  resolutionNotes: string;
  onTargetStatusChange: (status: IncidentResolutionStatus) => void;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectDriver: (driverId: string) => void;
  onToggleMaintenance: (checked: boolean) => void;
  onToggleOnLeave: (checked: boolean) => void;
  onNotesChange: (notes: string) => void;
  onSubmit: (event: SyntheticEvent<HTMLFormElement>) => void;
}

const RESOLUTION_STATUS_OPTIONS: readonly SelectOption[] = [
  {
    value: "resolved",
    label: "Resolver incidencia y restaurar expedición",
  },
  {
    value: "in_progress",
    label: "Dejar en gestión (aplicar cambios parciales)",
  },
];

function getSubmitButtonLabel(
  isSubmitting: boolean,
  targetStatus: IncidentResolutionStatus,
): string {
  if (isSubmitting) {
    return t("common.saving");
  }
  if (targetStatus === "resolved") {
    return "Aplicar relevo y resolver";
  }
  return "Guardar en gestión";
}

function VehicleCandidatesSection({
  vehicles,
  isLoading,
  errorMessage,
  selectedVehicleId,
  onSelect,
}: Readonly<VehicleCandidatesSectionProps>) {
  if (isLoading) {
    return (
      <p className="bw-incident-drawer__empty-note">{t("common.loading")}</p>
    );
  }

  if (errorMessage) {
    return (
      <div className="bw-incidents__feedback bw-incidents__feedback--danger">
        {errorMessage}
      </div>
    );
  }

  if (vehicles.length === 0) {
    return (
      <p className="bw-incident-drawer__empty-note">
        No hay vehículos libres sin solapes en este tramo horario.
      </p>
    );
  }

  return (
    <div className="bw-incident-drawer__candidates">
      {vehicles.map((option) => {
        const isSelected = selectedVehicleId === option.vehicleId;
        return (
          <button
            key={option.vehicleId}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(isSelected ? "" : option.vehicleId)}
            className={cn(
              "bw-incident-drawer__candidate",
              isSelected && "bw-incident-drawer__candidate--selected",
            )}
          >
            <div className="bw-incident-drawer__candidate-main">
              <div className="bw-incident-drawer__candidate-heading">
                <span className="bw-incident-drawer__candidate-code">
                  {option.fleetCode}
                </span>
                <span className="bw-incident-drawer__candidate-meta">
                  {option.plateNumber} · {option.modelName}
                </span>
              </div>
              <p className="bw-incident-drawer__candidate-reason">
                {option.reason}
              </p>
            </div>
            <div className="bw-incident-drawer__candidate-aside">
              {option.recommended ? (
                <Badge tone="success" label="Recomendado" />
              ) : null}
              <span className="bw-incident-drawer__candidate-meta">
                {option.depotName} · {option.capacityLabel}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function DriverCandidatesSection({
  drivers,
  isLoading,
  errorMessage,
  selectedDriverId,
  onSelect,
}: Readonly<DriverCandidatesSectionProps>) {
  if (isLoading || errorMessage) {
    return null;
  }

  if (drivers.length === 0) {
    return (
      <p className="bw-incident-drawer__empty-note">
        No hay conductores disponibles sin solapes en este tramo horario.
      </p>
    );
  }

  return (
    <div className="bw-incident-drawer__candidates">
      {drivers.map((option) => {
        const isSelected = selectedDriverId === option.driverId;
        return (
          <button
            key={option.driverId}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(isSelected ? "" : option.driverId)}
            className={cn(
              "bw-incident-drawer__candidate",
              isSelected && "bw-incident-drawer__candidate--selected",
            )}
          >
            <div className="bw-incident-drawer__candidate-main">
              <div className="bw-incident-drawer__candidate-heading">
                <span className="bw-incident-drawer__candidate-code">
                  {option.fullName}
                </span>
                <span className="bw-incident-drawer__candidate-meta">
                  {option.employeeCode}
                </span>
              </div>
              <p className="bw-incident-drawer__candidate-reason">
                {option.reason}
              </p>
            </div>
            <div className="bw-incident-drawer__candidate-aside">
              {option.recommended ? (
                <Badge tone="success" label="Recomendado" />
              ) : null}
              <span className="bw-incident-drawer__candidate-meta">
                Carga mes: {option.monthlyHoursLabel}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function ResolvedSummarySection({
  incident,
}: Readonly<{ incident: IncidentCardViewModel }>) {
  return (
    <section className="bw-incident-drawer__resolved-box">
      <div className="bw-incident-drawer__resolved-header">
        <span className="bw-incidents__feedback-copy">
          <AppIcon name="check" />
          <span>Incidencia resuelta</span>
        </span>
        {incident.resolvedAtLabel ? (
          <span className="bw-incident-drawer__candidate-meta">
            Cierre {incident.resolvedAtLabel} UTC
          </span>
        ) : null}
      </div>

      <dl className="bw-incident-drawer__resolved-grid">
        <div>
          <dt>Vehículo de relevo</dt>
          <dd>
            {incident.replacementVehicleLabel ?? "Sin sustitución de unidad"}
          </dd>
        </div>
        <div>
          <dt>Conductor de relevo</dt>
          <dd>
            {incident.replacementDriverLabel ?? "Sin sustitución de conductor"}
          </dd>
        </div>
      </dl>

      {incident.resolutionNotes ? (
        <p className="bw-incident-drawer__resolved-notes">
          {incident.resolutionNotes}
        </p>
      ) : null}
    </section>
  );
}

function ReadOnlyNoticeSection() {
  return (
    <section className="bw-incident-drawer__readonly">
      <IconShieldLock size={18} stroke={1.75} aria-hidden="true" />
      <div>
        <p className="bw-incident-drawer__readonly-title">
          {t("common.readOnlyMode")}
        </p>
        <p>
          Solo Jefatura de Tráfico, Inspección o Dirección pueden ejecutar
          relevos en caliente y cerrar incidencias.
        </p>
      </div>
    </section>
  );
}

function HotSwapReliefForm({
  incident,
  candidates,
  isLoadingCandidates,
  candidatesError,
  mutationError,
  targetStatus,
  selectedVehicleId,
  selectedDriverId,
  markVehicleMaintenance,
  markDriverOnLeave,
  resolutionNotes,
  onTargetStatusChange,
  onSelectVehicle,
  onSelectDriver,
  onToggleMaintenance,
  onToggleOnLeave,
  onNotesChange,
  onSubmit,
}: Readonly<HotSwapFormProps>) {
  const hasOriginalVehicle = incident.raw.original_vehicle_id !== null;
  const hasOriginalDriver = incident.raw.original_driver_id !== null;

  return (
    <form
      id="hot-swap-relief-form"
      onSubmit={onSubmit}
      className="bw-incident-drawer__form"
    >
      <div className="bw-incident-drawer__section">
        <div className="bw-incident-drawer__section-header">
          <h3 className="bw-incident-drawer__section-title">
            <AppIcon name="fleet" size={14} />
            Vehículos de relevo sin solapes
          </h3>
          {candidates ? (
            <span className="bw-incident-drawer__depot-tag">
              Base: {candidates.targetDepot}
            </span>
          ) : null}
        </div>

        <VehicleCandidatesSection
          vehicles={candidates?.vehicles ?? []}
          isLoading={isLoadingCandidates}
          errorMessage={candidatesError}
          selectedVehicleId={selectedVehicleId}
          onSelect={onSelectVehicle}
        />

        {hasOriginalVehicle ? (
          <label className="bw-incident-drawer__checkbox">
            <input
              type="checkbox"
              checked={markVehicleMaintenance}
              onChange={(event) => onToggleMaintenance(event.target.checked)}
            />
            <IconTool size={15} stroke={1.75} aria-hidden="true" />
            <span>
              Enviar unidad afectada ({incident.originalVehicleLabel}) a{" "}
              <strong>Taller</strong>
            </span>
          </label>
        ) : null}
      </div>

      <div className="bw-incident-drawer__section">
        <h3 className="bw-incident-drawer__section-title">
          <IconUserCheck size={15} stroke={1.75} aria-hidden="true" />
          Conductores de relevo disponibles
        </h3>

        <DriverCandidatesSection
          drivers={candidates?.drivers ?? []}
          isLoading={isLoadingCandidates}
          errorMessage={candidatesError}
          selectedDriverId={selectedDriverId}
          onSelect={onSelectDriver}
        />

        {hasOriginalDriver ? (
          <label className="bw-incident-drawer__checkbox">
            <input
              type="checkbox"
              checked={markDriverOnLeave}
              onChange={(event) => onToggleOnLeave(event.target.checked)}
            />
            <span>
              Marcar conductor original ({incident.originalDriverLabel}) en{" "}
              <strong>baja / permiso</strong>
            </span>
          </label>
        ) : null}
      </div>

      <Select
        id="incident-resolution-status"
        label="Acción sobre la incidencia"
        options={RESOLUTION_STATUS_OPTIONS}
        value={targetStatus}
        onChange={(event) =>
          onTargetStatusChange(event.target.value as IncidentResolutionStatus)
        }
      />

      <div className="bw-field bw-field--full">
        <label htmlFor="incident-resolution-notes" className="bw-field__label">
          Notas de resolución / relevo
        </label>
        <textarea
          id="incident-resolution-notes"
          rows={3}
          maxLength={500}
          value={resolutionNotes}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder="Ej. Relevo realizado en Plaza Cataluña con unidad de reserva BUS-103."
          className="bw-incident-textarea"
        />
      </div>

      {mutationError ? (
        <div
          role="alert"
          className="bw-incidents__feedback bw-incidents__feedback--danger"
        >
          {mutationError}
        </div>
      ) : null}
    </form>
  );
}

export function IncidentReliefDrawer({
  incident,
  candidates,
  isLoadingCandidates,
  candidatesError,
  isSubmitting,
  mutationError,
  onClose,
  onResolve,
}: Readonly<IncidentReliefDrawerProps>) {
  const [targetStatus, setTargetStatus] =
    useState<IncidentResolutionStatus>("resolved");
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");
  const [markVehicleMaintenance, setMarkVehicleMaintenance] = useState<boolean>(
    incident.incidentType === "breakdown",
  );
  const [markDriverOnLeave, setMarkDriverOnLeave] = useState<boolean>(
    incident.incidentType === "driver_absence",
  );
  const [resolutionNotes, setResolutionNotes] = useState<string>(
    incident.resolutionNotes ?? "",
  );

  const hasOriginalVehicle = incident.raw.original_vehicle_id !== null;
  const hasOriginalDriver = incident.raw.original_driver_id !== null;

  function handleSafeClose(): void {
    if (!isSubmitting) {
      onClose();
    }
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!incident.canResolve || isSubmitting) {
      return;
    }

    const cleanedNotes = resolutionNotes.trim();
    await onResolve(incident.id, {
      status: targetStatus,
      replacement_vehicle_id: selectedVehicleId || null,
      replacement_driver_id: selectedDriverId || null,
      mark_original_vehicle_maintenance:
        hasOriginalVehicle && markVehicleMaintenance,
      mark_original_driver_on_leave: hasOriginalDriver && markDriverOnLeave,
      resolution_notes: cleanedNotes.length > 0 ? cleanedNotes : null,
      expected_version: incident.version,
    });
  }

  let bodySection: ReactNode;
  if (incident.isResolved) {
    bodySection = <ResolvedSummarySection incident={incident} />;
  } else if (incident.canResolve) {
    bodySection = (
      <HotSwapReliefForm
        incident={incident}
        candidates={candidates}
        isLoadingCandidates={isLoadingCandidates}
        candidatesError={candidatesError}
        mutationError={mutationError}
        targetStatus={targetStatus}
        selectedVehicleId={selectedVehicleId}
        selectedDriverId={selectedDriverId}
        markVehicleMaintenance={markVehicleMaintenance}
        markDriverOnLeave={markDriverOnLeave}
        resolutionNotes={resolutionNotes}
        onTargetStatusChange={setTargetStatus}
        onSelectVehicle={setSelectedVehicleId}
        onSelectDriver={setSelectedDriverId}
        onToggleMaintenance={setMarkVehicleMaintenance}
        onToggleOnLeave={setMarkDriverOnLeave}
        onNotesChange={setResolutionNotes}
        onSubmit={(event) => void handleSubmit(event)}
      />
    );
  } else {
    bodySection = <ReadOnlyNoticeSection />;
  }

  const drawerSubtitle = (
    <>
      <span className="bw-incidents__service-code">{incident.serviceCode}</span>
      <IncidentToneBadge
        label={incident.statusLabel}
        tone={incident.statusTone}
      />
      <IncidentToneBadge
        label={incident.severityLabel}
        tone={incident.severityTone}
      />
      <span>
        {incident.lineLabel} · {incident.scheduleWindow} UTC
      </span>
    </>
  );

  const drawerFooter = (
    <div className="bw-incident-drawer__footer">
      <Button
        variant="secondary"
        size="sm"
        onClick={handleSafeClose}
        disabled={isSubmitting}
      >
        {t("common.close")}
      </Button>

      {incident.canResolve ? (
        <Button
          type="submit"
          form="hot-swap-relief-form"
          variant="primary"
          size="sm"
          isLoading={isSubmitting}
          disabled={isSubmitting}
        >
          {getSubmitButtonLabel(isSubmitting, targetStatus)}
        </Button>
      ) : null}
    </div>
  );

  return (
    <SideDrawer
      title={incident.title}
      subtitle={drawerSubtitle}
      closeLabel={t("common.close")}
      className="bw-incident-drawer"
      footer={drawerFooter}
      onClose={handleSafeClose}
    >
      <section className="bw-incident-drawer__summary">
        <div className="bw-incident-drawer__summary-meta">
          <span>
            {incident.typeLabel} · Reportada por{" "}
            <strong>{incident.reportedByRoleLabel}</strong>
          </span>
          <span className="bw-incidents__meta-item tabular-nums">
            <IconClock size={14} stroke={1.75} aria-hidden="true" />
            {incident.reportedAtLabel} UTC · v{incident.version}
          </span>
        </div>

        {incident.description ? (
          <p className="bw-incident-drawer__description">
            {incident.description}
          </p>
        ) : null}

        <div className="bw-incident-drawer__resources">
          <div className="bw-incident-drawer__resource-item">
            <AppIcon name="fleet" size={15} />
            <span>{incident.originalVehicleLabel}</span>
          </div>
          <div className="bw-incident-drawer__resource-item">
            <AppIcon name="profile" size={15} />
            <span>{incident.originalDriverLabel}</span>
          </div>
        </div>
      </section>

      {bodySection}
    </SideDrawer>
  );
}
