import { describe, expect, it } from "vitest";

import {
  lessonDatasetValues,
  meanMedianLesson,
  meanMedianLessonSections,
  parseLessonDatasetValues,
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

  it("value 列の空セルを実測値 0 として扱わない", () => {
    expect(() => parseLessonDatasetValues("value\n10\n\n0\n")).toThrow(
      "教材データセットの value 列に空セルがあります。",
    );
    expect(parseLessonDatasetValues("value\n10\n0\n")).toEqual([10, 0]);
  });

  it("本文の現場の相談と種明かしをコード実行なしで分離する", () => {
    expect(meanMedianLessonSections.consultation.join(" ")).toContain(
      "普段の測定値から離れた値",
    );
    expect(meanMedianLessonSections.explanation.join(" ")).toContain(
      "平均と標準偏差はすべての値",
    );
  });
});
