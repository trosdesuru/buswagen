"use client";

import { useState, type SubmitEvent } from "react";
import {
  FleetApiError,
  createDriverRequest,
} from "@entities/fleet/api/fleetApi";
import {
  DRIVER_STATUS_OPTIONS,
  isDriverStatus,
  type DriverItem,
  type FleetTenantContext,
} from "@entities/fleet/model/fleetTypes";
import { Button, Card, Input, Select } from "@shared/ui/atoms";
import {
  INITIAL_DRIVER_FORM,
  validateDriverForm,
  type DriverFormErrors,
  type DriverFormValues,
} from "../model/fleetTypes";

export interface DriverCreateFormProps {
  readonly tenant: FleetTenantContext;
  readonly embedded?: boolean;
  readonly onCreated: (driver: DriverItem) => void;
  readonly onCancel: () => void;
}

export function DriverCreateForm({
  tenant,
  embedded = false,
  onCreated,
  onCancel,
}: Readonly<DriverCreateFormProps>) {
  const [values, setValues] = useState<DriverFormValues>(INITIAL_DRIVER_FORM);
  const [errors, setErrors] = useState<DriverFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  function updateField<K extends keyof DriverFormValues>(
    field: K,
    value: DriverFormValues[K],
  ) {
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

    const validationErrors = validateDriverForm(values);
    if (Object.values(validationErrors).some(Boolean)) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const trimmedPhone = values.phone.trim();

    try {
      const created = await createDriverRequest(tenant, {
        employee_code: values.employeeCode.trim().toUpperCase(),
        full_name: values.fullName.trim(),
        license_number: values.licenseNumber.trim().toUpperCase(),
        phone: trimmedPhone.length > 0 ? trimmedPhone : null,
        status: values.status,
      });

      setValues(INITIAL_DRIVER_FORM);
      onCreated(created);
    } catch (error: unknown) {
      const message =
        error instanceof FleetApiError
          ? error.message
          : "Error inesperado al guardar el conductor.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const formContent = (
    <form className="bw-fleet-form" onSubmit={handleSubmit} noValidate>
      {!embedded ? (
        <div className="bw-fleet-form__head">
          <h2 className="bw-fleet-form__title">Alta de Conductor/a</h2>
          <p className="bw-fleet-form__desc">
            Incorpora personal de conducción a la plantilla de {tenant.orgSlug}.
          </p>
        </div>
      ) : null}

      <div className="bw-fleet-form__fields">
        <Input
          label="Código de empleado"
          placeholder="Ej. COND-007"
          required
          value={values.employeeCode}
          errorMessage={errors.employeeCode}
          onChange={(e) => updateField("employeeCode", e.target.value)}
        />

        <Input
          label="Nombre y apellidos"
          placeholder="Ej. David Casals"
          required
          value={values.fullName}
          errorMessage={errors.fullName}
          onChange={(e) => updateField("fullName", e.target.value)}
        />

        <Input
          label="Permiso D / CAP"
          placeholder="Ej. D-5910283"
          required
          value={values.licenseNumber}
          errorMessage={errors.licenseNumber}
          onChange={(e) => updateField("licenseNumber", e.target.value)}
        />

        <Input
          label="Teléfono operativo"
          type="tel"
          placeholder="+34 610 112 207"
          value={values.phone}
          onChange={(e) => updateField("phone", e.target.value)}
        />

        <Select
          label="Estado de disponibilidad"
          options={DRIVER_STATUS_OPTIONS}
          value={values.status}
          onChange={(e) => {
            const next = e.target.value;
            if (isDriverStatus(next)) {
              updateField("status", next);
            }
          }}
        />
      </div>

      {submitError ? (
        <div className="bw-fleet-form__error" role="alert">
          {submitError}
        </div>
      ) : null}

      <div className="bw-fleet-form__actions">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          isLoading={isSubmitting}
        >
          {isSubmitting ? "Guardando..." : "Guardar conductor"}
        </Button>
      </div>
    </form>
  );

  if (embedded) {
    return formContent;
  }

  return (
    <Card variant="default" padding="lg" as="section">
      {formContent}
    </Card>
  );
}
