import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";
import boundaries from "eslint-plugin-boundaries";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const SHARED_UI_TYPES = [
  "shared-ui-atoms",
  "shared-ui-molecules",
  "shared-ui-organisms",
  "shared-ui-templates",
];

const SHARED_CORE_TYPES = [
  "shared-api",
  "shared-model",
  "shared-lib",
  "shared-i18n",
  "shared-styles",
  "shared",
];

const ALL_SHARED_TYPES = [...SHARED_UI_TYPES, ...SHARED_CORE_TYPES];
const FEATURE_TYPES = ["feature", "feature-model", "feature-ui"];

const TEST_AND_FIGMA_IGNORES = [
  "src/**/*.test.{ts,tsx}",
  "src/**/*.spec.{ts,tsx}",
  "src/**/*.figma.tsx",
];

const INVIOLABILITY_IMPORT_PATTERNS = [
  {
    group: [
      "*.test",
      "*.test.*",
      "**/*.test",
      "**/*.test.*",
      "*.spec",
      "*.spec.*",
      "**/*.spec",
      "**/*.spec.*",
      "*.figma",
      "*.figma.*",
      "**/*.figma",
      "**/*.figma.*",
    ],
    message:
      "Arquitectura: el código de producción no puede importar archivos *.test.*, *.spec.* ni *.figma.tsx.",
  },
];

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "coverage/**",
      "next-env.d.ts",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: TEST_AND_FIGMA_IGNORES,
    plugins: {
      boundaries,
    },
    settings: {
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
      "boundaries/include": ["src/**/*.{ts,tsx}"],
      "boundaries/elements": [
        {
          type: "app",
          pattern: "src/app",
        },
        {
          type: "widget",
          pattern: "src/widgets/*",
          capture: ["slice"],
        },
        {
          type: "feature-model",
          pattern: "src/features/*/model",
          capture: ["slice"],
        },
        {
          type: "feature-ui",
          pattern: "src/features/*/ui",
          capture: ["slice"],
        },
        {
          type: "feature",
          pattern: "src/features/*",
          capture: ["slice"],
        },
        {
          type: "entity",
          pattern: "src/entities/*",
          capture: ["slice"],
        },
        {
          type: "shared-ui-atoms",
          pattern: "src/shared/ui/atoms",
        },
        {
          type: "shared-ui-molecules",
          pattern: "src/shared/ui/molecules",
        },
        {
          type: "shared-ui-organisms",
          pattern: "src/shared/ui/organisms",
        },
        {
          type: "shared-ui-templates",
          pattern: "src/shared/ui/templates",
        },
        {
          type: "shared-api",
          pattern: "src/shared/api",
        },
        {
          type: "shared-model",
          pattern: "src/shared/model",
        },
        {
          type: "shared-lib",
          pattern: "src/shared/lib",
        },
        {
          type: "shared-i18n",
          pattern: "src/shared/i18n",
        },
        {
          type: "shared-styles",
          pattern: "src/shared/styles",
        },
        {
          type: "shared",
          pattern: "src/shared",
        },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "allow",
          policies: [
            // 1. Jerarquía FSD unidireccional (app -> widgets -> features -> entities -> shared)
            {
              from: { element: { type: ALL_SHARED_TYPES } },
              disallow: [
                {
                  to: {
                    element: {
                      type: ["app", "widget", ...FEATURE_TYPES, "entity"],
                    },
                  },
                },
              ],
              message:
                "FSD: la capa shared/ no puede importar desde entities/, features/, widgets/ ni app/.",
            },
            {
              from: { element: { type: "entity" } },
              disallow: [
                {
                  to: {
                    element: { type: ["app", "widget", ...FEATURE_TYPES] },
                  },
                },
              ],
              message:
                "FSD: la capa entities/ no puede importar desde features/, widgets/ ni app/.",
            },
            {
              from: { element: { type: FEATURE_TYPES } },
              disallow: [{ to: { element: { type: ["app", "widget"] } } }],
              message:
                "FSD: la capa features/ no puede importar desde widgets/ ni app/.",
            },
            {
              from: { element: { type: "widget" } },
              disallow: [{ to: { element: { type: "app" } } }],
              message: "FSD: la capa widgets/ no puede importar desde app/.",
            },

            // 2. Pureza Atomic Design en shared/ui (atoms -> molecules -> organisms -> templates)
            {
              from: { element: { type: SHARED_UI_TYPES } },
              disallow: [{ to: { element: { type: "shared-api" } } }],
              message:
                "Atomic Design: shared/ui/ debe permanecer puro y no puede importar shared/api/.",
            },
            {
              from: { element: { type: "shared-ui-atoms" } },
              disallow: [
                {
                  to: {
                    element: {
                      type: [
                        "shared-ui-molecules",
                        "shared-ui-organisms",
                        "shared-ui-templates",
                      ],
                    },
                  },
                },
              ],
              message:
                "Atomic Design: atoms/ no puede importar molecules/, organisms/ ni templates/.",
            },
            {
              from: { element: { type: "shared-ui-molecules" } },
              disallow: [
                {
                  to: {
                    element: {
                      type: ["shared-ui-organisms", "shared-ui-templates"],
                    },
                  },
                },
              ],
              message:
                "Atomic Design: molecules/ no puede importar organisms/ ni templates/.",
            },
            {
              from: { element: { type: "shared-ui-organisms" } },
              disallow: [{ to: { element: { type: "shared-ui-templates" } } }],
              message:
                "Atomic Design: organisms/ no puede importar templates/.",
            },

            // 3. Prohibición de inversión model -> ui
            {
              from: { element: { type: "entity" } },
              disallow: [{ to: { element: { type: SHARED_UI_TYPES } } }],
              message:
                "FSD: entities/ no puede depender de shared/ui/ (inversión model -> ui).",
            },
            {
              from: { element: { type: "feature-model" } },
              disallow: [{ to: { element: { type: SHARED_UI_TYPES } } }],
              message:
                "FSD: features/*/model/ no puede importar shared/ui/ (inversión model -> ui).",
            },
            // Deuda temporal A5: demoLeads.ts (demo-funnel) y dispatchAdapter.ts (dispatch)
            {
              from: {
                element: {
                  type: "feature-model",
                  captured: { slice: ["demo-funnel", "dispatch"] },
                },
              },
              allow: [{ to: { element: { type: "shared-ui-atoms" } } }],
            },

            // 4. Aislamiento horizontal entre slices hermanos
            {
              from: { element: { type: "widget" } },
              disallow: [{ to: { element: { type: "widget" } } }],
              message:
                "FSD: prohibidos los cross-imports entre slices hermanos en widgets/.",
            },
            {
              from: { element: { type: "widget" } },
              allow: [
                {
                  to: {
                    element: {
                      type: "widget",
                      captured: { slice: "{{ from.captured.slice }}" },
                    },
                  },
                },
              ],
            },
            {
              from: { element: { type: FEATURE_TYPES } },
              disallow: [{ to: { element: { type: FEATURE_TYPES } } }],
              message:
                "FSD: prohibidos los cross-imports entre slices hermanos en features/.",
            },
            {
              from: { element: { type: FEATURE_TYPES } },
              allow: [
                {
                  to: {
                    element: {
                      type: FEATURE_TYPES,
                      captured: { slice: "{{ from.captured.slice }}" },
                    },
                  },
                },
              ],
            },
            {
              from: { element: { type: "feature-model" } },
              disallow: [{ to: { element: { type: "feature-ui" } } }],
              message:
                "FSD: features/*/model/ no puede importar desde features/*/ui/.",
            },
            {
              from: { element: { type: "entity" } },
              disallow: [{ to: { element: { type: "entity" } } }],
              message:
                "FSD: prohibidos los cross-imports entre slices hermanos en entities/.",
            },
            {
              from: { element: { type: "entity" } },
              allow: [
                {
                  to: {
                    element: {
                      type: "entity",
                      captured: { slice: "{{ from.captured.slice }}" },
                    },
                  },
                },
              ],
            },
            // Deuda temporal A5: acoplamientos legacy dispatch -> fleet e incident -> dispatch|fleet
            {
              from: {
                element: { type: "entity", captured: { slice: "dispatch" } },
              },
              allow: [
                {
                  to: {
                    element: { type: "entity", captured: { slice: "fleet" } },
                  },
                },
              ],
            },
            {
              from: {
                element: { type: "entity", captured: { slice: "incident" } },
              },
              allow: [
                {
                  to: {
                    element: {
                      type: "entity",
                      captured: { slice: ["dispatch", "fleet"] },
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    // Inviolabilidad global: producción nunca importa tests ni archivos Code Connect
    files: ["src/**/*.{ts,tsx}"],
    ignores: TEST_AND_FIGMA_IGNORES,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: INVIOLABILITY_IMPORT_PATTERNS,
        },
      ],
    },
  },
  {
    // Restricciones adicionales FSD en widgets/ y features/*/ui/ (conserva Inviolabilidad)
    files: ["src/widgets/**/*.{ts,tsx}", "src/features/**/ui/**/*.{ts,tsx}"],
    ignores: [
      ...TEST_AND_FIGMA_IGNORES,
      // Deuda temporal A5.2 / A5.4 (retirar al migrar a entities/dispatch/api)
      "src/widgets/incidents-console/ui/IncidentsConsoleWidget.tsx",
      "src/features/dispatch/ui/LineDetailsDrawer.tsx",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: INVIOLABILITY_IMPORT_PATTERNS,
          paths: [
            {
              name: "zod",
              message:
                "FSD: los esquemas Zod pertenecen a entities/*/model/ o features/*/model/, nunca a widgets/ ni features/*/ui/.",
            },
            {
              name: "@shared/api/client",
              message:
                "FSD: las llamadas HTTP deben encapsularse en entities/*/api/ o features/*/api/, nunca en widgets/ ni features/*/ui/.",
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
