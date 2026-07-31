import { describe, expect, it } from "vitest";
import { descriptive } from "@qc-compass/analysis-core";
import type {
  FlipCondition,
  ObservationCondition,
} from "@qc-compass/content-schema";

import { meanMedianLesson } from "./lesson-content";
import {
  createLessonSimulationState,
  evaluateConclusionFlip,
  evaluateConclusionFlipEdges,
  evaluateObservationCondition,
  lessonDefinition,
  lessonSimulationResult,
  lessonSimulationValues,
  metricReadings,
  selectObservationMessages,
  usedSimulationControlIds,
} from "./lesson-runtime";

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

  it("指標値が欠けても他の指標を残し、対応する警告を併記する", () => {
    const result = descriptive([1], "reject", { mode: "general" });
    const readings = metricReadings(meanMedianLesson, result);
    const sampleStdDev = readings.find(
      (reading) => reading.id === "sample-stddev",
    );

    expect(readings.find((reading) => reading.id === "mean")?.value).toBe(1);
    expect(sampleStdDev).toMatchObject({
      value: null,
      warning: { code: "STAT-DF-002" },
    });
  });

  it("対応表がない指標には無関係な警告を割り当てない", () => {
    const lesson = structuredClone(meanMedianLesson);
    lesson.metrics = [
      {
        ...lesson.metrics[0]!,
        id: "median-only",
        statistic: "median",
      },
    ];
    const result = descriptive([1, 2], "reject", { mode: "general" });
    if (!result.value) {
      throw new Error("記述統計の結果が得られませんでした。");
    }
    const readings = metricReadings(lesson, {
      ...result,
      value: { ...result.value, median: null },
    });

    expect(result.warnings.length).toBeGreaterThan(0);
    expect(readings[0]).toMatchObject({ value: null });
    expect(readings[0]?.warning).toBeUndefined();
  });

  it("操作種別の固定順で外れ値・標本数・分布・時系列を変更する", () => {
    const lesson = structuredClone(meanMedianLesson);
    lesson.simulation.controls = [
      lesson.simulation.controls[0]!,
      {
        kind: "sample-size",
        id: "sample-size",
        label: "標本数",
        min: 2,
        max: 12,
        step: 1,
      },
      {
        kind: "distribution",
        id: "distribution",
        label: "分布",
        options: ["normal", "bimodal"],
      },
      {
        kind: "remove-point",
        id: "remove-point",
        label: "末尾の点を除く",
      },
      {
        kind: "shuffle-time-order",
        id: "shuffle",
        label: "時系列をシャッフル",
      },
    ];
    const initialValues = [10, 11, 12, 13];
    const initial = createLessonSimulationState(lesson, initialValues);
    const changed = {
      controls: {
        ...initial.controls,
        "add-outlier": 99,
        "sample-size": 6,
        distribution: "bimodal",
        "remove-point": true,
        shuffle: true,
      },
    };
    const result = lessonSimulationResult(lesson, initialValues, changed);

    expect(result.values).toHaveLength(6);
    expect(
      [...result.outlierIndexes].map((index) => result.values[index]),
    ).toEqual([99]);
    expect(
      usedSimulationControlIds(lesson, initialValues, changed),
    ).toEqual(
      new Set([
        "add-outlier",
        "sample-size",
        "distribution",
        "remove-point",
        "shuffle",
      ]),
    );
    expect(lessonSimulationResult(lesson, initialValues, changed)).toEqual(
      result,
    );

    const reorderedLesson = structuredClone(lesson);
    reorderedLesson.simulation.controls.reverse();
    expect(
      lessonSimulationResult(reorderedLesson, initialValues, changed),
    ).toEqual(result);
  });

  it("分布切替の初期状態ではdatasetIdの値を保持する", () => {
    const lesson = structuredClone(meanMedianLesson);
    lesson.simulation.controls = [
      {
        kind: "distribution",
        id: "distribution",
        label: "分布",
        options: ["normal", "bimodal"],
      },
    ];
    const initialValues = [10, 11, 12, 13];
    const initial = createLessonSimulationState(lesson, initialValues);

    expect(initial.controls.distribution).toBeNull();
    expect(lessonSimulationValues(lesson, initialValues, initial)).toEqual(
      initialValues,
    );
    expect(
      usedSimulationControlIds(lesson, initialValues, initial),
    ).toEqual(new Set());
  });

  it("標本数を増やすとseed付き復元抽出を行い、巡回複製しない", () => {
    const lesson = structuredClone(meanMedianLesson);
    lesson.simulation.controls = [
      {
        kind: "sample-size",
        id: "sample-size",
        label: "標本数",
        min: 2,
        max: 12,
        step: 1,
      },
    ];
    const initialValues = [10, 11, 12, 13];
    const state = {
      controls: { "sample-size": 12 },
    };
    const values = lessonSimulationValues(lesson, initialValues, state);

    expect(values).toHaveLength(12);
    expect(values).not.toEqual([10, 11, 12, 13, 10, 11, 12, 13, 10, 11, 12, 13]);
    expect(lessonSimulationValues(lesson, initialValues, state)).toEqual(
      values,
    );
  });
});

describe("observation rules", () => {
  const state = {
    initialMetrics: new Map<string, number | null>([
      ["a", -10],
      ["b", -5],
      ["nullable", null],
    ]),
    currentMetrics: new Map<string, number | null>([
      ["a", -5],
      ["b", -9],
      ["nullable", null],
    ]),
    usedControlIds: new Set(["control-a"]),
  };

  const cases: Array<[ObservationCondition, boolean]> = [
    [{ kind: "control-used", controlId: "control-a" }, true],
    [
      {
        kind: "metric-threshold",
        metric: "a",
        comparator: ">",
        threshold: -6,
      },
      true,
    ],
    [
      {
        kind: "metric-gap",
        metricA: "a",
        metricB: "b",
        comparator: ">=",
        threshold: 4 / 9,
        scale: "relative",
      },
      true,
    ],
    [
      {
        kind: "metric-delta",
        metric: "a",
        direction: "increase",
        comparator: ">=",
        threshold: 0.5,
        scale: "relative",
      },
      true,
    ],
    [
      {
        kind: "all",
        conditions: [
          { kind: "control-used", controlId: "control-a" },
          {
            kind: "metric-delta",
            metric: "a",
            direction: "increase",
            comparator: ">=",
            threshold: 5,
            scale: "absolute",
          },
        ],
      },
      true,
    ],
  ];

  it.each(cases)("5種類の条件を初期状態基準で評価する", (condition, expected) => {
    expect(evaluateObservationCondition(condition, state)).toBe(expected);
  });

  it("相対変化の基準が0、または参照値がnullなら成立しない", () => {
    const zeroState = {
      ...state,
      initialMetrics: new Map([["a", 0]]),
      currentMetrics: new Map([["a", 5]]),
    };
    expect(
      evaluateObservationCondition(
        {
          kind: "metric-delta",
          metric: "a",
          direction: "increase",
          comparator: ">",
          threshold: 0,
          scale: "relative",
        },
        zeroState,
      ),
    ).toBe(false);
    expect(
      evaluateObservationCondition(
        {
          kind: "metric-threshold",
          metric: "nullable",
          comparator: ">",
          threshold: 0,
        },
        state,
      ),
    ).toBe(false);
  });

  it("成立した観察を宣言順に2件まで選び、0件のときだけ既定文を出す", () => {
    const lesson = structuredClone(meanMedianLesson);
    lesson.observations = [0, 1, 2].map((index) => ({
      id: `rule-${index}`,
      when: { kind: "control-used" as const, controlId: "control-a" },
      message: {
        lead: `lead-${index}`,
        why: `why-${index}`,
        checkNext: `next-${index}`,
      },
      humorLevel: 1 as const,
    }));

    expect(selectObservationMessages(lesson, state).map((item) => item.lead)).toEqual([
      "lead-0",
      "lead-1",
    ]);
    expect(
      selectObservationMessages(lesson, {
        ...state,
        usedControlIds: new Set(),
      }),
    ).toEqual([lesson.fallbackObservation]);
  });
});

describe("conclusion flip rules", () => {
  const initial = new Map<string, number | null>([
    ["a", 10],
    ["b", 5],
    ["sign", 1],
  ]);

  const cases: Array<[FlipCondition, Map<string, number | null>, boolean]> = [
    [
      { kind: "metric-order", metricA: "a", metricB: "b" },
      new Map([
        ["a", 4],
        ["b", 8],
      ]),
      true,
    ],
    [
      { kind: "threshold-cross", metric: "a", threshold: 8 },
      new Map([["a", 7]]),
      true,
    ],
    [
      { kind: "sign-change", metric: "sign" },
      new Map([["sign", -1]]),
      true,
    ],
    [
      { kind: "metric-order", metricA: "a", metricB: "b" },
      new Map([
        ["a", 5],
        ["b", 5],
      ]),
      false,
    ],
    [
      { kind: "sign-change", metric: "sign" },
      new Map([["sign", 0]]),
      false,
    ],
  ];

  it.each(cases)("3種類の反転条件と中間区分を評価する", (condition, current, expected) => {
    expect(evaluateConclusionFlip(condition, initial, current)).toBe(expected);
  });

  it("立ち上がりだけ通知し、偽またはnullで再武装する", () => {
    const lesson = structuredClone(meanMedianLesson);
    lesson.pitfalls[0]!.conclusionFlip = {
      when: { kind: "metric-order", metricA: "mean", metricB: "median" },
      notice: "順位が反転しました。",
    };
    const baseline = new Map<string, number | null>([
      ["mean", 10],
      ["median", 5],
    ]);
    const flipped = new Map<string, number | null>([
      ["mean", 4],
      ["median", 8],
    ]);
    const first = evaluateConclusionFlipEdges(
      lesson,
      baseline,
      flipped,
      new Map(),
    );
    const held = evaluateConclusionFlipEdges(
      lesson,
      baseline,
      flipped,
      first.activeByPitfall,
    );
    const rearmed = evaluateConclusionFlipEdges(
      lesson,
      baseline,
      new Map([
        ["mean", null],
        ["median", 8],
      ]),
      held.activeByPitfall,
    );
    const second = evaluateConclusionFlipEdges(
      lesson,
      baseline,
      flipped,
      rearmed.activeByPitfall,
    );

    expect(first.notices).toHaveLength(1);
    expect(held.notices).toHaveLength(0);
    expect(rearmed.activeByPitfall.get("outlier")).toBe(false);
    expect(second.notices).toHaveLength(1);
    expect(
      evaluateConclusionFlipEdges(lesson, baseline, flipped, new Map()).notices,
    ).toHaveLength(1);
  });
});
