import type { MessageKey } from "@shared/i18n";
import {
  DEMO_ORG_SLUG,
  isActorRole,
  type ActorRole,
  type DomainOption,
  type SemanticTone,
} from "@shared/model/session";

export {
  DEMO_SESSION_STORAGE_KEY,
  /** @deprecated Usar isActorRole desde @shared/model/session */
  isActorRole as isOperationalRole,
} from "@shared/model/session";

/** @deprecated Usar ActorRole desde @shared/model/session */
export type OperationalRole = ActorRole;

export const DASHBOARD_ROUTES = [
  "/dispatch",
  "/incidents",
  "/hr-timesheets",
  "/drivers",
  "/fleet",
  "/services",
] as const;

export type DashboardRoute = (typeof DASHBOARD_ROUTES)[number];

export type ShellNavSectionId = "operations" | "resources";

export type ShellNavIcon =
  "home" | "alert" | "clock" | "drivers" | "fleet" | "services";

export interface ShellNavItem {
  readonly id: string;
  readonly label: string;
  readonly labelKey: MessageKey;
  readonly href: DashboardRoute;
  readonly icon: ShellNavIcon;
  readonly section: ShellNavSectionId;
  readonly phaseTag: string;
}

export interface ShellNavSection {
  readonly id: ShellNavSectionId;
  readonly labelKey: MessageKey;
  readonly items: readonly ShellNavItem[];
}

export interface RoleDefinition {
  readonly id: ActorRole;
  readonly label: string;
  readonly areaTag: string;
  readonly summary: string;
  readonly badgeTone: SemanticTone;
  readonly defaultRoute: DashboardRoute;
  readonly navItems: readonly ShellNavItem[];
}

export interface StoredDemoSession {
  readonly leadId: string | null;
  readonly demoOrgSlug: string;
  readonly demoOrgName: string;
  readonly defaultRole: ActorRole;
  readonly visitorName: string | null;
  readonly visitorCompany: string | null;
}

const NAV_DISPATCH: ShellNavItem = {
  id: "dispatch",
  label: "Torre de Control",
  labelKey: "navigation.dispatch",
  href: "/dispatch",
  icon: "home",
  section: "operations",
  phaseTag: "Líneas Regulares",
};

const NAV_INCIDENTS: ShellNavItem = {
  id: "incidents",
  label: "Incidencias",
  labelKey: "navigation.incidents",
  href: "/incidents",
  icon: "alert",
  section: "operations",
  phaseTag: "Pista y Relevos",
};

const NAV_HR: ShellNavItem = {
  id: "hrTimesheets",
  label: "Cuadre Horario RRHH",
  labelKey: "navigation.hrTimesheets",
  href: "/hr-timesheets",
  icon: "clock",
  section: "operations",
  phaseTag: "Nóminas",
};

const NAV_DRIVERS: ShellNavItem = {
  id: "drivers",
  label: "Conductores",
  labelKey: "navigation.drivers",
  href: "/drivers",
  icon: "drivers",
  section: "resources",
  phaseTag: "Plantilla",
};

const NAV_FLEET: ShellNavItem = {
  id: "fleet",
  label: "Flota",
  labelKey: "navigation.fleet",
  href: "/fleet",
  icon: "fleet",
  section: "resources",
  phaseTag: "Maestros",
};

const NAV_SERVICES: ShellNavItem = {
  id: "services",
  label: "Servicios",
  labelKey: "navigation.services",
  href: "/services",
  icon: "services",
  section: "resources",
  phaseTag: "Concesiones",
};

export const SHELL_NAV_SECTIONS: readonly ShellNavSection[] = [
  {
    id: "operations",
    labelKey: "navigation.sectionOperations",
    items: [NAV_DISPATCH, NAV_INCIDENTS, NAV_HR],
  },
  {
    id: "resources",
    labelKey: "navigation.sectionResources",
    items: [NAV_DRIVERS, NAV_FLEET, NAV_SERVICES],
  },
];

export const ROLE_DEFINITIONS: Record<ActorRole, RoleDefinition> = {
  traffic_manager: {
    id: "traffic_manager",
    label: "Jefatura de Tráfico",
    areaTag: "Planificación",
    summary:
      "Dirige la Torre de Control diaria, genera expediciones regulares y resuelve conflictos de flota y descansos.",
    badgeTone: "info",
    defaultRoute: "/dispatch",
    navItems: [
      NAV_DISPATCH,
      NAV_INCIDENTS,
      NAV_DRIVERS,
      NAV_FLEET,
      NAV_SERVICES,
    ],
  },
  inspector: {
    id: "inspector",
    label: "Inspección en Pista",
    areaTag: "Operativa en vivo",
    summary:
      "Monitoriza salidas en tiempo real, registra incidencias en caliente y reasigna conductores de reserva.",
    badgeTone: "warning",
    defaultRoute: "/dispatch",
    navItems: [
      NAV_DISPATCH,
      NAV_INCIDENTS,
      NAV_DRIVERS,
      NAV_FLEET,
      NAV_SERVICES,
    ],
  },
  sub_inspector: {
    id: "sub_inspector",
    label: "Sub-inspección",
    areaTag: "Validación",
    summary:
      "Audita horas reales ejecutadas, nocturnidad y dietas antes de consolidar el cierre para nóminas.",
    badgeTone: "info",
    defaultRoute: "/hr-timesheets",
    navItems: [
      NAV_DISPATCH,
      NAV_INCIDENTS,
      NAV_HR,
      NAV_DRIVERS,
      NAV_FLEET,
      NAV_SERVICES,
    ],
  },
  hr_finance: {
    id: "hr_finance",
    label: "RRHH y Financiero",
    areaTag: "Administración",
    summary:
      "Consolida cuadrantes validados para nóminas y audita kilómetros y horas ejecutadas por línea.",
    badgeTone: "success",
    defaultRoute: "/hr-timesheets",
    navItems: [NAV_HR, NAV_DISPATCH, NAV_DRIVERS, NAV_FLEET, NAV_SERVICES],
  },
  driver: {
    id: "driver",
    label: "Conducción",
    areaTag: "Operativa móvil",
    summary:
      "Consulta su turno asignado, vehículo, horarios de cabecera y reporta incidencias en pista.",
    badgeTone: "neutral",
    defaultRoute: "/dispatch",
    navItems: [NAV_DISPATCH, NAV_INCIDENTS],
  },
  admin: {
    id: "admin",
    label: "Dirección / Admin",
    areaTag: "Control Total",
    summary:
      "Visibilidad transversal multi-cochera sobre planificación, incidencias, RRHH y recursos.",
    badgeTone: "success",
    defaultRoute: "/dispatch",
    navItems: [
      NAV_DISPATCH,
      NAV_INCIDENTS,
      NAV_HR,
      NAV_DRIVERS,
      NAV_FLEET,
      NAV_SERVICES,
    ],
  },
};

export const ROLE_SELECT_OPTIONS: readonly DomainOption<ActorRole>[] = [
  { value: "traffic_manager", label: "Jefatura de Tráfico" },
  { value: "inspector", label: "Inspección en Pista" },
  { value: "sub_inspector", label: "Sub-inspección (Partes)" },
  { value: "hr_finance", label: "RRHH y Financiero" },
  { value: "driver", label: "Conductor/a (Móvil)" },
  { value: "admin", label: "Dirección / Admin" },
];

export const DEFAULT_DEMO_SESSION: StoredDemoSession = {
  leadId: null,
  demoOrgSlug: DEMO_ORG_SLUG,
  demoOrgName: "Autocares Demo S.L.",
  defaultRole: "traffic_manager",
  visitorName: null,
  visitorCompany: null,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseStoredDemoSession(raw: string | null): StoredDemoSession {
  if (!raw) {
    return DEFAULT_DEMO_SESSION;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return DEFAULT_DEMO_SESSION;
    }

    const role: ActorRole = isActorRole(parsed.default_role)
      ? parsed.default_role
      : DEFAULT_DEMO_SESSION.defaultRole;

    return {
      leadId: readNonEmptyString(parsed.lead_id),
      demoOrgSlug:
        readNonEmptyString(parsed.demo_org_slug) ??
        DEFAULT_DEMO_SESSION.demoOrgSlug,
      demoOrgName:
        readNonEmptyString(parsed.demo_org_name) ??
        DEFAULT_DEMO_SESSION.demoOrgName,
      defaultRole: role,
      visitorName: readNonEmptyString(parsed.visitor_name),
      visitorCompany: readNonEmptyString(parsed.visitor_company),
    };
  } catch {
    return DEFAULT_DEMO_SESSION;
  }
}
