import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{packages,apps,etl}/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
    watch: false,
    passWithNoTests: true,
  },
});
