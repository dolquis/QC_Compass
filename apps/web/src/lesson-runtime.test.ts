import { describe, expect, it } from "vitest";
import { descriptive } from "@qc-compass/analysis-core";

import { meanMedianLesson } from "./lesson-content";
import { lessonDefinition, metricReadings } from "./lesson-runtime";

describe("lesson runtime contract", () => {
  it("教材の指標定義を analysis-core の実行条件に使う", () => {
    expect(lessonDefinition(meanMedianLesson)).toEqual({
      mode: "excel",
      excelVersion: "microsoft-365",
    });
  });

  it("複数の指標定義が食い違う教材は実行しない", () => {
    const inconsistentLesson = structuredClone(meanMedianLesson);
    inconsistentLesson.metrics[0]!.definition = { mode: "general" };

    expect(() => lessonDefinition(inconsistentLesson)).toThrow(
      "教材内の指標定義が一致していません。",
    );
  });

  it("指標値が欠ける場合はゼロへ置き換えず表示エラーにする", () => {
    const result = descriptive([1], "reject", { mode: "general" });

    expect(() => metricReadings(meanMedianLesson, result)).toThrow(
      "統計キー sample-stddev の値を表示できません。",
    );
  });
});
