import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["coverage/**", "dist/**", "node_modules/**"],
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
  },
  {
    files: ["packages/analysis-core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              message: "analysis-core は React に依存できません。",
            },
            {
              name: "react-dom",
              message: "analysis-core は DOM に依存できません。",
            },
            {
              name: "@qc-compass/content-schema",
              message: "依存方向は content-schema から analysis-core への一方向です。",
            },
          ],
          patterns: [
            {
              group: ["@qc-compass/web", "apps/web/**"],
              message: "analysis-core は Web アプリに依存できません。",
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
              group: ["@qc-compass/web", "apps/web/**"],
              message: "content-schema は Web アプリに依存できません。",
            },
          ],
        },
      ],
    },
  },
);
