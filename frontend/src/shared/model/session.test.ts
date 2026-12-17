import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { THEME_INIT_SCRIPT, getThemeInitScript } from "../lib/theme-script";
import {
  ACTOR_ROLES,
  DEMO_ORG_SLUG,
  THEME_STORAGE_KEY,
  isActorRole,
  isDemoEnvironmentEnabled,
  resolveIsDemoMode,
} from "./session";

function executeThemeScript(
  getItem: (key: string) => string | null,
  initialTheme?: string,
): Record<string, string | undefined> {
  const dataset: Record<string, string | undefined> = {};
  if (initialTheme !== undefined) {
    dataset.theme = initialTheme;
  }

  runInNewContext(THEME_INIT_SCRIPT, {
    window: {
      localStorage: { getItem },
    },
    document: {
      documentElement: { dataset },
    },
  });

  return dataset;
}

describe("shared/model/session", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("valida los 6 roles operativos oficiales y rechaza valores inválidos", () => {
    for (const role of ACTOR_ROLES) {
      expect(isActorRole(role)).toBe(true);
    }

    expect(isActorRole("superadmin")).toBe(false);
    expect(isActorRole("")).toBe(false);
    expect(isActorRole(null)).toBe(false);
    expect(isActorRole(undefined)).toBe(false);
    expect(isActorRole(42)).toBe(false);
  });

  it("resuelve isDemoMode en modo fail-closed según NEXT_PUBLIC_DEMO_ENABLED y orgSlug", () => {
    expect(
      isDemoEnvironmentEnabled({ rawFlag: "true", nodeEnv: "production" }),
    ).toBe(true);
    expect(
      isDemoEnvironmentEnabled({ rawFlag: "1", nodeEnv: "production" }),
    ).toBe(true);
    expect(
      isDemoEnvironmentEnabled({ rawFlag: "false", nodeEnv: "development" }),
    ).toBe(false);
    expect(
      isDemoEnvironmentEnabled({ rawFlag: "invalid", nodeEnv: "development" }),
    ).toBe(false);
    expect(
      isDemoEnvironmentEnabled({ rawFlag: undefined, nodeEnv: "production" }),
    ).toBe(false);
    expect(
      isDemoEnvironmentEnabled({ rawFlag: undefined, nodeEnv: "development" }),
    ).toBe(true);

    expect(
      resolveIsDemoMode(DEMO_ORG_SLUG, {
        rawFlag: "true",
        nodeEnv: "production",
      }),
    ).toBe(true);
    expect(
      resolveIsDemoMode("transportes-sants", {
        rawFlag: "true",
        nodeEnv: "production",
      }),
    ).toBe(false);
    expect(
      resolveIsDemoMode(DEMO_ORG_SLUG, {
        rawFlag: "false",
        nodeEnv: "development",
      }),
    ).toBe(false);
    expect(
      resolveIsDemoMode(DEMO_ORG_SLUG, {
        rawFlag: undefined,
        nodeEnv: "production",
      }),
    ).toBe(false);

    vi.stubEnv("NEXT_PUBLIC_DEMO_ENABLED", "false");
    expect(resolveIsDemoMode(DEMO_ORG_SLUG)).toBe(false);
  });
});

describe("shared/lib/theme-script (anti-FOUC)", () => {
  it("aplica data-theme='dark' antes del primer paint si localStorage guarda 'dark'", () => {
    const dataset = executeThemeScript((key) =>
      key === THEME_STORAGE_KEY ? "dark" : null,
    );
    expect(dataset.theme).toBe("dark");
  });

  it("limpia data-theme si el tema guardado es 'light' o no existe", () => {
    const afterLight = executeThemeScript(
      (key) => (key === THEME_STORAGE_KEY ? "light" : null),
      "dark",
    );
    expect(afterLight.theme).toBeUndefined();

    const afterNull = executeThemeScript(() => null, "dark");
    expect(afterNull.theme).toBeUndefined();
  });

  it("no lanza excepciones si localStorage está bloqueado y serializa claves personalizadas", () => {
    const dataset = executeThemeScript(() => {
      throw new Error("SecurityError: storage blocked");
    }, "dark");
    expect(dataset.theme).toBe("dark");

    const customScript = getThemeInitScript("custom_theme_key");
    expect(customScript).toContain('"custom_theme_key"');
  });
});
