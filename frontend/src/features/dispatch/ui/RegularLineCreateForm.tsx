"use client";

import { useState, type SubmitEvent } from "react";
import {
  DispatchApiError,
  createRegularLineRequest,
} from "@entities/dispatch/api/dispatchApi";
import type {
  DispatchTenantContext,
  RegularLineItem,
} from "@entities/dispatch/model/dispatchTypes";
import { Badge, Button, Input } from "@shared/ui/atoms";

interface RegularLineFormValues {
  readonly lineCode: string;
  readonly name: string;
  readonly origin: string;
  readonly destination: string;
  readonly defaultDepot: string;
  readonly estimatedKm: string;
  readonly estimatedMinutes: string;
}

type RegularLineFormErrors = Partial<
  Record<keyof RegularLineFormValues, string>
>;

interface SubmitErrorState {
  readonly status: number | null;
  readonly message: string;
}

const INITIAL_LINE_FORM: RegularLineFormValues = {
  lineCode: "",
  name: "",
  origin: "",
  destination: "",
  defaultDepot: "Cochera Zona Franca",
  estimatedKm: "20",
  estimatedMinutes: "60",
};

function validateRegularLineForm(
  values: RegularLineFormValues,
): RegularLineFormErrors {
  const errors: RegularLineFormErrors = {};

  if (values.lineCode.trim().length < 2) {
    errors.lineCode = "Código de línea obligatorio (ej. L-15).";
  }

  if (values.name.trim().length < 2) {
    errors.name = "Indica el nombre descriptivo de la línea.";
  }

  if (values.origin.trim().length < 2) {
    errors.origin = "Indica la cabecera de origen.";
  }

  if (values.destination.trim().length < 2) {
    errors.destination = "Indica la cabecera de destino.";
  }

  if (values.defaultDepot.trim().length < 2) {
    errors.defaultDepot = "Indica la cochera base asignada.";
  }

  const parsedKm = Number.parseFloat(values.estimatedKm);
  if (Number.isNaN(parsedKm) || parsedKm < 0 || parsedKm > 2000) {
    errors.estimatedKm = "Kilometraje válido entre 0 y 2000 km.";
  }

  const parsedMinutes = Number.parseInt(values.estimatedMinutes, 10);
  if (
    Number.isNaN(parsedMinutes) ||
    parsedMinutes < 5 ||
    parsedMinutes > 1440
  ) {
    errors.estimatedMinutes = "Duración válida entre 5 y 1440 minutos.";
  }

  return errors;
}

export interface RegularLineCreateFormProps {
  readonly tenant: DispatchTenantContext;
  readonly onCreated: (line: RegularLineItem) => void;
  readonly onCancel: () => void;
}

export function RegularLineCreateForm({
  tenant,
  onCreated,
  onCancel,
}: Readonly<RegularLineCreateFormProps>) {
  const [values, setValues] =
    useState<RegularLineFormValues>(INITIAL_LINE_FORM);
  const [errors, setErrors] = useState<RegularLineFormErrors>({});
  const [submitError, setSubmitError] = useState<SubmitErrorState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  function updateField<K extends keyof RegularLineFormValues>(
    field: K,
    value: RegularLineFormValues[K],
  ): void {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationErrors = validateRegularLineForm(values);
    if (Object.values(validationErrors).some(Boolean)) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const created = await createRegularLineRequest(tenant, {
        line_code: values.lineCode.trim().toUpperCase(),
        name: values.name.trim(),
        origin: values.origin.trim(),
        destination: values.destination.trim(),
        default_depot: values.defaultDepot.trim(),
        estimated_km: Number.parseFloat(values.estimatedKm),
        estimated_minutes: Number.parseInt(values.estimatedMinutes, 10),
        is_active: true,
      });

      setValues(INITIAL_LINE_FORM);
      onCreated(created);
    } catch (error: unknown) {
      if (error instanceof DispatchApiError) {
        setSubmitError({ status: error.status, message: error.message });
      } else {
        setSubmitError({
          status: null,
          message: "Error inesperado al registrar la línea regular.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="bw-services-form" onSubmit={handleSubmit} noValidate>
      <div className="bw-services-form__fields">
        <Input
          label="Código de línea"
          placeholder="Ej. L-15"
          required
          maxLength={24}
          value={values.lineCode}
          errorMessage={errors.lineCode}
          onChange={(event) => updateField("lineCode", event.target.value)}
        />

        <Input
          label="Nombre de la línea"
          placeholder="Ej. Lanzadera Aeropuerto T1"
          required
          maxLength={120}
          value={values.name}
          errorMessage={errors.name}
          onChange={(event) => updateField("name", event.target.value)}
        />

        <Input
          label="Cabecera de origen"
          placeholder="Ej. Estación Sants"
          required
          maxLength={120}
          value={values.origin}
          errorMessage={errors.origin}
          onChange={(event) => updateField("origin", event.target.value)}
        />

        <Input
          label="Cabecera de destino"
          placeholder="Ej. Terminal 1"
          required
          maxLength={120}
          value={values.destination}
          errorMessage={errors.destination}
          onChange={(event) => updateField("destination", event.target.value)}
        />

        <Input
          label="Cochera base"
          placeholder="Ej. Cochera Zona Franca"
          required
          maxLength={80}
          value={values.defaultDepot}
          errorMessage={errors.defaultDepot}
          onChange={(event) => updateField("defaultDepot", event.target.value)}
        />

        <div className="bw-services-form__inline-pair">
          <Input
            label="Distancia estimada (km)"
            type="number"
            min={0}
            max={2000}
            step="0.1"
            required
            value={values.estimatedKm}
            errorMessage={errors.estimatedKm}
            onChange={(event) => updateField("estimatedKm", event.target.value)}
          />

          <Input
            label="Duración tipo (min)"
            type="number"
            min={5}
            max={1440}
            required
            value={values.estimatedMinutes}
            errorMessage={errors.estimatedMinutes}
            onChange={(event) =>
              updateField("estimatedMinutes", event.target.value)
            }
          />
        </div>
      </div>

      {submitError ? (
        <div className="bw-services-form__alert" role="alert">
          {submitError.status === 409 ? (
            <div>
              <Badge tone="danger" label="Código duplicado · HTTP 409" />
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
          {isSubmitting ? "Guardando..." : "Guardar línea"}
        </Button>
      </div>
    </form>
  );
}
