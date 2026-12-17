import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@shared": path.resolve(rootDir, "src/shared"),
      "@entities": path.resolve(rootDir, "src/entities"),
      "@features": path.resolve(rootDir, "src/features"),
      "@widgets": path.resolve(rootDir, "src/widgets"),
      "@": path.resolve(rootDir, "src"),
    },
  },
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "src/**/*.spec.ts",
      "src/**/*.spec.tsx",
    ],
  },
});
