import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

interface RgbaColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

const STYLES_DIR = dirname(fileURLToPath(import.meta.url));
const PRIMITIVES_CSS = readFileSync(
  join(STYLES_DIR, "primitives.css"),
  "utf-8",
);
const SEMANTIC_CSS = readFileSync(join(STYLES_DIR, "semantic.css"), "utf-8");

const CHROMATIC_PREFIXES = [
  "--bg-",
  "--text-",
  "--border-",
  "--status-",
  "--badge-",
] as const;

function stripCssComments(css: string): string {
  return css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
}

function extractBlockBody(css: string, selector: string): string {
  const clean = stripCssComments(css);
  const selectorIndex = clean.indexOf(selector);
  if (selectorIndex === -1) {
    throw new Error(`Selector no encontrado en CSS: ${selector}`);
  }
  const openBrace = clean.indexOf("{", selectorIndex);
  const closeBrace = clean.indexOf("}", openBrace);
  if (openBrace === -1 || closeBrace === -1) {
    throw new Error(`Bloque CSS mal formado para: ${selector}`);
  }
  return clean.slice(openBrace + 1, closeBrace);
}

function parseCustomProperties(blockBody: string): Record<string, string> {
  const result: Record<string, string> = {};
  const declarationPattern = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  for (const match of blockBody.matchAll(declarationPattern)) {
    const key = match[1];
    const value = match[2];
    if (key && value) {
      result[key] = value.trim();
    }
  }
  return result;
}

function isChromaticToken(name: string): boolean {
  if (name.startsWith("--border-width-")) {
    return false;
  }
  return CHROMATIC_PREFIXES.some((prefix) => name.startsWith(prefix));
}

function resolveTokenValue(
  tokenName: string,
  tokens: Readonly<Record<string, string>>,
  visited: Set<string> = new Set(),
): string {
  if (visited.has(tokenName)) {
    throw new Error(`Referencia circular detectada en token: ${tokenName}`);
  }
  const raw = tokens[tokenName];
  if (raw === undefined) {
    throw new Error(`Token CSS no definido: ${tokenName}`);
  }
  visited.add(tokenName);

  const singleVarMatch = /^var\((--[a-z0-9-]+)\)$/i.exec(raw);
  const referenced = singleVarMatch?.[1];
  if (referenced) {
    return resolveTokenValue(referenced, tokens, visited);
  }
  return raw;
}

function parseColor(rawColor: string): RgbaColor {
  const hexMatch = /^#([0-9a-f]{6})$/i.exec(rawColor);
  const hex = hexMatch?.[1];
  if (hex) {
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
      a: 1,
    };
  }

  const rgbaMatch =
    /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i.exec(
      rawColor,
    );
  if (
    rgbaMatch &&
    rgbaMatch[1] &&
    rgbaMatch[2] &&
    rgbaMatch[3] &&
    rgbaMatch[4]
  ) {
    return {
      r: Number.parseInt(rgbaMatch[1], 10),
      g: Number.parseInt(rgbaMatch[2], 10),
      b: Number.parseInt(rgbaMatch[3], 10),
      a: Number.parseFloat(rgbaMatch[4]),
    };
  }

  throw new Error(`Formato de color no soportado en test WCAG: ${rawColor}`);
}

function compositeOver(
  foreground: RgbaColor,
  background: RgbaColor,
): RgbaColor {
  const alpha = foreground.a;
  return {
    r: Math.round(foreground.r * alpha + background.r * (1 - alpha)),
    g: Math.round(foreground.g * alpha + background.g * (1 - alpha)),
    b: Math.round(foreground.b * alpha + background.b * (1 - alpha)),
    a: 1,
  };
}

function toLinearChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: RgbaColor): number {
  return (
    0.2126 * toLinearChannel(color.r) +
    0.7152 * toLinearChannel(color.g) +
    0.0722 * toLinearChannel(color.b)
  );
}

function contrastRatio(fg: RgbaColor, bg: RgbaColor): number {
  const resolvedFg = fg.a < 1 ? compositeOver(fg, bg) : fg;
  const l1 = relativeLuminance(resolvedFg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const PRIMITIVE_TOKENS = parseCustomProperties(
  extractBlockBody(PRIMITIVES_CSS, ":root"),
);
const LIGHT_SEMANTIC_TOKENS = parseCustomProperties(
  extractBlockBody(SEMANTIC_CSS, ":root"),
);
const DARK_SEMANTIC_TOKENS = parseCustomProperties(
  extractBlockBody(SEMANTIC_CSS, '[data-theme="dark"]'),
);

const LIGHT_RESOLVED_MAP: Record<string, string> = {
  ...PRIMITIVE_TOKENS,
  ...LIGHT_SEMANTIC_TOKENS,
};
const DARK_RESOLVED_MAP: Record<string, string> = {
  ...PRIMITIVE_TOKENS,
  ...LIGHT_SEMANTIC_TOKENS,
  ...DARK_SEMANTIC_TOKENS,
};

function resolveThemeColor(
  tokenName: string,
  themeMap: Readonly<Record<string, string>>,
  backdropToken?: string,
): RgbaColor {
  const parsed = parseColor(resolveTokenValue(tokenName, themeMap));
  if (parsed.a < 1 && backdropToken) {
    const backdrop = parseColor(resolveTokenValue(backdropToken, themeMap));
    return compositeOver(parsed, backdrop);
  }
  return parsed;
}

describe("Design System tokens (primitives.css & semantic.css)", () => {
  it("mantiene semantic.css 100 % libre de literales HEX, RGBA o unidades absolutas", () => {
    const cleanSemantic = stripCssComments(SEMANTIC_CSS);
    expect(cleanSemantic).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(cleanSemantic).not.toMatch(/\brgba?\(/i);
    expect(cleanSemantic).not.toMatch(/\b\d+(?:\.\d+)?(?:rem|px)\b/i);
  });

  it("resuelve todas las referencias var(--...) de semantic.css sin enlaces rotos ni ciclos", () => {
    const allRefs = [
      ...stripCssComments(SEMANTIC_CSS).matchAll(/var\((--[a-z0-9-]+)\)/gi),
    ];
    expect(allRefs.length).toBeGreaterThan(0);

    for (const match of allRefs) {
      const refName = match[1];
      expect(refName).toBeDefined();
      if (refName) {
        expect(() =>
          resolveTokenValue(refName, LIGHT_RESOLVED_MAP),
        ).not.toThrow();
        expect(() =>
          resolveTokenValue(refName, DARK_RESOLVED_MAP),
        ).not.toThrow();
      }
    }
  });

  it("garantiza paridad 1:1 de todos los tokens cromáticos entre :root y [data-theme='dark']", () => {
    const lightChromaticKeys = Object.keys(LIGHT_SEMANTIC_TOKENS)
      .filter(isChromaticToken)
      .sort();
    const darkChromaticKeys = Object.keys(DARK_SEMANTIC_TOKENS)
      .filter(isChromaticToken)
      .sort();

    expect(darkChromaticKeys).toEqual(lightChromaticKeys);
    expect(darkChromaticKeys.length).toBe(69);
  });

  it("asegura opacidad suficiente en --bg-drawer-glass y borde sutil diferenciable en Dark Mode", () => {
    const lightGlass = resolveThemeColor(
      "--bg-drawer-glass",
      LIGHT_RESOLVED_MAP,
    );
    const darkGlass = resolveThemeColor("--bg-drawer-glass", DARK_RESOLVED_MAP);

    expect(lightGlass.a).toBeGreaterThanOrEqual(0.8);
    expect(darkGlass.a).toBeGreaterThanOrEqual(0.85);

    const darkSubtleBorder = resolveTokenValue(
      "--border-subtle",
      DARK_RESOLVED_MAP,
    );
    const darkSurface = resolveTokenValue("--bg-surface", DARK_RESOLVED_MAP);
    expect(darkSubtleBorder).not.toBe(darkSurface);
  });

  it.each([
    ["Light Mode", LIGHT_RESOLVED_MAP],
    ["Dark Mode", DARK_RESOLVED_MAP],
  ] as const)(
    "cumple contraste WCAG 2.2 AA (>= 4.5:1 texto, >= 3.0:1 bordes/controles) en %s",
    (_label, themeMap) => {
      const textPairs: ReadonlyArray<
        readonly [fg: string, bg: string, backdrop?: string]
      > = [
        ["--text-primary", "--bg-canvas"],
        ["--text-primary", "--bg-surface"],
        ["--text-secondary", "--bg-canvas"],
        ["--text-secondary", "--bg-surface"],
        ["--text-muted", "--bg-canvas"],
        ["--text-muted", "--bg-surface"],
        ["--text-placeholder", "--bg-canvas"],
        ["--text-placeholder", "--bg-surface"],
        ["--text-accent", "--bg-canvas"],
        ["--text-accent", "--bg-surface"],
        ["--text-accent", "--bg-accent-tint", "--bg-canvas"],
        ["--text-danger", "--bg-canvas"],
        ["--text-danger", "--bg-surface"],
        ["--text-danger-strong", "--bg-canvas"],
        ["--text-danger-strong", "--bg-surface"],
        ["--text-warning", "--bg-canvas"],
        ["--text-warning", "--bg-surface"],
        ["--text-inverse", "--bg-accent"],
        ["--text-inverse", "--bg-accent-hover"],
        ["--text-inverse", "--bg-danger"],
        ["--text-inverse", "--bg-danger-hover"],
        ["--text-inverse", "--bg-contrast"],
        ["--text-inverse", "--bg-tooltip"],
        ["--text-inverse-muted", "--bg-contrast"],
        ["--text-on-banner", "--bg-banner"],
        ["--text-on-banner-muted", "--bg-banner"],
        ["--text-brand-highlight", "--bg-banner"],
      ];

      for (const [fgToken, bgToken, backdropToken] of textPairs) {
        const fg = resolveThemeColor(fgToken, themeMap);
        const bg = resolveThemeColor(bgToken, themeMap, backdropToken);
        expect(
          contrastRatio(fg, bg),
          `${fgToken} sobre ${bgToken}`,
        ).toBeGreaterThanOrEqual(4.5);
      }

      const statusTones = [
        "success",
        "info",
        "warning",
        "danger",
        "neutral",
      ] as const;

      for (const tone of statusTones) {
        for (const baseSurface of ["--bg-canvas", "--bg-surface"] as const) {
          const statusFg = resolveThemeColor(`--status-${tone}-fg`, themeMap);
          const statusBg = resolveThemeColor(
            `--status-${tone}-bg`,
            themeMap,
            baseSurface,
          );
          expect(
            contrastRatio(statusFg, statusBg),
            `--status-${tone}-fg sobre --status-${tone}-bg (${baseSurface})`,
          ).toBeGreaterThanOrEqual(4.5);

          const badgeFg = resolveThemeColor(`--badge-${tone}-fg`, themeMap);
          const badgeBg = resolveThemeColor(
            `--badge-${tone}-bg`,
            themeMap,
            baseSurface,
          );
          expect(
            contrastRatio(badgeFg, badgeBg),
            `--badge-${tone}-fg sobre --badge-${tone}-bg (${baseSurface})`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }

      const controlBorderPairs: ReadonlyArray<readonly [string, string]> = [
        ["--border-accent", "--bg-canvas"],
        ["--border-accent", "--bg-surface"],
        ["--border-danger", "--bg-canvas"],
        ["--border-danger", "--bg-surface"],
        ["--border-strong", "--bg-canvas"],
        ["--border-strong", "--bg-surface"],
      ];

      for (const [borderToken, surfaceToken] of controlBorderPairs) {
        const border = resolveThemeColor(borderToken, themeMap);
        const surface = resolveThemeColor(surfaceToken, themeMap);
        expect(
          contrastRatio(border, surface),
          `${borderToken} sobre ${surfaceToken}`,
        ).toBeGreaterThanOrEqual(3.0);
      }
    },
  );

  it("asegura contraste >= 3.0:1 en --border-default sobre --bg-canvas en Dark Mode", () => {
    const border = resolveThemeColor("--border-default", DARK_RESOLVED_MAP);
    const canvas = resolveThemeColor("--bg-canvas", DARK_RESOLVED_MAP);
    expect(contrastRatio(border, canvas)).toBeGreaterThanOrEqual(3.0);
  });
});
