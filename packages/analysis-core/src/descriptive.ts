import {
  ANALYSIS_ENGINE_VERSION,
  ASSUMPTION_DEFINITIONS,
  DATA_CONTRACT_VERSION,
  DIAGNOSTIC_DEFINITIONS,
  type AnalysisResult,
  type AnalysisWarning,
  type AssumptionStatus,
  type CalculationMetadata,
  type DefinitionOptions,
  type DescriptiveSummary,
  type DiagnosticValue,
  type NumericInput,
  type S0AssumptionId,
  type S0DiagnosticCode,
  type StatisticKey,
  type UnivariateMissingPolicy,
} from "./contracts.js";

const SMALL_SAMPLE_THRESHOLD = 30;

interface PreparedInput {
  values: number[];
  rowCount: number;
  missingCount: number;
  nonFiniteCount: number;
}

interface ComputedSummary {
  summary: DescriptiveSummary;
  isConstant: boolean;
}

type ScalarStatistic =
  | "count"
  | "missing-count"
  | "mean"
  | "median"
  | "sample-stddev"
  | "population-stddev";

const FIELD_BY_STATISTIC: Record<
  ScalarStatistic,
  keyof DescriptiveSummary
> = {
  count: "count",
  "missing-count": "missingCount",
  mean: "mean",
  median: "median",
  "sample-stddev": "sampleStdDev",
  "population-stddev": "populationStdDev",
};

function metadata(
  statistic: StatisticKey,
  missingPolicy: UnivariateMissingPolicy,
  prepared: PreparedInput,
  definition?: DefinitionOptions,
): CalculationMetadata {
  return {
    contractVersion: DATA_CONTRACT_VERSION,
    engineVersion: ANALYSIS_ENGINE_VERSION,
    calculatedAt: new Date().toISOString(),
    statistic,
    definitionMode: definition?.mode ?? "not-applicable",
    ...(definition?.mode === "excel"
      ? { excelVersion: definition.excelVersion }
      : {}),
    missingPolicy,
    input: {
      rowCount: prepared.rowCount,
      usedCount: prepared.values.length,
      missingCount: prepared.missingCount,
      excludedCount: 0,
      columnRoles: { value: "measurement" },
    },
    parameters: definition
      ? { interquartileRangeDefinition: "hyndman-fan-type-7" }
      : {},
  };
}

function diagnostics(prepared: PreparedInput): DiagnosticValue[] {
  return [
    {
      id: "diag:sample-size",
      label: "有効な値の件数",
      value: prepared.values.length,
      unit: "件",
    },
    {
      id: "diag:missing-count",
      label: "欠損値の件数",
      value: prepared.missingCount,
      unit: "件",
    },
    {
      id: "diag:excluded-count",
      label: "除外した値の件数",
      value: 0,
      unit: "件",
    },
  ];
}

function assumption(
  id: S0AssumptionId,
  state: AssumptionStatus["state"],
  basis: string,
): AssumptionStatus {
  return {
    ...ASSUMPTION_DEFINITIONS[id],
    state,
    basis,
  };
}

function assumptions(prepared: PreparedInput): AssumptionStatus[] {
  return [
    assumption(
      "assume:no-missing",
      prepared.missingCount === 0 ? "satisfied" : "violated",
      prepared.missingCount === 0
        ? "入力に欠損値はありません"
        : `入力に欠損値が ${prepared.missingCount} 件あります`,
    ),
    assumption(
      "assume:numeric-scale",
      prepared.nonFiniteCount === 0 ? "satisfied" : "violated",
      prepared.nonFiniteCount === 0
        ? "計算対象はすべて有限な数値です"
        : `有限でない数値が ${prepared.nonFiniteCount} 件あります`,
    ),
    assumption(
      "assume:independent-observations",
      "unverified",
      "値の配列だけから観測の独立性は判定できません",
    ),
    assumption(
      "assume:normality",
      "unverified",
      "この記述統計では正規性を検定しません",
    ),
  ];
}

function warning(
  code: S0DiagnosticCode,
  detail: Record<string, number> = {},
): AnalysisWarning {
  switch (code) {
    case "STAT-INPUT-001":
      return {
        code,
        severity: DIAGNOSTIC_DEFINITIONS[code].severity,
        what: "入力が空、または計算に使える値がありません。",
        impact: "記述統計量を計算できないため、結果は返しません。",
        checkPoints: ["対象列と欠損値の扱いを確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-MISS-001":
      return {
        code,
        severity: DIAGNOSTIC_DEFINITIONS[code].severity,
        what: "欠損値を含む入力に missingPolicy = reject が指定されています。",
        impact: "欠損値を暗黙に除外せず、結果は返しません。",
        checkPoints: ["欠損の発生理由と、除外してよい値かを確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-NUM-001":
      return {
        code,
        severity: DIAGNOSTIC_DEFINITIONS[code].severity,
        what: "入力または計算結果に NaN か Infinity が含まれています。",
        impact: "有限な統計量を保証できないため、結果は返しません。",
        checkPoints: ["入力値が有限な数値であることを確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-DF-001":
      return {
        code,
        severity: DIAGNOSTIC_DEFINITIONS[code].severity,
        what: "標本統計量に必要な 2 件以上の値がありません。",
        impact: "自由度が不足するため、この統計量は返しません。",
        checkPoints: ["有効な値が 2 件以上あるか確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-DF-002":
      return {
        code,
        severity: DIAGNOSTIC_DEFINITIONS[code].severity,
        what: "標本分散と標本標準偏差に必要な自由度が不足しています。",
        impact:
          "複合結果の sampleVariance と sampleStdDev は null です。ほかの統計量は利用できます。",
        checkPoints: ["標本統計量には有効な値が 2 件以上必要です。"],
        alternatives: [
          {
            label: "母標準偏差を確認する",
            reason: "1 件でも定義される母集団側の値を参考として確認できます。",
            methodId: "method:population-stddev",
          },
        ],
        detail,
      };
    case "STAT-SIZE-001":
      return {
        code,
        severity: DIAGNOSTIC_DEFINITIONS[code].severity,
        what: `有効な値が ${String(detail.sampleSize ?? 0)} 件で、S0 の目安である 30 件を下回っています。`,
        impact: "少数データでは外れ値や個々の観測の影響が大きくなります。",
        checkPoints: ["元データの分布と個々の値も併せて確認してください。"],
        alternatives: [
          {
            label: "中央値も確認する",
            reason: "平均だけでなく、外れ値の影響を受けにくい代表値と比較できます。",
            methodId: "method:median",
          },
        ],
        detail,
      };
    case "STAT-CONST-001":
      return {
        code,
        severity: DIAGNOSTIC_DEFINITIONS[code].severity,
        what: "有効な値がすべて同一で、ばらつきが 0 です。",
        impact: "分散や標準偏差だけではデータの取り違えを判別できません。",
        checkPoints: ["入力範囲、測定分解能、転記方法を確認してください。"],
        alternatives: [
          {
            label: "元データを確認する",
            reason: "同一値が実態か、入力や測定の問題かを切り分ける必要があります。",
          },
        ],
        detail,
      };
    default:
      throw new TypeError("未登録の診断コードです");
  }
}

function prepareInput(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
  allowEmpty = false,
): {
  prepared: PreparedInput;
  error?: AnalysisWarning;
} {
  if (missingPolicy !== "reject" && missingPolicy !== "omit") {
    throw new TypeError(
      "S0 の単変量統計では missingPolicy に reject または omit を指定してください",
    );
  }
  const source = Array.from(input);
  const missingCount = source.filter((value) => value === null).length;
  const numericValues = source.filter(
    (value): value is number => value !== null,
  );
  const nonFiniteCount = numericValues.filter(
    (value) => !Number.isFinite(value),
  ).length;
  const values = numericValues.filter((value) => Number.isFinite(value));
  const prepared: PreparedInput = {
    values,
    rowCount: source.length,
    missingCount,
    nonFiniteCount,
  };

  if (nonFiniteCount > 0) {
    return {
      prepared,
      error: warning("STAT-NUM-001", { nonFiniteCount }),
    };
  }
  if (missingCount > 0 && missingPolicy === "reject") {
    return {
      prepared,
      error: warning("STAT-MISS-001", { missingCount }),
    };
  }
  if (values.length === 0 && !allowEmpty) {
    return {
      prepared,
      error: warning("STAT-INPUT-001", {
        rowCount: source.length,
        missingCount,
      }),
    };
  }
  return { prepared };
}

function neumaierSum(values: readonly number[]): number {
  let total = 0;
  let compensation = 0;
  for (const value of values) {
    const next = total + value;
    compensation +=
      Math.abs(total) >= Math.abs(value)
        ? total - next + value
        : value - next + total;
    total = next;
  }
  return total + compensation;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function percentileType7(sorted: readonly number[], probability: number): number {
  const position = (sorted.length - 1) * probability;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  const lower = sorted[lowerIndex] as number;
  const upper = sorted[upperIndex] as number;
  return lower + (upper - lower) * (position - lowerIndex);
}

function computeSummary(prepared: PreparedInput): ComputedSummary {
  const { values, missingCount } = prepared;
  let runningMean = 0;
  let m2 = 0;
  let minimum = values[0] as number;
  let maximum = values[0] as number;

  values.forEach((value, index) => {
    const count = index + 1;
    const delta = value - runningMean;
    runningMean += delta / count;
    m2 += delta * (value - runningMean);
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  });

  const sorted = [...values].sort((left, right) => left - right);
  const midpoint = Math.floor(sorted.length / 2);
  const medianValue =
    sorted.length % 2 === 0
      ? ((sorted[midpoint - 1] as number) + (sorted[midpoint] as number)) / 2
      : (sorted[midpoint] as number);
  const firstQuartile = percentileType7(sorted, 0.25);
  const thirdQuartile = percentileType7(sorted, 0.75);
  const nonNegativeM2 = Math.max(0, m2);
  const populationVarianceValue = nonNegativeM2 / values.length;
  const sampleVarianceValue =
    values.length < 2 ? null : nonNegativeM2 / (values.length - 1);

  return {
    summary: {
      count: values.length,
      missingCount,
      sum: normalizeZero(neumaierSum(values)),
      mean: normalizeZero(runningMean),
      median: normalizeZero(medianValue),
      min: normalizeZero(minimum),
      max: normalizeZero(maximum),
      range: normalizeZero(maximum - minimum),
      interquartileRange: normalizeZero(thirdQuartile - firstQuartile),
      sampleVariance:
        sampleVarianceValue === null
          ? null
          : normalizeZero(sampleVarianceValue),
      populationVariance: normalizeZero(populationVarianceValue),
      sampleStdDev:
        sampleVarianceValue === null
          ? null
          : normalizeZero(Math.sqrt(sampleVarianceValue)),
      populationStdDev: normalizeZero(Math.sqrt(populationVarianceValue)),
    },
    isConstant: values.length >= 2 && minimum === maximum,
  };
}

function containsNonFiniteSummary(summary: DescriptiveSummary): boolean {
  return Object.values(summary).some(
    (value) => typeof value === "number" && !Number.isFinite(value),
  );
}

function advisoryWarnings(
  prepared: PreparedInput,
  computed: ComputedSummary,
  includeCompositeDegreesOfFreedom: boolean,
): AnalysisWarning[] {
  const warnings: AnalysisWarning[] = [];
  if (includeCompositeDegreesOfFreedom && prepared.values.length < 2) {
    warnings.push(
      warning("STAT-DF-002", { sampleSize: prepared.values.length }),
    );
  }
  if (prepared.values.length < SMALL_SAMPLE_THRESHOLD) {
    warnings.push(
      warning("STAT-SIZE-001", { sampleSize: prepared.values.length }),
    );
  }
  if (computed.isConstant) {
    warnings.push(
      warning("STAT-CONST-001", { sampleSize: prepared.values.length }),
    );
  }
  return warnings;
}

function errorResult<T>(
  statistic: StatisticKey,
  missingPolicy: UnivariateMissingPolicy,
  prepared: PreparedInput,
  error: AnalysisWarning,
  definition?: DefinitionOptions,
): AnalysisResult<T> {
  return {
    warnings: [error],
    assumptions: assumptions(prepared),
    diagnostics: diagnostics(prepared),
    metadata: metadata(statistic, missingPolicy, prepared, definition),
  };
}

export function descriptive(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
  definition: DefinitionOptions,
): AnalysisResult<DescriptiveSummary> {
  const { prepared, error } = prepareInput(input, missingPolicy);
  if (error) {
    return errorResult(
      "descriptive-summary",
      missingPolicy,
      prepared,
      error,
      definition,
    );
  }

  const computed = computeSummary(prepared);
  if (containsNonFiniteSummary(computed.summary)) {
    return errorResult(
      "descriptive-summary",
      missingPolicy,
      prepared,
      warning("STAT-NUM-001"),
      definition,
    );
  }

  return {
    value: computed.summary,
    warnings: advisoryWarnings(prepared, computed, true),
    assumptions: assumptions(prepared),
    diagnostics: diagnostics(prepared),
    metadata: metadata(
      "descriptive-summary",
      missingPolicy,
      prepared,
      definition,
    ),
  };
}

function scalar(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
  statistic: ScalarStatistic,
): AnalysisResult<number> {
  const isCountStatistic =
    statistic === "count" || statistic === "missing-count";
  const { prepared, error } = prepareInput(
    input,
    missingPolicy,
    isCountStatistic,
  );
  if (error) {
    return errorResult(statistic, missingPolicy, prepared, error);
  }
  if (isCountStatistic) {
    return {
      value:
        statistic === "count"
          ? prepared.values.length
          : prepared.missingCount,
      warnings: [],
      assumptions: assumptions(prepared),
      diagnostics: diagnostics(prepared),
      metadata: metadata(statistic, missingPolicy, prepared),
    };
  }
  if (
    statistic === "sample-stddev" &&
    prepared.values.length < 2
  ) {
    return errorResult(
      statistic,
      missingPolicy,
      prepared,
      warning("STAT-DF-001", { sampleSize: prepared.values.length }),
    );
  }

  const computed = computeSummary(prepared);
  const value = computed.summary[FIELD_BY_STATISTIC[statistic]];
  if (value === null || !Number.isFinite(value)) {
    return errorResult(
      statistic,
      missingPolicy,
      prepared,
      warning("STAT-NUM-001"),
    );
  }

  return {
    value,
    warnings: advisoryWarnings(prepared, computed, false),
    assumptions: assumptions(prepared),
    diagnostics: diagnostics(prepared),
    metadata: metadata(statistic, missingPolicy, prepared),
  };
}

export function count(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "count");
}

export function missingCount(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "missing-count");
}

export function mean(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "mean");
}

export function median(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "median");
}

export function sampleStdDev(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "sample-stddev");
}

export function populationStdDev(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "population-stddev");
}
