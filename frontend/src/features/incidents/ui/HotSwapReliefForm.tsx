"use client";

import { useState, type SyntheticEvent } from "react";
import { IconTool, IconUserCheck } from "@tabler/icons-react";
import {
  isIncidentResolutionStatus,
  type IncidentResolutionStatus,
  type IncidentResolvePayload,
} from "@entities/incident";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import {
  AppIcon,
  Badge,
  Checkbox,
  Select,
  Textarea,
  type SelectOption,
} from "@shared/ui/atoms";
import { AlertBanner, EmptyState, FormField } from "@shared/ui/molecules";
import type {
  DriverReliefOptionViewModel,
  IncidentCardViewModel,
  ReliefCandidatesViewModel,
  VehicleReliefOptionViewModel,
} from "../model/incidentAdapter";

export const HOT_SWAP_RELIEF_FORM_ID = "hot-swap-relief-form";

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

interface VehicleCandidatesSectionProps {
  readonly vehicles: readonly VehicleReliefOptionViewModel[];
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly selectedVehicleId: string;
  readonly disabled: boolean;
  readonly onSelect: (vehicleId: string) => void;
}

interface DriverCandidatesSectionProps {
  readonly drivers: readonly DriverReliefOptionViewModel[];
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly selectedDriverId: string;
  readonly disabled: boolean;
  readonly onSelect: (driverId: string) => void;
}

function VehicleCandidatesSection({
  vehicles,
  isLoading,
  errorMessage,
  selectedVehicleId,
  disabled,
  onSelect,
}: Readonly<VehicleCandidatesSectionProps>) {
  if (isLoading) {
    return (
      <p className="bw-incident-drawer__empty-note">{t("common.loading")}</p>
    );
  }

  if (errorMessage) {
    return <AlertBanner tone="danger">{errorMessage}</AlertBanner>;
  }

  if (vehicles.length === 0) {
    return (
      <EmptyState
        icon="fleet"
        title="No hay vehículos libres sin solapes en este tramo horario."
        compact
      />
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
            disabled={disabled}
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
  disabled,
  onSelect,
}: Readonly<DriverCandidatesSectionProps>) {
  if (isLoading || errorMessage) {
    return null;
  }

  if (drivers.length === 0) {
    return (
      <EmptyState
        icon="drivers"
        title="No hay conductores disponibles sin solapes en este tramo horario."
        compact
      />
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
            disabled={disabled}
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

export interface HotSwapReliefFormProps {
  readonly incident: IncidentCardViewModel;
  readonly candidates: ReliefCandidatesViewModel | null;
  readonly isLoadingCandidates: boolean;
  readonly candidatesError: string | null;
  readonly isSubmitting: boolean;
  readonly mutationError: string | null;
  readonly onResolve: (
    incidentId: string,
    payload: IncidentResolvePayload,
  ) => Promise<void>;
  readonly onTargetStatusChange?: (status: IncidentResolutionStatus) => void;
}

export function HotSwapReliefForm({
  incident,
  candidates,
  isLoadingCandidates,
  candidatesError,
  isSubmitting,
  mutationError,
  onResolve,
  onTargetStatusChange,
}: Readonly<HotSwapReliefFormProps>) {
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

  return (
    <form
      id={HOT_SWAP_RELIEF_FORM_ID}
      onSubmit={(event) => void handleSubmit(event)}
      className="bw-incident-drawer__form"
    >
      <div className="bw-incident-drawer__section">
        <div className="bw-incident-drawer__section-header">
          <h3 className="bw-incident-drawer__section-title">
            <AppIcon name="fleet" size={14} /> Vehículos de relevo sin solapes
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
          disabled={isSubmitting}
          onSelect={setSelectedVehicleId}
        />

        {hasOriginalVehicle ? (
          <label className="bw-incident-drawer__checkbox">
            <Checkbox
              checked={markVehicleMaintenance}
              disabled={isSubmitting}
              onChange={(event) =>
                setMarkVehicleMaintenance(event.target.checked)
              }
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
          disabled={isSubmitting}
          onSelect={setSelectedDriverId}
        />

        {hasOriginalDriver ? (
          <label className="bw-incident-drawer__checkbox">
            <Checkbox
              checked={markDriverOnLeave}
              disabled={isSubmitting}
              onChange={(event) => setMarkDriverOnLeave(event.target.checked)}
            />
            <span>
              Marcar conductor original ({incident.originalDriverLabel}) en{" "}
              <strong>baja / permiso</strong>
            </span>
          </label>
        ) : null}
      </div>

      <FormField
        id="incident-resolution-status"
        label="Acción sobre la incidencia"
      >
        {(controlProps) => (
          <Select
            {...controlProps}
            options={RESOLUTION_STATUS_OPTIONS}
            value={targetStatus}
            disabled={isSubmitting}
            onChange={(event) => {
              const nextValue = event.target.value;
              if (isIncidentResolutionStatus(nextValue)) {
                setTargetStatus(nextValue);
                onTargetStatusChange?.(nextValue);
              }
            }}
          />
        )}
      </FormField>

      <FormField
        id="incident-resolution-notes"
        label="Notas de resolución / relevo"
      >
        {(controlProps) => (
          <Textarea
            {...controlProps}
            rows={3}
            maxLength={500}
            value={resolutionNotes}
            disabled={isSubmitting}
            onChange={(event) => setResolutionNotes(event.target.value)}
            placeholder="Ej. Relevo realizado en Plaza Cataluña con unidad de reserva BUS-103."
          />
        )}
      </FormField>

      {mutationError ? (
        <AlertBanner tone="danger">{mutationError}</AlertBanner>
      ) : null}
    </form>
  );
}
