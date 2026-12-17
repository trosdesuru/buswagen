"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { DEMO_SESSION_STORAGE_KEY } from "@shared/model/session";
import { Button, Card, Input, Select } from "@shared/ui/atoms";
import { requestDemoAccess } from "../api/requestDemoAccess";
import {
  FLEET_SIZE_OPTIONS,
  INITIAL_DEMO_FORM_VALUES,
  OPERATIONAL_PAIN_OPTIONS,
  hasDemoLeadErrors,
  isFleetSizeBracket,
  isOperationalPainPoint,
  validateDemoLeadForm,
  type DemoLeadFormValues,
  type DemoLeadValidationErrors,
} from "../model/demoLeads";

export function DemoAccessForm() {
  const router = useRouter();
  const [values, setValues] = useState<DemoLeadFormValues>(
    INITIAL_DEMO_FORM_VALUES,
  );
  const [errors, setErrors] = useState<DemoLeadValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  function updateField<K extends keyof DemoLeadFormValues>(
    field: K,
    value: DemoLeadFormValues[K],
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

    const validationErrors = validateDemoLeadForm(values);
    if (hasDemoLeadErrors(validationErrors)) {
      setErrors(validationErrors);
      return;
    }

    if (
      !isFleetSizeBracket(values.fleetSize) ||
      !isOperationalPainPoint(values.primaryPain)
    ) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const session = await requestDemoAccess(
        values,
        values.fleetSize,
        values.primaryPain,
      );

      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            DEMO_SESSION_STORAGE_KEY,
            JSON.stringify({
              ...session,
              visitor_name: values.fullName.trim(),
              visitor_company: values.companyName.trim(),
            }),
          );
        } catch {
          // Continuar al sandbox si sessionStorage está restringido
        }
      }

      router.push(session.redirect_path);
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Error inesperado al conectar con el servidor.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card variant="elevated" padding="lg" as="section" aria-label="Acceso demo">
      <form className="bw-demo-form" onSubmit={handleSubmit} noValidate>
        <div className="bw-demo-form__header">
          <h2 className="bw-demo-form__title">
            Explora el Sandbox Operativo ahora
          </h2>
          <p className="bw-demo-form__subtitle">
            Acceso inmediato sin tarjeta ni instalación. Incluye datos reales de
            líneas regulares, flota y conductores para probar cada rol.
          </p>
        </div>

        <div className="bw-demo-form__grid">
          <Input
            label="Nombre y apellidos"
            name="fullName"
            placeholder="Ej. Laura Martínez"
            autoComplete="name"
            required
            value={values.fullName}
            errorMessage={errors.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
          />

          <Input
            label="Empresa operadora"
            name="companyName"
            placeholder="Ej. Autocares del Vallès S.L."
            autoComplete="organization"
            required
            value={values.companyName}
            errorMessage={errors.companyName}
            onChange={(e) => updateField("companyName", e.target.value)}
          />

          <Input
            label="Email profesional"
            name="email"
            type="email"
            placeholder="laura@tuempresa.es"
            autoComplete="email"
            required
            value={values.email}
            errorMessage={errors.email}
            onChange={(e) => updateField("email", e.target.value)}
          />

          <Input
            label="Teléfono de contacto"
            name="phone"
            type="tel"
            placeholder="+34 600 000 000"
            autoComplete="tel"
            helperText="Opcional · Solo si deseas demo guiada"
            value={values.phone}
            onChange={(e) => updateField("phone", e.target.value)}
          />

          <Select
            label="Tamaño de flota"
            name="fleetSize"
            placeholder="Selecciona número de vehículos"
            required
            options={FLEET_SIZE_OPTIONS}
            value={values.fleetSize}
            errorMessage={errors.fleetSize}
            onChange={(e) => {
              const nextValue = e.target.value;
              updateField(
                "fleetSize",
                isFleetSizeBracket(nextValue) ? nextValue : "",
              );
            }}
          />

          <Select
            label="Principal reto operativo"
            name="primaryPain"
            placeholder="¿Qué quieres resolver primero?"
            required
            options={OPERATIONAL_PAIN_OPTIONS}
            value={values.primaryPain}
            errorMessage={errors.primaryPain}
            onChange={(e) => {
              const nextValue = e.target.value;
              updateField(
                "primaryPain",
                isOperationalPainPoint(nextValue) ? nextValue : "",
              );
            }}
          />
        </div>

        {submitError ? (
          <div className="bw-demo-form__alert" role="alert">
            {submitError}
          </div>
        ) : null}

        <div className="bw-demo-form__actions">
          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            isLoading={isSubmitting}
          >
            {isSubmitting
              ? "Preparando entorno demo..."
              : "Entrar al Sandbox Interactivo"}
          </Button>
          <p className="bw-demo-form__footnote">
            Entorno aislado multi-empresa con cambio instantáneo entre Jefe de
            Tráfico, Inspector, Sub-inspector, RRHH y Conductor.
          </p>
        </div>
      </form>
    </Card>
  );
}
