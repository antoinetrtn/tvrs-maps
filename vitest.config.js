import process from "node:process";
import { defineConfig, configDefaults } from "vitest/config";
import react from "@vitejs/plugin-react";

import { globeAliases } from "./vite.config.js";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: globeAliases },
  test: {
    environment: "jsdom",
    globals: true,
    coverage: {
      enabled: process.env.TVRS_COVERAGE === "1",
      provider: "v8",
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/tests/**", "**/*.test.{js,jsx}", "**/*.spec.{js,jsx}"],
      reporter: ["text-summary", "lcovonly"],
    },
    exclude: [...configDefaults.exclude, "tests/**"],
  },
});
