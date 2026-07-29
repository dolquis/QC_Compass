import { descriptive } from "@qc-compass/analysis-core";
import { bench, describe } from "vitest";

import {
  createPerformanceValues,
  PERFORMANCE_ROW_COUNT,
} from "./descriptive-fixture.js";

const values = createPerformanceValues();
const preflight = descriptive(values, "reject", { mode: "general" });

if (
  preflight.value?.count !== PERFORMANCE_ROW_COUNT ||
  !Number.isFinite(preflight.value.mean)
) {
  throw new Error("50,000 行の記述統計が完了しませんでした");
}

describe("analysis-core performance", () => {
  bench(
    "descriptive summary for 50,000 rows",
    () => {
      descriptive(values, "reject", { mode: "general" });
    },
    {
      time: 600,
      warmupTime: 200,
    },
  );
});
