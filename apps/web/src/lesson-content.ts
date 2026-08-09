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

export function parseJsonFrontMatter<T>(source: string): T {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(source);
  if (!match?.[1]) {
    throw new TypeError("教材の JSON front matter が見つかりません。");
  }
  // build:desktop が validate:content を先に実行するため、UI には Zod を同梱しない。
  return JSON.parse(match[1]) as T;
}

export interface LessonBodySections {
  consultation: string[];
  explanation: string[];
}

function parseLessonBodySections(source: string): LessonBodySections {
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u, "");
  const sections = new Map<string, string[]>();
  let heading = "";
  for (const line of body.split(/\r?\n/u)) {
    const match = /^##\s+(.+?)\s*$/u.exec(line);
    if (match?.[1]) {
      heading = match[1];
      sections.set(heading, []);
    } else if (heading) {
      sections.get(heading)?.push(line);
    }
  }
  const paragraphs = (name: string): string[] => {
    const lines = sections.get(name) ?? [];
    return lines
      .join("\n")
      .trim()
      .split(/\r?\n\s*\r?\n/u)
      .map((paragraph) => paragraph.replace(/\s*\r?\n\s*/gu, " ").trim())
      .filter(Boolean);
  };
  return {
    consultation: paragraphs("現場の相談"),
    explanation: paragraphs("種明かし"),
  };
}

export const meanMedianLesson =
  parseJsonFrontMatter<InteractiveLesson>(lessonSource);
export const meanMedianLessonSections = parseLessonBodySections(lessonSource);

const datasetSources: Readonly<Record<string, string>> = {
  "dataset:mean-median": meanMedianDatasetSource,
};

export function parseLessonDatasetValues(source: string): number[] {
  const [headerLine, ...rows] = source
    .replace(/\r?\n$/u, "")
    .split(/\r?\n/u);
  const headers = headerLine?.split(",") ?? [];
  const valueIndex = headers.indexOf("value");
  if (valueIndex < 0) {
    throw new TypeError("教材データセットに value 列がありません。");
  }
  const values = rows.map((row) => {
    const cell = row.split(",")[valueIndex];
    if (cell === undefined || cell.trim() === "") {
      throw new TypeError("教材データセットの value 列に空セルがあります。");
    }
    return Number(cell);
  });
  if (values.length === 0 || values.some((value) => !Number.isFinite(value))) {
    throw new TypeError("教材データセットの value 列が不正です。");
  }
  return values;
}

export function lessonDatasetValues(lesson: InteractiveLesson): number[] {
  const source = datasetSources[lesson.simulation.datasetId];
  if (!source) {
    throw new TypeError(
      `教材データセット ${lesson.simulation.datasetId} を読み込めません。`,
    );
  }
  return parseLessonDatasetValues(source);
}

export const meanMedianMethods = [
  meanSource,
  medianSource,
  sampleStdDevSource,
  interquartileRangeSource,
].map((source) => parseJsonFrontMatter<MethodEntry>(source));
