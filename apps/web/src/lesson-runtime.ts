import type {
  AnalysisResult,
  DescriptiveSummary,
} from "@qc-compass/analysis-core";
import type {
  DefinitionOptions,
  InteractiveLesson,
  StatisticKey,
} from "@qc-compass/content-schema";

export interface MetricReading {
  id: string;
  label: string;
  value: number;
  decimals: number;
  emphasizeOnChange: boolean;
}

export function lessonDefinition(
  lesson: InteractiveLesson,
): DefinitionOptions {
  const definitions = lesson.metrics.flatMap((metric) =>
    metric.definition ? [metric.definition] : [],
  );
  const [first] = definitions;
  if (
    definitions.some(
      (definition) =>
        definition.mode !== first?.mode ||
        (definition.mode === "excel" &&
          first?.mode === "excel" &&
          definition.excelVersion !== first.excelVersion),
    )
  ) {
    throw new TypeError("教材内の指標定義が一致していません。");
  }
  return first ?? { mode: "general" };
}

function metricValue(
  summary: DescriptiveSummary,
  statistic: StatisticKey,
): number {
  let value: number | null;
  switch (statistic) {
    case "mean":
      value = summary.mean;
      break;
    case "median":
      value = summary.median;
      break;
    case "sample-stddev":
      value = summary.sampleStdDev;
      break;
    case "interquartile-range":
      value = summary.interquartileRange;
      break;
    default:
      throw new TypeError(
        `この教材では統計キー ${statistic} を表示できません。`,
      );
  }
  if (value === null) {
    throw new TypeError(`統計キー ${statistic} の値を表示できません。`);
  }
  return value;
}

export function metricReadings(
  lesson: InteractiveLesson,
  result: AnalysisResult<DescriptiveSummary>,
): MetricReading[] {
  if (!result.value) {
    throw new TypeError(
      result.warnings[0]?.what ?? "指標を計算できませんでした。",
    );
  }
  return lesson.metrics.map((metric) => ({
    id: metric.id,
    label: metric.label,
    value: metricValue(result.value as DescriptiveSummary, metric.statistic),
    decimals: metric.decimals,
    emphasizeOnChange: metric.emphasizeOnChange,
  }));
}

export function deltaLabel(delta: number, decimals: number): string {
  const rounded = Math.abs(delta).toFixed(decimals);
  if (Math.abs(delta) < 10 ** -(decimals + 1)) {
    return "変化なし";
  }
  return delta > 0 ? `増加 +${rounded}` : `減少 −${rounded}`;
}
