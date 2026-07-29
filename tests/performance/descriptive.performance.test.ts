import { descriptive } from "@qc-compass/analysis-core";
import { expect, test } from "vitest";

import {
  createPerformanceValues,
  PERFORMANCE_ROW_COUNT,
} from "./descriptive-fixture.js";

const PERFORMANCE_LIMIT_MS = 500;
const values = createPerformanceValues();

test("50,000 行の記述統計を性能ガード内で完了する", () => {
  const startedAt = performance.now();
  const result = descriptive(values, "reject", { mode: "general" });
  const elapsedMs = performance.now() - startedAt;

  expect(result.value?.count).toBe(PERFORMANCE_ROW_COUNT);
  expect(result.value?.mean).toBeTypeOf("number");
  expect(elapsedMs).toBeLessThan(PERFORMANCE_LIMIT_MS);
});
