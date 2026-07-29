import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["scripts/**/*.{js,mjs,ts}"],
      exclude: ["scripts/**/*.test.{js,mjs,ts}"],
      thresholds: {
        statements: 55,
        branches: 50,
        functions: 70,
        lines: 55,
      },
    },
  },
});
