import type {
  AnalysisResult,
  DescriptiveSummary,
} from "@qc-compass/analysis-core";
import type {
  InteractiveLesson,
  StatisticKey,
} from "@qc-compass/content-schema";

export const INITIAL_VALUES = [10, 11, 12, 13, 14, 15, 16] as const;

export interface MetricReading {
  id: string;
  label: string;
  value: number;
  decimals: number;
  emphasizeOnChange: boolean;
}

function metricValue(
  summary: DescriptiveSummary,
  statistic: StatisticKey,
): number {
  switch (statistic) {
    case "mean":
      return summary.mean ?? 0;
    case "median":
      return summary.median ?? 0;
    case "sample-stddev":
      return summary.sampleStdDev ?? 0;
    case "interquartile-range":
      return summary.interquartileRange ?? 0;
    default:
      throw new TypeError(
        `この教材では統計キー ${statistic} を表示できません。`,
      );
  }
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
