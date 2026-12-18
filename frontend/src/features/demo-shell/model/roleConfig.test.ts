import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { ACTOR_ROLES, DEMO_ORG_SLUG } from "@shared/model/session";
import {
  DASHBOARD_ROUTES,
  DEFAULT_DEMO_SESSION,
  ROLE_DEFINITIONS,
  ROLE_SELECT_OPTIONS,
  SHELL_NAV_SECTIONS,
  isOperationalRole,
  parseStoredDemoSession,
} from "./roleConfig";

describe("features/demo-shell/model/roleConfig", () => {
  it("cubre los 6 roles oficiales de ACTOR_ROLES en definiciones y opciones", () => {
    expect(Object.keys(ROLE_DEFINITIONS).sort()).toEqual(
      [...ACTOR_ROLES].sort(),
    );
    expect(ROLE_SELECT_OPTIONS.map((item) => item.value).sort()).toEqual(
      [...ACTOR_ROLES].sort(),
    );

    for (const role of ACTOR_ROLES) {
      expect(isOperationalRole(role)).toBe(true);
      expect(ROLE_DEFINITIONS[role].id).toBe(role);
    }
    expect(isOperationalRole("unknown_role")).toBe(false);
  });

  it("expone únicamente rutas reales del dashboard sin enlaces 404 en roles ni en secciones del sidebar", () => {
    const validRoutes = new Set<string>(DASHBOARD_ROUTES);

    for (const role of ACTOR_ROLES) {
      const def = ROLE_DEFINITIONS[role];
      expect(validRoutes.has(def.defaultRoute)).toBe(true);
      expect(def.navItems.length).toBeGreaterThan(0);

      for (const item of def.navItems) {
        expect(validRoutes.has(item.href)).toBe(true);
        expect(t(item.labelKey).trim().length).toBeGreaterThan(0);
      }
    }

    const sectionHrefs = SHELL_NAV_SECTIONS.flatMap((section) => {
      expect(t(section.labelKey).trim().length).toBeGreaterThan(0);
      return section.items.map((item) => item.href);
    });

    expect([...sectionHrefs].sort()).toEqual([...DASHBOARD_ROUTES].sort());
    expect(new Set(sectionHrefs).size).toBe(DASHBOARD_ROUTES.length);
  });

  it("parsea una sesión válida de sessionStorage recortando espacios", () => {
    const raw = JSON.stringify({
      lead_id: " 11111111-1111-1111-1111-111111111111 ",
      demo_org_slug: " transportes-vall ",
      demo_org_name: " Transportes del Vallès ",
      default_role: "inspector",
      visitor_name: "  Marc Serra  ",
      visitor_company: "  Autocares Vallès  ",
    });

    expect(parseStoredDemoSession(raw)).toEqual({
      leadId: "11111111-1111-1111-1111-111111111111",
      demoOrgSlug: "transportes-vall",
      demoOrgName: "Transportes del Vallès",
      defaultRole: "inspector",
      visitorName: "Marc Serra",
      visitorCompany: "Autocares Vallès",
    });
  });

  it("hace fallback a DEFAULT_DEMO_SESSION ante entrada vacía, corrupta o no objeto", () => {
    expect(parseStoredDemoSession(null)).toEqual(DEFAULT_DEMO_SESSION);
    expect(parseStoredDemoSession("")).toEqual(DEFAULT_DEMO_SESSION);
    expect(parseStoredDemoSession("{json roto")).toEqual(DEFAULT_DEMO_SESSION);
    expect(parseStoredDemoSession("[]")).toEqual(DEFAULT_DEMO_SESSION);
    expect(parseStoredDemoSession("42")).toEqual(DEFAULT_DEMO_SESSION);
  });

  it("sanea roles desconocidos y cadenas vacías manteniendo defaults seguros", () => {
    const raw = JSON.stringify({
      lead_id: "   ",
      demo_org_slug: "   ",
      demo_org_name: "",
      default_role: "root_admin",
      visitor_name: "   ",
      visitor_company: 12345,
    });

    expect(parseStoredDemoSession(raw)).toEqual({
      leadId: null,
      demoOrgSlug: DEMO_ORG_SLUG,
      demoOrgName: DEFAULT_DEMO_SESSION.demoOrgName,
      defaultRole: DEFAULT_DEMO_SESSION.defaultRole,
      visitorName: null,
      visitorCompany: null,
    });
  });
});
