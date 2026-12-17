import { defineConfig } from "steiger";
import fsd from "@feature-sliced/steiger-plugin";

export default defineConfig([
  ...fsd.configs.recommended,
  {
    ignores: ["src/app/**", "**/*.test.ts", "**/*.test.tsx", "**/*.figma.tsx"],
  },
  {
    rules: {
      // Barreras estructurales estrictas desde A0.5
      "fsd/forbidden-imports": "error",
      "fsd/no-segmentless-slices": "error",
      "fsd/no-layer-public-api": "error",
      "fsd/no-reserved-folder-names": "error",
      "fsd/typo-in-layer-name": "error",

      // Radar progresivo durante A1–A4 (subir a "error" al cerrar A5)
      "fsd/public-api": "warn",
      "fsd/no-public-api-sidestep": "warn",
      "fsd/no-cross-imports": "warn",
      "fsd/segments-by-purpose": "warn",
      "fsd/inconsistent-naming": "warn",

      // Desactivadas por ruido con convenciones Next.js / Buswagen
      "fsd/insignificant-slice": "off",
      "fsd/repetitive-naming": "off",
    },
  },
  {
    // Deuda temporal A5: cross-imports legacy entre entities (retirar al consolidar entities/)
    files: [
      "src/entities/dispatch/model/dispatchSchemas.ts",
      "src/entities/dispatch/model/dispatchTypes.ts",
      "src/entities/incident/model/incidentSchemas.ts",
      "src/entities/incident/model/incidentTypes.ts",
    ],
    rules: {
      "fsd/forbidden-imports": "warn",
    },
  },
]);
