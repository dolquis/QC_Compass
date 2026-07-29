import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

import { getVersions } from "../../scripts/versions.mjs";
import {
  qcRuntimePolicyPlugin,
  referenceChunkName,
} from "../../scripts/vite-runtime-policy.mjs";

const versions = await getVersions();
const contentDirectory = fileURLToPath(new URL("../../content/", import.meta.url));

export default defineConfig({
  plugins: [qcRuntimePolicyPlugin(), react()],
  base: "./",
  define: {
    __QC_VERSIONS__: JSON.stringify(versions),
  },
  build: {
    outDir: "../../dist/desktop/app",
    emptyOutDir: true,
    sourcemap: false,
    assetsDir: "assets",
    rollupOptions: {
      output: {
        manualChunks(id) {
          return referenceChunkName(id, contentDirectory);
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 4280,
    strictPort: true,
  },
  test: {
    environment: "jsdom",
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}"],
      thresholds: {
        statements: 70,
        branches: 60,
        functions: 70,
        lines: 70,
      },
    },
  },
});
