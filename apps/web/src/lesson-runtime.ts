import type {
  AnalysisWarning,
  AnalysisResult,
  DescriptiveSummary,
} from "@qc-compass/analysis-core";
import type {
  DefinitionOptions,
  FlipCondition,
  InteractiveLesson,
  ObservationCondition,
  ObservationMessage,
  StatisticKey,
} from "@qc-compass/content-schema";

export const OBSERVATION_DISPLAY_LIMIT = 2;

export interface MetricReading {
  id: string;
  label: string;
  value: number | null;
  decimals: number;
  emphasizeOnChange: boolean;
  warning?: AnalysisWarning;
}

export type SimulationControlValue = number | string | boolean | null;

export interface LessonSimulationState {
  controls: Readonly<Record<string, SimulationControlValue>>;
}

export interface LessonSimulationResult {
  values: number[];
  outlierIndexes: ReadonlySet<number>;
}

interface SimulationPoint {
  value: number;
  isOutlier: boolean;
}

export interface ObservationEvaluationState {
  initialMetrics: ReadonlyMap<string, number | null>;
  currentMetrics: ReadonlyMap<string, number | null>;
  usedControlIds: ReadonlySet<string>;
}

export interface ConclusionFlipNotice {
  pitfallId: string;
  notice: string;
}

export interface ConclusionFlipEvaluation {
  activeByPitfall: ReadonlyMap<string, boolean>;
  notices: ConclusionFlipNotice[];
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
): number | null {
  switch (statistic) {
    case "count":
      return summary.count;
    case "missing-count":
      return summary.missingCount;
    case "sum":
      return summary.sum;
    case "mean":
      return summary.mean;
    case "median":
      return summary.median;
    case "sample-variance":
      return summary.sampleVariance;
    case "population-variance":
      return summary.populationVariance;
    case "sample-stddev":
      return summary.sampleStdDev;
    case "population-stddev":
      return summary.populationStdDev;
    case "min":
      return summary.min;
    case "max":
      return summary.max;
    case "range":
      return summary.range;
    case "interquartile-range":
      return summary.interquartileRange;
    case "descriptive-summary":
      throw new TypeError(
        "複合結果 descriptive-summary は単一指標として表示できません。",
      );
    default:
      throw new TypeError(
        `この教材では統計キー ${statistic} を表示できません。`,
      );
  }
}

function warningForNullMetric(
  statistic: StatisticKey,
  warnings: readonly AnalysisWarning[],
): AnalysisWarning | undefined {
  const warningCodeByStatistic: Partial<Record<StatisticKey, string>> = {
    "sample-variance": "STAT-DF-002",
    "sample-stddev": "STAT-DF-002",
  };
  const warningCode = warningCodeByStatistic[statistic];
  return warningCode
    ? warnings.find((warning) => warning.code === warningCode)
    : undefined;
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
  return lesson.metrics.map((metric) => {
    const value = metricValue(
      result.value as DescriptiveSummary,
      metric.statistic,
    );
    const reading: MetricReading = {
      id: metric.id,
      label: metric.label,
      value,
      decimals: metric.decimals,
      emphasizeOnChange: metric.emphasizeOnChange,
    };
    const warning =
      value === null
        ? warningForNullMetric(metric.statistic, result.warnings)
        : undefined;
    return warning ? { ...reading, warning } : reading;
  });
}

export function createLessonSimulationState(
  lesson: InteractiveLesson,
  initialValues: readonly number[],
): LessonSimulationState {
  return {
    controls: Object.fromEntries(
      lesson.simulation.controls.map((control) => {
        switch (control.kind) {
          case "add-outlier":
            return [control.id, null];
          case "remove-point":
          case "shuffle-time-order":
            return [control.id, false];
          case "sample-size":
            return [
              control.id,
              Math.min(control.max, Math.max(control.min, initialValues.length)),
            ];
          case "distribution":
            return [control.id, null];
        }
      }),
    ),
  };
}

function seededRandom(seed: number): () => number {
  let state = (seed || 1) >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4_294_967_296;
  };
}

function normalSample(random: () => number): number {
  const first = Math.max(random(), Number.EPSILON);
  const second = random();
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * second);
}

function stableStringHash(value: string): number {
  let hash = 2_166_136_261;
  for (const character of value) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 16_777_619);
  }
  return hash >>> 0;
}

function controlSeed(lesson: InteractiveLesson, controlId: string): number {
  return (
    lesson.simulation.seed ^
    stableStringHash(`${lesson.simulation.generatorVersion}:${controlId}`)
  ) >>> 0;
}

function generatedDistribution(
  distribution: string,
  count: number,
  seed: number,
): SimulationPoint[] {
  const random = seededRandom(seed);
  return Array.from({ length: count }, (_, index) => {
    let value: number;
    switch (distribution) {
      case "normal":
        value = 50 + normalSample(random) * 10;
        break;
      case "lognormal":
        value = Math.exp(3.7 + normalSample(random) * 0.35);
        break;
      case "bimodal":
        value = (random() < 0.5 ? 35 : 65) + normalSample(random) * 5;
        break;
      case "with-outlier":
        value = index === count - 1 ? 100 : 50 + normalSample(random) * 8;
        break;
      case "drift":
        value = 30 + index * 2 + normalSample(random) * 2;
        break;
      default:
        value = 50 + normalSample(random) * 10;
        break;
    }
    return {
      value,
      isOutlier: distribution === "with-outlier" && index === count - 1,
    };
  });
}

function resamplePoints(
  points: readonly SimulationPoint[],
  count: number,
  seed: number,
): SimulationPoint[] {
  if (points.length === 0 || count <= 0) return [];
  if (count === points.length) return [...points];

  const random = seededRandom(seed);
  if (count < points.length) {
    const candidates = [...points];
    for (let index = candidates.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [candidates[index], candidates[other]] = [
        candidates[other]!,
        candidates[index]!,
      ];
    }
    return candidates.slice(0, count);
  }

  return Array.from(
    { length: count },
    () => points[Math.floor(random() * points.length)]!,
  );
}

function shuffledPoints(
  points: readonly SimulationPoint[],
  seed: number,
): SimulationPoint[] {
  const random = seededRandom(seed);
  const shuffled = [...points];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other]!, shuffled[index]!];
  }
  return shuffled;
}

export function lessonSimulationResult(
  lesson: InteractiveLesson,
  initialValues: readonly number[],
  state: LessonSimulationState,
): LessonSimulationResult {
  let points: SimulationPoint[] = initialValues.map((value) => ({
    value,
    isOutlier: false,
  }));
  const controls = lesson.simulation.controls;

  for (const control of controls.filter(
    (item) => item.kind === "distribution",
  )) {
    const value = state.controls[control.id];
    if (typeof value === "string" && value.length > 0) {
      points = generatedDistribution(
        value,
        points.length,
        controlSeed(lesson, control.id),
      );
    }
  }

  for (const control of controls.filter(
    (item) => item.kind === "sample-size",
  )) {
    const value = state.controls[control.id];
    if (typeof value === "number") {
      points = resamplePoints(
        points,
        Math.round(value),
        controlSeed(lesson, control.id),
      );
    }
  }

  for (const control of controls.filter(
    (item) => item.kind === "remove-point",
  )) {
    if (state.controls[control.id] === true) points = points.slice(0, -1);
  }

  for (const control of controls.filter(
    (item) => item.kind === "add-outlier",
  )) {
    const value = state.controls[control.id];
    if (typeof value === "number" && Number.isFinite(value)) {
      points.push({ value, isOutlier: true });
    }
  }

  for (const control of controls.filter(
    (item) => item.kind === "shuffle-time-order",
  )) {
    if (state.controls[control.id] === true) {
      points = shuffledPoints(points, controlSeed(lesson, control.id));
    }
  }

  return {
    values: points.map((point) => point.value),
    outlierIndexes: new Set(
      points.flatMap((point, index) => (point.isOutlier ? [index] : [])),
    ),
  };
}

export function lessonSimulationValues(
  lesson: InteractiveLesson,
  initialValues: readonly number[],
  state: LessonSimulationState,
): number[] {
  return lessonSimulationResult(lesson, initialValues, state).values;
}

export function usedSimulationControlIds(
  lesson: InteractiveLesson,
  initialValues: readonly number[],
  state: LessonSimulationState,
): ReadonlySet<string> {
  const initial = createLessonSimulationState(lesson, initialValues);
  return new Set(
    lesson.simulation.controls.flatMap((control) =>
      state.controls[control.id] !== initial.controls[control.id]
        ? [control.id]
        : [],
    ),
  );
}

export function metricMap(
  readings: readonly MetricReading[],
): ReadonlyMap<string, number | null> {
  return new Map(readings.map((reading) => [reading.id, reading.value]));
}

function compare(
  value: number,
  comparator: ">" | ">=" | "<" | "<=",
  threshold: number,
): boolean {
  switch (comparator) {
    case ">":
      return value > threshold;
    case ">=":
      return value >= threshold;
    case "<":
      return value < threshold;
    case "<=":
      return value <= threshold;
  }
}

export function evaluateObservationCondition(
  condition: ObservationCondition,
  state: ObservationEvaluationState,
): boolean {
  if (condition.kind === "all") {
    return condition.conditions.every((item) =>
      evaluateObservationCondition(item, state),
    );
  }
  if (condition.kind === "control-used") {
    return state.usedControlIds.has(condition.controlId);
  }
  if (condition.kind === "metric-threshold") {
    const value = state.currentMetrics.get(condition.metric);
    return value != null
      ? compare(value, condition.comparator, condition.threshold)
      : false;
  }
  if (condition.kind === "metric-gap") {
    const valueA = state.currentMetrics.get(condition.metricA);
    const valueB = state.currentMetrics.get(condition.metricB);
    if (valueA == null || valueB == null) return false;
    const magnitude =
      condition.scale === "absolute"
        ? Math.abs(valueA - valueB)
        : valueB === 0
          ? null
          : Math.abs(valueA - valueB) / Math.abs(valueB);
    return magnitude != null
      ? compare(magnitude, condition.comparator, condition.threshold)
      : false;
  }

  const initial = state.initialMetrics.get(condition.metric);
  const current = state.currentMetrics.get(condition.metric);
  if (initial == null || current == null) return false;
  const difference = current - initial;
  const directionMatches =
    condition.direction === "any" ||
    (condition.direction === "increase" && difference > 0) ||
    (condition.direction === "decrease" && difference < 0);
  if (!directionMatches) return false;
  const magnitude =
    condition.scale === "absolute"
      ? Math.abs(difference)
      : initial === 0
        ? null
        : Math.abs(difference) / Math.abs(initial);
  return magnitude != null
    ? compare(magnitude, condition.comparator, condition.threshold)
    : false;
}

export function selectObservationMessages(
  lesson: InteractiveLesson,
  state: ObservationEvaluationState,
): ObservationMessage[] {
  const selected = lesson.observations
    .filter((observation) =>
      evaluateObservationCondition(observation.when, state),
    )
    .slice(0, OBSERVATION_DISPLAY_LIMIT)
    .map((observation) => observation.message);
  return selected.length > 0 ? selected : [lesson.fallbackObservation];
}

function metricValueFromMap(
  values: ReadonlyMap<string, number | null>,
  metric: string,
): number | null {
  return values.get(metric) ?? null;
}

export function evaluateConclusionFlip(
  condition: FlipCondition,
  initialMetrics: ReadonlyMap<string, number | null>,
  currentMetrics: ReadonlyMap<string, number | null>,
): boolean {
  if (condition.kind === "metric-order") {
    const initialA = metricValueFromMap(initialMetrics, condition.metricA);
    const initialB = metricValueFromMap(initialMetrics, condition.metricB);
    const currentA = metricValueFromMap(currentMetrics, condition.metricA);
    const currentB = metricValueFromMap(currentMetrics, condition.metricB);
    if (
      initialA == null ||
      initialB == null ||
      currentA == null ||
      currentB == null
    ) {
      return false;
    }
    const initialOrder = Math.sign(initialA - initialB);
    const currentOrder = Math.sign(currentA - currentB);
    return initialOrder !== 0 && currentOrder !== 0 && initialOrder !== currentOrder;
  }
  if (condition.kind === "threshold-cross") {
    const initial = metricValueFromMap(initialMetrics, condition.metric);
    const current = metricValueFromMap(currentMetrics, condition.metric);
    return initial != null && current != null
      ? (initial >= condition.threshold) !== (current >= condition.threshold)
      : false;
  }
  const initial = metricValueFromMap(initialMetrics, condition.metric);
  const current = metricValueFromMap(currentMetrics, condition.metric);
  if (initial == null || current == null) return false;
  const initialSign = Math.sign(initial);
  const currentSign = Math.sign(current);
  return initialSign !== 0 && currentSign !== 0 && initialSign !== currentSign;
}

export function evaluateConclusionFlipEdges(
  lesson: InteractiveLesson,
  initialMetrics: ReadonlyMap<string, number | null>,
  currentMetrics: ReadonlyMap<string, number | null>,
  previous: ReadonlyMap<string, boolean>,
): ConclusionFlipEvaluation {
  const activeByPitfall = new Map<string, boolean>();
  const notices: ConclusionFlipNotice[] = [];
  for (const pitfall of lesson.pitfalls) {
    const active = pitfall.conclusionFlip
      ? evaluateConclusionFlip(
          pitfall.conclusionFlip.when,
          initialMetrics,
          currentMetrics,
        )
      : false;
    activeByPitfall.set(pitfall.id, active);
    if (active && !previous.get(pitfall.id) && pitfall.conclusionFlip) {
      notices.push({
        pitfallId: pitfall.id,
        notice: pitfall.conclusionFlip.notice,
      });
    }
  }
  return { activeByPitfall, notices };
}

export function deltaLabel(delta: number, decimals: number): string {
  const rounded = Math.abs(delta).toFixed(decimals);
  if (Math.abs(delta) < 10 ** -(decimals + 1)) {
    return "変化なし";
  }
  return delta > 0 ? `増加 +${rounded}` : `減少 −${rounded}`;
}
