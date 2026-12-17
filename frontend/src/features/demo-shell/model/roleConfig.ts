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

export interface ShellNavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly phaseTag: string;
}

export interface RoleDefinition {
  readonly id: ActorRole;
  readonly label: string;
  readonly areaTag: string;
  readonly summary: string;
  readonly badgeTone: SemanticTone;
  readonly defaultRoute: string;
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
  href: "/dispatch",
  phaseTag: "Líneas Regulares",
};

const NAV_FLEET: ShellNavItem = {
  id: "fleet",
  label: "Flota y Conductores",
  href: "/fleet",
  phaseTag: "Maestros",
};

const NAV_HR: ShellNavItem = {
  id: "hrTimesheets",
  label: "Cuadre Horario RRHH",
  href: "/hr-timesheets",
  phaseTag: "Nóminas",
};

const NAV_DRIVER: ShellNavItem = {
  id: "myShift",
  label: "Mi Hoja de Ruta",
  href: "/my-shift",
  phaseTag: "Móvil",
};

const NAV_FINANCE: ShellNavItem = {
  id: "finance",
  label: "Cierre Económico",
  href: "/finance",
  phaseTag: "Facturación",
};

export const ROLE_DEFINITIONS: Record<ActorRole, RoleDefinition> = {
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
