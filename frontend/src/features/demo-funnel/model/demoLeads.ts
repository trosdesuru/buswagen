import { z } from "zod";
import type { SelectOption } from "@shared/ui/atoms";

export type FleetSizeBracket = "1_10" | "11_30" | "31_75" | "76_plus";

export type OperationalPainPoint =
  | "excel_planning"
  | "paper_sheets"
  | "last_minute_incidents"
  | "hr_payroll_hours"
  | "all_above";

export interface DemoLeadFormValues {
  readonly fullName: string;
  readonly companyName: string;
  readonly email: string;
  readonly phone: string;
  readonly fleetSize: FleetSizeBracket | "";
  readonly primaryPain: OperationalPainPoint | "";
}

export type DemoLeadValidationErrors = Partial<
  Record<keyof DemoLeadFormValues, string>
>;

export interface DemoAccessSession {
  readonly lead_id: string;
  readonly demo_org_slug: string;
  readonly demo_org_name: string;
  readonly default_role: string;
  readonly redirect_path: string;
}

export const demoAccessSessionSchema: z.ZodType<DemoAccessSession> = z.object({
  lead_id: z.string().uuid(),
  demo_org_slug: z.string().min(1),
  demo_org_name: z.string().min(1),
  default_role: z.string().min(1),
  redirect_path: z
    .string()
    .min(1)
    .refine(
      (value) => value.startsWith("/") && !value.startsWith("//"),
      "La ruta de redirección debe ser relativa al dominio.",
    ),
});

export const INITIAL_DEMO_FORM_VALUES: DemoLeadFormValues = {
  fullName: "",
  companyName: "",
  email: "",
  phone: "",
  fleetSize: "",
  primaryPain: "",
};

export const FLEET_SIZE_OPTIONS: readonly SelectOption[] = [
  { value: "1_10", label: "1 a 10 vehículos" },
  { value: "11_30", label: "11 a 30 vehículos" },
  { value: "31_75", label: "31 a 75 vehículos" },
  { value: "76_plus", label: "Más de 75 vehículos" },
];

export const OPERATIONAL_PAIN_OPTIONS: readonly SelectOption[] = [
  {
    value: "excel_planning",
    label: "Planificación diaria y cuadrantes en Excel",
  },
  {
    value: "paper_sheets",
    label: "Partes de servicio y hojas de ruta en papel",
  },
  {
    value: "last_minute_incidents",
    label: "Averías y reasignaciones de última hora",
  },
  {
    value: "hr_payroll_hours",
    label: "Cuadre de horas y dietas para nóminas (RRHH)",
  },
  {
    value: "all_above",
    label: "Todos los anteriores (digitalización completa)",
  },
];

const EMAIL_PATTERN = /^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/;

export function isFleetSizeBracket(value: string): value is FleetSizeBracket {
  return (
    value === "1_10" ||
    value === "11_30" ||
    value === "31_75" ||
    value === "76_plus"
  );
}

export function isOperationalPainPoint(
  value: string,
): value is OperationalPainPoint {
  return (
    value === "excel_planning" ||
    value === "paper_sheets" ||
    value === "last_minute_incidents" ||
    value === "hr_payroll_hours" ||
    value === "all_above"
  );
}

export function validateDemoLeadForm(
  values: DemoLeadFormValues,
): DemoLeadValidationErrors {
  const errors: DemoLeadValidationErrors = {};

  if (values.fullName.trim().length < 2) {
    errors.fullName = "Introduce tu nombre y apellidos (mínimo 2 caracteres).";
  }

  if (values.companyName.trim().length < 2) {
    errors.companyName = "Indica el nombre de tu empresa operadora.";
  }

  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Introduce un correo electrónico corporativo válido.";
  }

  if (!isFleetSizeBracket(values.fleetSize)) {
    errors.fleetSize = "Selecciona el tamaño aproximado de tu flota.";
  }

  if (!isOperationalPainPoint(values.primaryPain)) {
    errors.primaryPain = "Selecciona el principal cuello de botella actual.";
  }

  return errors;
}

export function hasDemoLeadErrors(errors: DemoLeadValidationErrors): boolean {
  return Object.values(errors).some(Boolean);
}
