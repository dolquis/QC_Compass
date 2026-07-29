import type {
  InteractiveLesson,
  MethodEntry,
} from "@qc-compass/content-schema";

import meanMedianDatasetSource from "../../../content/datasets/mean-median.csv?raw";
import lessonSource from "../../../content/lessons/mean-vs-median.md?raw";
import interquartileRangeSource from "../../../content/methods/interquartile-range.md?raw";
import meanSource from "../../../content/methods/mean.md?raw";
import medianSource from "../../../content/methods/median.md?raw";
import sampleStdDevSource from "../../../content/methods/sample-stddev.md?raw";

function parseJsonFrontMatter<T>(source: string): T {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(source);
  if (!match?.[1]) {
    throw new TypeError("教材の JSON front matter が見つかりません。");
  }
  // build:desktop が validate:content を先に実行するため、UI には Zod を同梱しない。
  return JSON.parse(match[1]) as T;
}

export const meanMedianLesson =
  parseJsonFrontMatter<InteractiveLesson>(lessonSource);

const datasetSources: Readonly<Record<string, string>> = {
  "dataset:mean-median": meanMedianDatasetSource,
};

export function lessonDatasetValues(lesson: InteractiveLesson): number[] {
  const source = datasetSources[lesson.simulation.datasetId];
  if (!source) {
    throw new TypeError(
      `教材データセット ${lesson.simulation.datasetId} を読み込めません。`,
    );
  }
  const [headerLine, ...rows] = source.trim().split(/\r?\n/u);
  const headers = headerLine?.split(",") ?? [];
  const valueIndex = headers.indexOf("value");
  if (valueIndex < 0) {
    throw new TypeError("教材データセットに value 列がありません。");
  }
  const values = rows.map((row) => Number(row.split(",")[valueIndex]));
  if (values.length === 0 || values.some((value) => !Number.isFinite(value))) {
    throw new TypeError("教材データセットの value 列が不正です。");
  }
  return values;
}

export const meanMedianMethods = [
  meanSource,
  medianSource,
  sampleStdDevSource,
  interquartileRangeSource,
].map((source) => parseJsonFrontMatter<MethodEntry>(source));
