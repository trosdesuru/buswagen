import type { BadgeTone, SelectOption } from "@shared/ui/atoms";

export type OperationalRole =
  | "traffic_manager"
  | "inspector"
  | "sub_inspector"
  | "hr_finance"
  | "driver"
  | "admin";

export interface ShellNavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly phaseTag: string;
}

export interface RoleDefinition {
  readonly id: OperationalRole;
  readonly label: string;
  readonly areaTag: string;
  readonly summary: string;
  readonly badgeTone: BadgeTone;
  readonly defaultRoute: string;
  readonly navItems: readonly ShellNavItem[];
}

export interface StoredDemoSession {
  readonly leadId: string | null;
  readonly demoOrgSlug: string;
  readonly demoOrgName: string;
  readonly defaultRole: OperationalRole;
  readonly visitorName: string | null;
  readonly visitorCompany: string | null;
}

export const DEMO_SESSION_STORAGE_KEY = "buswagen_demo_session";

const ALL_NAV_ITEMS: Record<string, ShellNavItem> = {
  dispatch: {
    id: "dispatch",
    label: "Torre de Control",
    href: "/dispatch",
    phaseTag: "Líneas Regulares",
  },
  fleet: {
    id: "fleet",
    label: "Flota y Conductores",
    href: "/fleet",
    phaseTag: "Maestros",
  },
  hrTimesheets: {
    id: "hrTimesheets",
    label: "Cuadre Horario RRHH",
    href: "/hr-timesheets",
    phaseTag: "Nóminas",
  },
  myShift: {
    id: "myShift",
    label: "Mi Hoja de Ruta",
    href: "/my-shift",
    phaseTag: "Móvil",
  },
  finance: {
    id: "finance",
    label: "Cierre Económico",
    href: "/finance",
    phaseTag: "Facturación",
  },
};

const NAV_DISPATCH = ALL_NAV_ITEMS.dispatch as ShellNavItem;
const NAV_FLEET = ALL_NAV_ITEMS.fleet as ShellNavItem;
const NAV_HR = ALL_NAV_ITEMS.hrTimesheets as ShellNavItem;
const NAV_DRIVER = ALL_NAV_ITEMS.myShift as ShellNavItem;
const NAV_FINANCE = ALL_NAV_ITEMS.finance as ShellNavItem;

export const ROLE_DEFINITIONS: Record<OperationalRole, RoleDefinition> = {
  traffic_manager: {
    id: "traffic_manager",
    label: "Jefatura de Tráfico",
    areaTag: "Planificación",
    summary:
      "Dirige la Torre de Control diaria, genera expediciones regulares y resuelve conflictos de flota y descansos.",
    badgeTone: "info",
    defaultRoute: "/dispatch",
    navItems: [NAV_DISPATCH, NAV_FLEET],
  },
  inspector: {
    id: "inspector",
    label: "Inspección en Pista",
    areaTag: "Operativa en vivo",
    summary:
      "Monitoriza salidas en tiempo real, registra incidencias en caliente y reasigna conductores de reserva.",
    badgeTone: "warning",
    defaultRoute: "/dispatch",
    navItems: [NAV_DISPATCH, NAV_FLEET],
  },
  sub_inspector: {
    id: "sub_inspector",
    label: "Sub-inspección",
    areaTag: "Validación",
    summary:
      "Audita horas reales ejecutadas, nocturnidad y dietas antes de consolidar el cierre para nóminas.",
    badgeTone: "info",
    defaultRoute: "/hr-timesheets",
    navItems: [NAV_HR, NAV_DISPATCH],
  },
  hr_finance: {
    id: "hr_finance",
    label: "RRHH y Financiero",
    areaTag: "Administración",
    summary:
      "Consolida cuadrantes validados para nóminas y audita kilómetros y rentabilidad por línea.",
    badgeTone: "success",
    defaultRoute: "/finance",
    navItems: [NAV_FINANCE, NAV_HR],
  },
  driver: {
    id: "driver",
    label: "Conducción",
    areaTag: "Portal Móvil",
    summary:
      "Consulta su turno asignado, vehículo, horarios de cabecera y listado de viajeros autorizados.",
    badgeTone: "neutral",
    defaultRoute: "/my-shift",
    navItems: [NAV_DRIVER],
  },
  admin: {
    id: "admin",
    label: "Dirección / Admin",
    areaTag: "Control Total",
    summary:
      "Visibilidad transversal multi-cochera sobre planificación, incidencias, RRHH y cierre económico.",
    badgeTone: "success",
    defaultRoute: "/dispatch",
    navItems: [NAV_DISPATCH, NAV_FLEET, NAV_HR, NAV_FINANCE, NAV_DRIVER],
  },
};

export const ROLE_SELECT_OPTIONS: readonly SelectOption[] = [
  { value: "traffic_manager", label: "Jefatura de Tráfico" },
  { value: "inspector", label: "Inspección en Pista" },
  { value: "sub_inspector", label: "Sub-inspección (Partes)" },
  { value: "hr_finance", label: "RRHH y Financiero" },
  { value: "driver", label: "Conductor/a (Móvil)" },
  { value: "admin", label: "Dirección / Admin" },
];

export const DEFAULT_DEMO_SESSION: StoredDemoSession = {
  leadId: null,
  demoOrgSlug: "autocares-demo",
  demoOrgName: "Autocares Demo S.L.",
  defaultRole: "traffic_manager",
  visitorName: null,
  visitorCompany: null,
};

export function isOperationalRole(value: unknown): value is OperationalRole {
  return (
    value === "traffic_manager" ||
    value === "inspector" ||
    value === "sub_inspector" ||
    value === "hr_finance" ||
    value === "driver" ||
    value === "admin"
  );
}

export function parseStoredDemoSession(raw: string | null): StoredDemoSession {
  if (!raw) {
    return DEFAULT_DEMO_SESSION;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return DEFAULT_DEMO_SESSION;
    }

    const record = parsed as Record<string, unknown>;
    const role = isOperationalRole(record.default_role)
      ? record.default_role
      : DEFAULT_DEMO_SESSION.defaultRole;

    return {
      leadId: typeof record.lead_id === "string" ? record.lead_id : null,
      demoOrgSlug:
        typeof record.demo_org_slug === "string" && record.demo_org_slug
          ? record.demo_org_slug
          : DEFAULT_DEMO_SESSION.demoOrgSlug,
      demoOrgName:
        typeof record.demo_org_name === "string" && record.demo_org_name
          ? record.demo_org_name
          : DEFAULT_DEMO_SESSION.demoOrgName,
      defaultRole: role,
      visitorName:
        typeof record.visitor_name === "string" && record.visitor_name.trim()
          ? record.visitor_name.trim()
          : null,
      visitorCompany:
        typeof record.visitor_company === "string" &&
        record.visitor_company.trim()
          ? record.visitor_company.trim()
          : null,
    };
  } catch {
    return DEFAULT_DEMO_SESSION;
  }
}
