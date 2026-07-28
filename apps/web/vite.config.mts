import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import { getVersions } from "../../scripts/versions.mjs";
import { qcRuntimePolicyPlugin } from "../../scripts/vite-runtime-policy.mjs";

const versions = await getVersions();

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
          const normalizedId = id.replaceAll("\\", "/");
          if (
            normalizedId.includes("/content/") &&
            /references?/u.test(normalizedId)
          ) {
            return "references";
          }
          return undefined;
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
  },
});
