import type {
  InteractiveLesson,
  MethodEntry,
} from "@qc-compass/content-schema";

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

export const meanMedianMethods = [
  meanSource,
  medianSource,
  sampleStdDevSource,
  interquartileRangeSource,
].map((source) => parseJsonFrontMatter<MethodEntry>(source));
