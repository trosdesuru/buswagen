"use client";

import { useState, type SubmitEvent } from "react";
import {
  FleetApiError,
  createVehicleRequest,
} from "@entities/fleet/api/fleetApi";
import {
  VEHICLE_STATUS_OPTIONS,
  isVehicleStatus,
  type FleetTenantContext,
  type VehicleItem,
} from "@entities/fleet/model/fleetTypes";
import { Button, Card, Input, Select } from "@shared/ui/atoms";
import {
  INITIAL_VEHICLE_FORM,
  validateVehicleForm,
  type VehicleFormErrors,
  type VehicleFormValues,
} from "../model/fleetTypes";

export interface VehicleCreateFormProps {
  readonly tenant: FleetTenantContext;
  readonly embedded?: boolean;
  readonly onCreated: (vehicle: VehicleItem) => void;
  readonly onCancel: () => void;
}

export function VehicleCreateForm({
  tenant,
  embedded = false,
  onCreated,
  onCancel,
}: Readonly<VehicleCreateFormProps>) {
  const [values, setValues] = useState<VehicleFormValues>(INITIAL_VEHICLE_FORM);
  const [errors, setErrors] = useState<VehicleFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  function updateField<K extends keyof VehicleFormValues>(
    field: K,
    value: VehicleFormValues[K],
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

    const validationErrors = validateVehicleForm(values);
    if (Object.values(validationErrors).some(Boolean)) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const created = await createVehicleRequest(tenant, {
        fleet_code: values.fleetCode.trim().toUpperCase(),
        plate_number: values.plateNumber.trim().toUpperCase(),
        model_name: values.modelName.trim(),
        capacity: Number.parseInt(values.capacity, 10),
        depot_name: values.depotName.trim(),
        status: values.status,
      });

      setValues(INITIAL_VEHICLE_FORM);
      onCreated(created);
    } catch (error: unknown) {
      const message =
        error instanceof FleetApiError
          ? error.message
          : "Error inesperado al guardar el vehículo.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const formContent = (
    <form className="bw-fleet-form" onSubmit={handleSubmit} noValidate>
      {!embedded ? (
        <div className="bw-fleet-form__head">
          <h2 className="bw-fleet-form__title">Alta de Vehículo</h2>
          <p className="bw-fleet-form__desc">
            Registra una unidad en la flota de {tenant.orgSlug}.
          </p>
        </div>
      ) : null}

      <div className="bw-fleet-form__fields">
        <Input
          label="Código de flota"
          placeholder="Ej. BUS-107"
          required
          value={values.fleetCode}
          errorMessage={errors.fleetCode}
          onChange={(e) => updateField("fleetCode", e.target.value)}
        />

        <Input
          label="Matrícula"
          placeholder="Ej. 5540-MNP"
          required
          value={values.plateNumber}
          errorMessage={errors.plateNumber}
          onChange={(e) => updateField("plateNumber", e.target.value)}
        />

        <Input
          label="Marca y modelo"
          placeholder="Ej. Mercedes-Benz Intouro"
          required
          value={values.modelName}
          errorMessage={errors.modelName}
          onChange={(e) => updateField("modelName", e.target.value)}
        />

        <Input
          label="Plazas"
          type="number"
          min={8}
          max={120}
          required
          value={values.capacity}
          errorMessage={errors.capacity}
          onChange={(e) => updateField("capacity", e.target.value)}
        />

        <Input
          label="Cochera base"
          placeholder="Ej. Cochera Zona Franca"
          required
          value={values.depotName}
          errorMessage={errors.depotName}
          onChange={(e) => updateField("depotName", e.target.value)}
        />

        <Select
          label="Estado operativo"
          options={VEHICLE_STATUS_OPTIONS}
          value={values.status}
          onChange={(e) => {
            const next = e.target.value;
            if (isVehicleStatus(next)) {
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
          {isSubmitting ? "Guardando..." : "Guardar vehículo"}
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
