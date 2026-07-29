import { describe, expect, it } from "vitest";

import {
  lessonDatasetValues,
  meanMedianLesson,
} from "./lesson-content";

describe("lesson content", () => {
  it("simulation.datasetId に対応する同梱 CSV の value 列を読み込む", () => {
    expect(lessonDatasetValues(meanMedianLesson)).toEqual([
      10, 11, 12, 13, 14, 15, 16,
    ]);
  });

  it("未同梱の datasetId は明示的に失敗する", () => {
    const unknownDatasetLesson = structuredClone(meanMedianLesson);
    unknownDatasetLesson.simulation.datasetId = "dataset:unknown";

    expect(() => lessonDatasetValues(unknownDatasetLesson)).toThrow(
      "教材データセット dataset:unknown を読み込めません。",
    );
  });
});
