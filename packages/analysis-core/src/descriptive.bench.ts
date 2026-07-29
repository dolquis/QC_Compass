import { bench, describe } from "vitest";

import { descriptive } from "./descriptive.js";

const ROW_COUNT = 50_000;
const values = Array.from(
  { length: ROW_COUNT },
  (_, index) => ((index * 37) % 1_000) / 10,
);

describe("analysis-core performance", () => {
  bench(
    "descriptive summary for 50,000 rows",
    () => {
      const result = descriptive(values, "reject");
      if (
        result.value?.count !== ROW_COUNT ||
        !Number.isFinite(result.value.mean)
      ) {
        throw new Error("50,000 行の記述統計が完了しませんでした");
      }
    },
    {
      time: 600,
      warmupTime: 200,
    },
  );
});
