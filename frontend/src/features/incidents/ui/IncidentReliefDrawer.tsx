"use client";

import { useEffect, useState, type SyntheticEvent } from "react";
import {
  IconBus,
  IconCheck,
  IconClock,
  IconShieldLock,
  IconSparkles,
  IconTool,
  IconUser,
  IconUserCheck,
  IconX,
} from "@tabler/icons-react";
import type {
  IncidentResolutionStatus,
  IncidentResolvePayload,
} from "@entities/incident/model/incidentTypes";
import { t } from "@shared/i18n";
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
    return <p className="text-xs text-slate-500">{t("common.loading")}</p>;
  }

  if (errorMessage) {
    return (
      <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
        {errorMessage}
      </p>
    );
  }

  if (vehicles.length === 0) {
    return (
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        No hay vehículos libres sin solapes en este tramo horario.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {vehicles.map((option) => {
        const isSelected = selectedVehicleId === option.vehicleId;
        const containerClasses = isSelected
          ? "border-slate-900 bg-slate-900/5 ring-1 ring-slate-900"
          : "border-slate-200 bg-white hover:border-slate-300";

        return (
          <button
            key={option.vehicleId}
            type="button"
            onClick={() => onSelect(isSelected ? "" : option.vehicleId)}
            className={`w-full rounded-xl border p-3 text-left transition-colors ${containerClasses}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {option.fleetCode}
                  </span>
                  <span className="text-xs text-slate-500">
                    {option.plateNumber} · {option.modelName}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{option.reason}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {option.recommended ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <IconSparkles size={12} />
                    Recomendado
                  </span>
                ) : null}
                <span className="text-[11px] font-medium text-slate-500">
                  {option.depotName} · {option.capacityLabel}
                </span>
              </div>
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
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        No hay conductores disponibles sin solapes en este tramo horario.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {drivers.map((option) => {
        const isSelected = selectedDriverId === option.driverId;
        const containerClasses = isSelected
          ? "border-slate-900 bg-slate-900/5 ring-1 ring-slate-900"
          : "border-slate-200 bg-white hover:border-slate-300";

        return (
          <button
            key={option.driverId}
            type="button"
            onClick={() => onSelect(isSelected ? "" : option.driverId)}
            className={`w-full rounded-xl border p-3 text-left transition-colors ${containerClasses}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {option.fullName}
                  </span>
                  <span className="text-xs text-slate-500">
                    {option.employeeCode}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{option.reason}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {option.recommended ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <IconSparkles size={12} />
                    Recomendado
                  </span>
                ) : null}
                <span className="text-[11px] font-medium text-slate-500">
                  Carga mes: {option.monthlyHoursLabel}
                </span>
              </div>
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
    <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
        <IconCheck size={16} />
        <span>Incidencia resuelta</span>
        {incident.resolvedAtLabel ? (
          <span className="ml-auto text-xs font-normal text-emerald-700">
            Cierre {incident.resolvedAtLabel} UTC
          </span>
        ) : null}
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-emerald-950 sm:grid-cols-2">
        <div>
          <dt className="text-emerald-700">Vehículo de relevo</dt>
          <dd className="font-medium">
            {incident.replacementVehicleLabel ?? "Sin sustitución de unidad"}
          </dd>
        </div>
        <div>
          <dt className="text-emerald-700">Conductor de relevo</dt>
          <dd className="font-medium">
            {incident.replacementDriverLabel ?? "Sin sustitución de conductor"}
          </dd>
        </div>
      </dl>

      {incident.resolutionNotes ? (
        <p className="mt-3 rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-700">
          {incident.resolutionNotes}
        </p>
      ) : null}
    </section>
  );
}

function ReadOnlyNoticeSection() {
  return (
    <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
      <IconShieldLock size={18} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-semibold">{t("common.readOnlyMode")}</p>
        <p className="mt-0.5 text-amber-800">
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
    <form id="hot-swap-relief-form" onSubmit={onSubmit} className="space-y-5">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <IconBus size={15} />
            Vehículos de relevo sin solapes
          </h3>
          {candidates ? (
            <span className="text-[11px] text-slate-500">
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
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={markVehicleMaintenance}
              onChange={(event) => onToggleMaintenance(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900"
            />
            <IconTool size={14} className="text-slate-500" />
            <span>
              Enviar unidad afectada ({incident.originalVehicleLabel}) a{" "}
              <strong>Taller</strong>
            </span>
          </label>
        ) : null}
      </div>

      <div className="space-y-2.5">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <IconUserCheck size={15} />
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
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={markDriverOnLeave}
              onChange={(event) => onToggleOnLeave(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900"
            />
            <span>
              Marcar conductor original ({incident.originalDriverLabel}) en{" "}
              <strong>baja / permiso</strong>
            </span>
          </label>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4">
        <div>
          <label
            htmlFor="incident-resolution-status"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Acción sobre la incidencia
          </label>
          <select
            id="incident-resolution-status"
            value={targetStatus}
            onChange={(event) =>
              onTargetStatusChange(
                event.target.value as IncidentResolutionStatus,
              )
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="resolved">
              Resolver incidencia y restaurar expedición
            </option>
            <option value="in_progress">
              Dejar en gestión (aplicar cambios parciales)
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="incident-resolution-notes"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Notas de resolución / relevo
          </label>
          <textarea
            id="incident-resolution-notes"
            rows={3}
            maxLength={500}
            value={resolutionNotes}
            onChange={(event) => onNotesChange(event.target.value)}
            placeholder="Ej. Relevo realizado en Plaza Cataluña con unidad de reserva BUS-103."
            className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {mutationError ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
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

  let bodySection: React.ReactNode;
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

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="incident-drawer-title"
      className="fixed inset-0 z-50 m-0 flex h-screen max-h-none w-screen max-w-none justify-end border-0 bg-transparent p-0"
    >
      <button
        type="button"
        aria-label={t("common.close")}
        disabled={isSubmitting}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
      />

      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white/95 shadow-2xl backdrop-blur-md">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
                {incident.serviceCode}
              </span>
              <IncidentToneBadge
                label={incident.statusLabel}
                tone={incident.statusTone}
                withDot
              />
              <IncidentToneBadge
                label={incident.severityLabel}
                tone={incident.severityTone}
              />
            </div>
            <h2
              id="incident-drawer-title"
              className="mt-2 text-base font-semibold text-slate-900"
            >
              {incident.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {incident.lineLabel} · {incident.scheduleWindow} UTC
            </p>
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
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                {incident.typeLabel} · Reportada por{" "}
                <strong className="text-slate-700">
                  {incident.reportedByRoleLabel}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <IconClock size={14} />
                {incident.reportedAtLabel} UTC · v{incident.version}
              </span>
            </div>

            {incident.description ? (
              <p className="mt-2.5 text-sm text-slate-700">
                {incident.description}
              </p>
            ) : null}

            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200 pt-3 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2 text-slate-700">
                <IconBus size={15} className="shrink-0 text-slate-400" />
                <span className="truncate">
                  {incident.originalVehicleLabel}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <IconUser size={15} className="shrink-0 text-slate-400" />
                <span className="truncate">{incident.originalDriverLabel}</span>
              </div>
            </div>
          </section>

          {bodySection}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white/90 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {t("common.close")}
          </button>

          {incident.canResolve ? (
            <button
              type="submit"
              form="hot-swap-relief-form"
              disabled={isSubmitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {getSubmitButtonLabel(isSubmitting, targetStatus)}
            </button>
          ) : null}
        </footer>
      </aside>
    </dialog>
  );
}
