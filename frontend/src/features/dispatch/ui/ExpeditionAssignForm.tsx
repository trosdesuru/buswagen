"use client";

import { useMemo, useState, type SubmitEvent } from "react";
import {
  DispatchApiError,
  assignExpeditionRequest,
} from "@entities/dispatch/api/dispatchApi";
import {
  EXPEDITION_STATUS_META,
  type DailyExpeditionItem,
  type DispatchTenantContext,
  type ExpeditionAssignPayload,
  type ExpeditionStatus,
} from "@entities/dispatch/model/dispatchTypes";
import {
  DRIVER_STATUS_META,
  VEHICLE_STATUS_META,
  type DriverItem,
  type VehicleItem,
} from "@entities/fleet/model/fleetTypes";
import { t } from "@shared/i18n";
import {
  Badge,
  Button,
  Input,
  Select,
  type SelectOption,
} from "@shared/ui/atoms";

const AUTO_STATUS_VALUE = "auto";

type StatusSelectValue = typeof AUTO_STATUS_VALUE | ExpeditionStatus;

interface SubmitErrorState {
  readonly isConflict: boolean;
  readonly requestId: string | null;
  readonly message: string;
}

const EXPEDITION_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: AUTO_STATUS_VALUE, label: "Automático según asignación" },
  { value: "unassigned", label: "Sin asignar" },
  { value: "scheduled", label: "Programada" },
  { value: "in_progress", label: "En ruta" },
  { value: "completed", label: "Completada" },
  { value: "incident", label: "Incidencia" },
  { value: "cancelled", label: "Cancelada" },
];

const UTC_CLOCK_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatUtcClock(isoValue: string): string {
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) {
    return "--:--";
  }
  return UTC_CLOCK_FORMATTER.format(parsed);
}

function isStatusSelectValue(value: string): value is StatusSelectValue {
  return (
    value === AUTO_STATUS_VALUE ||
    value === "unassigned" ||
    value === "scheduled" ||
    value === "in_progress" ||
    value === "completed" ||
    value === "incident" ||
    value === "cancelled"
  );
}

function buildVehicleOptions(
  vehicles: readonly VehicleItem[],
): readonly SelectOption[] {
  return [
    { value: "", label: "Sin vehículo asignado" },
    ...vehicles.map((vehicle) => {
      const meta = VEHICLE_STATUS_META[vehicle.status];
      return {
        value: vehicle.id,
        label: `${vehicle.fleet_code} · ${vehicle.plate_number} (${meta.label})`,
      };
    }),
  ];
}

function buildDriverOptions(
  drivers: readonly DriverItem[],
): readonly SelectOption[] {
  return [
    { value: "", label: "Sin conductor asignado" },
    ...drivers.map((driver) => {
      const meta = DRIVER_STATUS_META[driver.status];
      return {
        value: driver.id,
        label: `${driver.employee_code} · ${driver.full_name} (${meta.label})`,
      };
    }),
  ];
}

export interface ExpeditionAssignFormProps {
  readonly tenant: DispatchTenantContext;
  readonly expedition: DailyExpeditionItem;
  readonly vehicles: readonly VehicleItem[];
  readonly drivers: readonly DriverItem[];
  readonly onSaved: (updated: DailyExpeditionItem) => void;
  readonly onCancel: () => void;
  readonly onConflictReload?: () => void;
}

export function ExpeditionAssignForm({
  tenant,
  expedition,
  vehicles,
  drivers,
  onSaved,
  onCancel,
  onConflictReload,
}: Readonly<ExpeditionAssignFormProps>) {
  const [vehicleId, setVehicleId] = useState<string>(
    expedition.vehicle_id ?? "",
  );
  const [driverId, setDriverId] = useState<string>(expedition.driver_id ?? "");
  const [statusValue, setStatusValue] =
    useState<StatusSelectValue>(AUTO_STATUS_VALUE);
  const [notes, setNotes] = useState<string>(expedition.notes ?? "");
  const [submitError, setSubmitError] = useState<SubmitErrorState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const vehicleOptions = useMemo(
    () => buildVehicleOptions(vehicles),
    [vehicles],
  );
  const driverOptions = useMemo(() => buildDriverOptions(drivers), [drivers]);

  const currentStatusMeta = EXPEDITION_STATUS_META[expedition.status];
  const scheduleLabel = `${formatUtcClock(expedition.planned_start)} – ${formatUtcClock(expedition.planned_end)}`;

  function clearError(): void {
    if (submitError) {
      setSubmitError(null);
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    const trimmedNotes = notes.trim();
    const payload: ExpeditionAssignPayload = {
      vehicle_id: vehicleId || null,
      driver_id: driverId || null,
      notes: trimmedNotes.length > 0 ? trimmedNotes : null,
      expected_version: expedition.version,
      ...(statusValue !== AUTO_STATUS_VALUE ? { status: statusValue } : {}),
    };

    try {
      const updated = await assignExpeditionRequest(
        tenant,
        expedition.id,
        payload,
      );
      onSaved(updated);
    } catch (error: unknown) {
      if (error instanceof DispatchApiError) {
        setSubmitError({
          isConflict: error.isConflict,
          requestId: error.requestId,
          message: error.message,
        });
      } else {
        setSubmitError({
          isConflict: false,
          requestId: null,
          message: t("errors.connectionFailed"),
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="bw-dispatch-assign-form" onSubmit={handleSubmit}>
      <div className="bw-dispatch-assign-form__summary">
        <div className="bw-dispatch-assign-form__summary-head">
          <span className="bw-dispatch-assign-form__summary-code">
            {expedition.service_code} · {expedition.line.line_code}
          </span>
          <Badge
            tone={currentStatusMeta.tone}
            label={currentStatusMeta.label}
          />
        </div>
        <p className="bw-dispatch-assign-form__summary-route">
          {expedition.line.name}
        </p>
        <p className="bw-dispatch-assign-form__summary-meta">
          {expedition.service_date} · {scheduleLabel} (
          {expedition.duration_minutes} min)
        </p>
      </div>

      <div className="bw-dispatch-assign-form__fields">
        <Select
          label="Vehículo asignado"
          options={vehicleOptions}
          value={vehicleId}
          helperText="Los vehículos en taller o solapados se bloquean automáticamente."
          onChange={(event) => {
            setVehicleId(event.target.value);
            clearError();
          }}
        />

        <Select
          label="Conductor/a"
          options={driverOptions}
          value={driverId}
          helperText="Se valida descanso reglamentario y solapes horarios en servidor."
          onChange={(event) => {
            setDriverId(event.target.value);
            clearError();
          }}
        />

        <Select
          label="Estado de la expedición"
          options={EXPEDITION_STATUS_OPTIONS}
          value={statusValue}
          onChange={(event) => {
            const next = event.target.value;
            if (isStatusSelectValue(next)) {
              setStatusValue(next);
              clearError();
            }
          }}
        />

        <Input
          label="Notas operativas"
          placeholder="Ej. Relevo en cabecera o refuerzo de tarde"
          maxLength={280}
          value={notes}
          onChange={(event) => {
            setNotes(event.target.value);
            clearError();
          }}
        />
      </div>

      {submitError ? (
        <div className="bw-dispatch-assign-form__alert" role="alert">
          {submitError.isConflict ? (
            <div>
              <Badge tone="danger" label="Conflicto operativo · HTTP 409" />
            </div>
          ) : null}
          <p>{submitError.message}</p>
          {submitError.isConflict && onConflictReload ? (
            <div>
              <Button variant="secondary" size="xs" onClick={onConflictReload}>
                {t("common.retry")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="bw-dispatch-assign-form__actions">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          isLoading={isSubmitting}
        >
          {isSubmitting ? "Validando..." : "Guardar asignación"}
        </Button>
      </div>
    </form>
  );
}
