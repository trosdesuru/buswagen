import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  createTranslator,
  getDictionary,
  isSupportedLocale,
  t,
} from "./index";

function collectLeafValues(
  node: unknown,
  prefix = "",
): Array<readonly [string, unknown]> {
  if (typeof node !== "object" || node === null) {
    return [[prefix, node]];
  }

  const entries: Array<readonly [string, unknown]> = [];
  for (const [key, value] of Object.entries(node)) {
    const nextPath = prefix ? `${prefix}.${key}` : key;
    entries.push(...collectLeafValues(value, nextPath));
  }
  return entries;
}

describe("shared/i18n", () => {
  it("resolves nested message keys from the default Spanish dictionary", () => {
    expect(DEFAULT_LOCALE).toBe("es");
    expect(t("common.retry")).toBe("Reintentar");
    expect(t("navigation.incidents")).toBe("Incidencias");
    expect(t("incidents.types.breakdown")).toBe("Avería mecánica");
    expect(t("timesheets.exportCsv")).toBe("Exportar CSV nóminas");
  });

  it("interpolates numeric and string placeholders safely", () => {
    expect(t("incidents.openCount", { count: 3 })).toBe("3 abiertas");
    expect(t("errors.concurrencyConflict", { code: "L04-M1" })).toBe(
      "Conflicto de concurrencia en L04-M1. Recarga el tablero e inténtalo de nuevo.",
    );
  });

  it("preserves unresolved placeholders when params are omitted or incomplete", () => {
    expect(t("incidents.openCount")).toBe("{{count}} abiertas");
    expect(t("errors.contractInvalid", { other: "x" })).toBe(
      "Contrato de respuesta inválido desde el servidor ({{detail}}).",
    );
  });

  it("creates a bound translator function via createTranslator", () => {
    const translate = createTranslator("es");
    expect(translate("incidents.statuses.resolved")).toBe("Resuelta");
    expect(translate("incidents.openCount", { count: 0 })).toBe("0 abiertas");
  });

  it("validates supported locales strictly", () => {
    expect(isSupportedLocale("es")).toBe(true);
    expect(isSupportedLocale("ca")).toBe(false);
    expect(isSupportedLocale("")).toBe(false);
  });

  it("ensures every dictionary leaf is a non-empty trimmed string", () => {
    const leaves = collectLeafValues(getDictionary("es"));
    expect(leaves.length).toBeGreaterThan(0);

    for (const [path, value] of leaves) {
      expect(typeof value, `Leaf '${path}' must be a string`).toBe("string");
      if (typeof value === "string") {
        expect(value.trim().length, `Leaf '${path}' must not be empty`).toBe(
          value.length,
        );
        expect(
          value.length,
          `Leaf '${path}' must not be blank`,
        ).toBeGreaterThan(0);
      }
    }
  });
});
