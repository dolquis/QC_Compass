import {
  ANALYSIS_ENGINE_VERSION,
  DATA_CONTRACT_VERSION,
  type AnalysisResult,
  type AnalysisWarning,
  type AssumptionStatus,
  type CalculationMetadata,
  type DescriptiveSummary,
  type DiagnosticCode,
  type DiagnosticValue,
  type MissingPolicy,
  type NumericInput,
  type StatisticKey,
} from "./contracts.js";

// 計算コアは時計を参照しない純粋関数なので、S0 では「時刻未記録」を epoch で表す。
const DETERMINISTIC_CALCULATION_TIME = "1970-01-01T00:00:00.000Z";
const SMALL_SAMPLE_THRESHOLD = 30;

interface PreparedInput {
  values: number[];
  rowCount: number;
  missingCount: number;
  nonFiniteCount: number;
  excludedCount: number;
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
  missingPolicy: MissingPolicy,
  prepared: PreparedInput,
): CalculationMetadata {
  return {
    contractVersion: DATA_CONTRACT_VERSION,
    engineVersion: ANALYSIS_ENGINE_VERSION,
    calculatedAt: DETERMINISTIC_CALCULATION_TIME,
    statistic,
    definitionMode: "not-applicable",
    missingPolicy,
    input: {
      rowCount: prepared.rowCount,
      usedCount: prepared.values.length,
      missingCount: prepared.missingCount,
      excludedCount: prepared.excludedCount,
      columnRoles: { value: "measurement" },
    },
    parameters: {},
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
      value: prepared.excludedCount,
      unit: "件",
    },
  ];
}

function assumptions(prepared: PreparedInput): AssumptionStatus[] {
  return [
    {
      id: "assume:no-missing",
      label: "欠損値がない",
      state: prepared.missingCount === 0 ? "satisfied" : "violated",
      basis:
        prepared.missingCount === 0
          ? "入力に欠損値はありません"
          : `入力に欠損値が ${prepared.missingCount} 件あります`,
    },
    {
      id: "assume:numeric-scale",
      label: "数値尺度である",
      state: prepared.nonFiniteCount === 0 ? "satisfied" : "violated",
      basis:
        prepared.nonFiniteCount === 0
          ? "計算対象はすべて有限な数値です"
          : `有限でない数値が ${prepared.nonFiniteCount} 件あります`,
    },
    {
      id: "assume:independent-observations",
      label: "観測が独立している",
      state: "unverified",
      basis: "値の配列だけから観測の独立性は判定できません",
    },
    {
      id: "assume:normality",
      label: "母集団が正規分布に従う",
      state: "unverified",
      basis: "この記述統計では正規性を検定しません",
    },
  ];
}

function warning(
  code: DiagnosticCode,
  detail: Record<string, number> = {},
): AnalysisWarning {
  switch (code) {
    case "STAT-INPUT-001":
      return {
        code,
        severity: "error",
        what: "入力が空、または計算に使える値がありません。",
        impact: "記述統計量を計算できないため、結果は返しません。",
        checkPoints: ["対象列と欠損値の扱いを確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-MISS-001":
      return {
        code,
        severity: "error",
        what: "欠損値を含む入力に missingPolicy = reject が指定されています。",
        impact: "欠損値を暗黙に除外せず、結果は返しません。",
        checkPoints: ["欠損の発生理由と、除外してよい値かを確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-NUM-001":
      return {
        code,
        severity: "error",
        what: "入力または計算結果に NaN か Infinity が含まれています。",
        impact: "有限な統計量を保証できないため、結果は返しません。",
        checkPoints: ["入力値が有限な数値であることを確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-DF-001":
      return {
        code,
        severity: "error",
        what: "標本統計量に必要な 2 件以上の値がありません。",
        impact: "自由度が不足するため、この統計量は返しません。",
        checkPoints: ["有効な値が 2 件以上あるか確認してください。"],
        alternatives: [],
        detail,
      };
    case "STAT-DF-002":
      return {
        code,
        severity: "warning",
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
        severity: "warning",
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
        severity: "warning",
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
  missingPolicy: MissingPolicy,
): {
  prepared: PreparedInput;
  error?: AnalysisWarning;
} {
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
    excludedCount: missingPolicy === "reject" ? 0 : missingCount,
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
  if (values.length === 0) {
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
  missingPolicy: MissingPolicy,
  prepared: PreparedInput,
  error: AnalysisWarning,
): AnalysisResult<T> {
  return {
    warnings: [error],
    assumptions: assumptions(prepared),
    diagnostics: diagnostics(prepared),
    metadata: metadata(statistic, missingPolicy, prepared),
  };
}

export function descriptive(
  input: NumericInput,
  missingPolicy: MissingPolicy,
): AnalysisResult<DescriptiveSummary> {
  const { prepared, error } = prepareInput(input, missingPolicy);
  if (error) {
    return errorResult(
      "descriptive-summary",
      missingPolicy,
      prepared,
      error,
    );
  }

  const computed = computeSummary(prepared);
  if (containsNonFiniteSummary(computed.summary)) {
    return errorResult(
      "descriptive-summary",
      missingPolicy,
      prepared,
      warning("STAT-NUM-001"),
    );
  }

  return {
    value: computed.summary,
    warnings: advisoryWarnings(prepared, computed, true),
    assumptions: assumptions(prepared),
    diagnostics: diagnostics(prepared),
    metadata: metadata("descriptive-summary", missingPolicy, prepared),
  };
}

function scalar(
  input: NumericInput,
  missingPolicy: MissingPolicy,
  statistic: ScalarStatistic,
): AnalysisResult<number> {
  const { prepared, error } = prepareInput(input, missingPolicy);
  if (error) {
    return errorResult(statistic, missingPolicy, prepared, error);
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
  missingPolicy: MissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "count");
}

export function missingCount(
  input: NumericInput,
  missingPolicy: MissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "missing-count");
}

export function mean(
  input: NumericInput,
  missingPolicy: MissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "mean");
}

export function median(
  input: NumericInput,
  missingPolicy: MissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "median");
}

export function sampleStdDev(
  input: NumericInput,
  missingPolicy: MissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "sample-stddev");
}

export function populationStdDev(
  input: NumericInput,
  missingPolicy: MissingPolicy,
): AnalysisResult<number> {
  return scalar(input, missingPolicy, "population-stddev");
}
