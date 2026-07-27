import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import { getVersions } from "../../scripts/versions.mjs";

const versions = await getVersions();

export default defineConfig({
  plugins: [react()],
  base: "./",
  define: {
    __QC_VERSIONS__: JSON.stringify(versions),
  },
  build: {
    outDir: "../../dist/desktop/app",
    emptyOutDir: true,
    sourcemap: false,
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
