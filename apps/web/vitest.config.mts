import { defineConfig } from "vitest/config";

import { getVersions } from "../../scripts/versions.mjs";

const versions = await getVersions();

export default defineConfig({
  define: {
    __QC_VERSIONS__: JSON.stringify(versions),
  },
  test: {
    passWithNoTests: true,
  },
});
