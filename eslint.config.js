import eslint from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

import webPackage from "./apps/web/package.json" with { type: "json" };

export default tseslint.config(
  {
    ignores: [
      "coverage/**",
      "dist/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "tmp/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["scripts/**/*.{js,mjs}", "**/*.config.{js,mjs,ts,mts}"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      "jsx-a11y": jsxA11y,
      react,
      "react-hooks": reactHooks,
    },
    settings: {
      react: {
        version: webPackage.dependencies.react,
      },
    },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat["jsx-runtime"].rules,
      ...reactHooks.configs.flat.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      "react/no-danger": "error",
      "react/prop-types": "off",
    },
  },
  {
    files: ["packages/analysis-core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react/*",
                "react-dom",
                "react-dom/*",
                "echarts",
                "echarts/*",
              ],
              message:
                "analysis-core は React / DOM / ECharts に依存できません（ADR-003、技術仕様書 6.2）。",
            },
            {
              group: [
                "@qc-compass/content-schema",
                "@qc-compass/content-schema/*",
                "@qc-compass/web",
                "@qc-compass/web/*",
                "**/apps/web/**",
                "**/content-schema/**",
                "**/packages/content-schema/**",
              ],
              message:
                "依存方向は content-schema から analysis-core への一方向です。",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/content-schema/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@qc-compass/web",
                "@qc-compass/web/*",
                "**/apps/web/**",
              ],
              message: "content-schema は Web アプリに依存できません。",
            },
          ],
        },
      ],
    },
  },
);
