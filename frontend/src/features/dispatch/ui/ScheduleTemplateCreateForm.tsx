"use client";

import { useState, type SubmitEvent } from "react";
import {
  DispatchApiError,
  createLineTemplateRequest,
} from "@entities/dispatch/api/dispatchApi";
import type {
  DispatchTenantContext,
  LineScheduleTemplateItem,
  RegularLineItem,
} from "@entities/dispatch/model/dispatchTypes";
import { cn } from "@shared/lib/cn";
import { Badge, Button, Input } from "@shared/ui/atoms";

interface WeekdayOption {
  readonly code: string;
  readonly shortLabel: string;
  readonly fullLabel: string;
}

const WEEKDAY_OPTIONS: readonly WeekdayOption[] = [
  { code: "1", shortLabel: "L", fullLabel: "Lunes" },
  { code: "2", shortLabel: "M", fullLabel: "Martes" },
  { code: "3", shortLabel: "X", fullLabel: "Miércoles" },
  { code: "4", shortLabel: "J", fullLabel: "Jueves" },
  { code: "5", shortLabel: "V", fullLabel: "Viernes" },
  { code: "6", shortLabel: "S", fullLabel: "Sábado" },
  { code: "7", shortLabel: "D", fullLabel: "Domingo" },
];

const DEFAULT_WEEKDAYS: readonly string[] = ["1", "2", "3", "4", "5"];

type TemplateFormField =
  "serviceCode" | "departureTime" | "arrivalTime" | "weekdays";

type TemplateFormErrors = Partial<Record<TemplateFormField, string>>;

interface SubmitErrorState {
  readonly status: number | null;
  readonly message: string;
}

function normalizeTimeForApi(rawTime: string): string {
  return rawTime.length === 5 ? `${rawTime}:00` : rawTime;
}

function validateTemplateForm(
  serviceCode: string,
  departureTime: string,
  arrivalTime: string,
  selectedDays: readonly string[],
): TemplateFormErrors {
  const errors: TemplateFormErrors = {};

  if (serviceCode.trim().length < 2) {
    errors.serviceCode = "Código de servicio obligatorio (ej. L04-N1).";
  }

  if (!departureTime) {
    errors.departureTime = "Indica la hora de salida.";
  }

  if (!arrivalTime) {
    errors.arrivalTime = "Indica la hora de llegada.";
  } else if (departureTime && arrivalTime === departureTime) {
    errors.arrivalTime =
      "La hora de llegada debe ser distinta a la hora de salida.";
  }

  if (selectedDays.length === 0) {
    errors.weekdays = "Selecciona al menos un día de operación.";
  }

  return errors;
}

export interface ScheduleTemplateCreateFormProps {
  readonly tenant: DispatchTenantContext;
  readonly line: RegularLineItem;
  readonly onCreated: (template: LineScheduleTemplateItem) => void;
  readonly onCancel: () => void;
}

export function ScheduleTemplateCreateForm({
  tenant,
  line,
  onCreated,
  onCancel,
}: Readonly<ScheduleTemplateCreateFormProps>) {
  const [serviceCode, setServiceCode] = useState<string>("");
  const [departureTime, setDepartureTime] = useState<string>("07:00");
  const [arrivalTime, setArrivalTime] = useState<string>("10:00");
  const [selectedDays, setSelectedDays] =
    useState<readonly string[]>(DEFAULT_WEEKDAYS);
  const [errors, setErrors] = useState<TemplateFormErrors>({});
  const [submitError, setSubmitError] = useState<SubmitErrorState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const isOvernight =
    Boolean(departureTime) &&
    Boolean(arrivalTime) &&
    arrivalTime < departureTime;

  function clearFieldError(field: TemplateFormField): void {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleToggleDay(dayCode: string): void {
    setSelectedDays((prev) => {
      const exists = prev.includes(dayCode);
      const next = exists
        ? prev.filter((item) => item !== dayCode)
        : [...prev, dayCode];
      return [...next].sort((a, b) => Number(a) - Number(b));
    });
    clearFieldError("weekdays");
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationErrors = validateTemplateForm(
      serviceCode,
      departureTime,
      arrivalTime,
      selectedDays,
    );
    if (Object.values(validationErrors).some(Boolean)) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const created = await createLineTemplateRequest(tenant, line.id, {
        service_code: serviceCode.trim().toUpperCase(),
        departure_time: normalizeTimeForApi(departureTime),
        arrival_time: normalizeTimeForApi(arrivalTime),
        weekdays: selectedDays.join(","),
        is_active: true,
      });

      setServiceCode("");
      onCreated(created);
    } catch (error: unknown) {
      if (error instanceof DispatchApiError) {
        setSubmitError({ status: error.status, message: error.message });
      } else {
        setSubmitError({
          status: null,
          message: "Error inesperado al guardar la plantilla horaria.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="bw-services-form" onSubmit={handleSubmit} noValidate>
      <div className="bw-services-form__summary">
        <div className="bw-services-form__summary-head">
          <span className="bw-services-form__summary-code">
            {line.line_code}
          </span>
          <Badge tone="info" label={line.default_depot} />
        </div>
        <p className="bw-services-form__summary-title">{line.name}</p>
        <p className="bw-services-form__summary-meta">
          {line.origin} → {line.destination}
        </p>
      </div>

      <div className="bw-services-form__fields">
        <Input
          label="Código de servicio"
          placeholder={`Ej. ${line.line_code.replaceAll("-", "")}-N1`}
          required
          maxLength={32}
          value={serviceCode}
          errorMessage={errors.serviceCode}
          onChange={(event) => {
            setServiceCode(event.target.value);
            clearFieldError("serviceCode");
          }}
        />

        <div className="bw-services-form__inline-pair">
          <Input
            label="Hora de salida"
            type="time"
            required
            value={departureTime}
            errorMessage={errors.departureTime}
            onChange={(event) => {
              setDepartureTime(event.target.value);
              clearFieldError("departureTime");
              clearFieldError("arrivalTime");
            }}
          />

          <Input
            label="Hora de llegada"
            type="time"
            required
            value={arrivalTime}
            errorMessage={errors.arrivalTime}
            helperText={
              isOvernight
                ? "Turno nocturno: finaliza al día siguiente (+1 día)."
                : undefined
            }
            onChange={(event) => {
              setArrivalTime(event.target.value);
              clearFieldError("arrivalTime");
            }}
          />
        </div>

        <fieldset className="bw-services-form__weekdays">
          <legend className="bw-field__label">
            Días de operación <span className="bw-field__required">*</span>
          </legend>
          <div className="bw-services-form__weekday-grid">
            {WEEKDAY_OPTIONS.map((day) => {
              const isSelected = selectedDays.includes(day.code);
              return (
                <button
                  key={day.code}
                  type="button"
                  aria-label={day.fullLabel}
                  aria-pressed={isSelected}
                  className={cn(
                    "bw-services-form__day-btn",
                    isSelected && "bw-services-form__day-btn--active",
                  )}
                  onClick={() => handleToggleDay(day.code)}
                >
                  {day.shortLabel}
                </button>
              );
            })}
          </div>
          {errors.weekdays ? (
            <p
              className="bw-field__feedback bw-field__feedback--error"
              role="alert"
            >
              {errors.weekdays}
            </p>
          ) : null}
        </fieldset>
      </div>

      {submitError ? (
        <div className="bw-services-form__alert" role="alert">
          {submitError.status === 409 ? (
            <div>
              <Badge tone="danger" label="Servicio duplicado · HTTP 409" />
            </div>
          ) : null}
          <p>{submitError.message}</p>
        </div>
      ) : null}

      <div className="bw-services-form__actions">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          isLoading={isSubmitting}
        >
          {isSubmitting ? "Guardando..." : "Guardar plantilla"}
        </Button>
      </div>
    </form>
  );
}
