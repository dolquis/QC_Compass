export type SerializableValue =
  | null
  | boolean
  | number
  | string
  | SerializableValue[]
  | { [key: string]: SerializableValue };

export type ContentId = string;
export type MethodId = ContentId;
export type DiagnosticCode = string;
export type AssumptionId = string;

export type Severity = "error" | "warning" | "info";

export interface AlternativeSuggestion {
  label: string;
  reason: string;
  methodId?: MethodId;
}

export interface AnalysisWarning {
  code: DiagnosticCode;
  severity: Severity;
  what: string;
  impact: string;
  checkPoints: string[];
  alternatives: AlternativeSuggestion[];
  detail?: Record<string, SerializableValue>;
}

export type AssumptionState =
  | "satisfied"
  | "violated"
  | "unverified"
  | "not-applicable";

export interface AssumptionStatus {
  id: AssumptionId;
  label: string;
  state: AssumptionState;
  basis: string;
  code?: DiagnosticCode;
}

export interface DiagnosticValue {
  id: string;
  label: string;
  value: number | string | boolean | null;
  unit?: string;
  interpretation?: string;
  code?: DiagnosticCode;
}

export type ColumnType =
  | "number"
  | "integer"
  | "ratio"
  | "category"
  | "boolean"
  | "date"
  | "datetime"
  | "time"
  | "string"
  | "id";

export type ColumnRole =
  | "measurement"
  | "group"
  | "time"
  | "count"
  | "denominator"
  | "id"
  | "spec";

export type ExcelVersion = "excel-2016" | "microsoft-365";

export type DefinitionOptions =
  | { mode: "general" }
  | { mode: "excel"; excelVersion: ExcelVersion };

export type DefinitionModeTag = "general" | "excel" | "not-applicable";

export type MissingPolicy = "reject" | "omit" | "pairwise" | "listwise";
export type UnivariateMissingPolicy = Extract<
  MissingPolicy,
  "reject" | "omit"
>;

export const DESCRIPTIVE_STATISTIC_KEYS = [
  "count",
  "missing-count",
  "mean",
  "median",
  "sample-variance",
  "population-variance",
  "sample-stddev",
  "population-stddev",
  "min",
  "max",
  "range",
  "interquartile-range",
  "sum",
] as const;

export type DescriptiveStatisticKey =
  (typeof DESCRIPTIVE_STATISTIC_KEYS)[number];

export type StatisticKey =
  | DescriptiveStatisticKey
  | "descriptive-summary";

export interface InputSummary {
  rowCount: number;
  usedCount: number;
  missingCount: number;
  excludedCount: number;
  columnRoles: Record<string, ColumnRole>;
}

export interface CalculationMetadata {
  contractVersion: string;
  engineVersion: string;
  calculatedAt: string;
  statistic: StatisticKey;
  definitionMode: DefinitionModeTag;
  excelVersion?: ExcelVersion;
  missingPolicy: MissingPolicy;
  input: InputSummary;
  parameters: Record<string, SerializableValue>;
  randomSeed?: number;
  durationMs?: number;
}

export interface AnalysisResult<T> {
  value?: T;
  warnings: AnalysisWarning[];
  assumptions: AssumptionStatus[];
  diagnostics: DiagnosticValue[];
  metadata: CalculationMetadata;
}

export interface DescriptiveSummary {
  count: number;
  missingCount: number;
  sum: number | null;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  range: number | null;
  interquartileRange: number | null;
  sampleVariance: number | null;
  populationVariance: number | null;
  sampleStdDev: number | null;
  populationStdDev: number | null;
}

export type NumericInput = ReadonlyArray<number | null> | Float64Array;

export interface DiagnosticDefinition {
  code: DiagnosticCode;
  severity: Severity;
  requiresAlternative: boolean;
  summary: string;
}

export interface AssumptionDefinition {
  id: AssumptionId;
  label: string;
}

export const DATA_CONTRACT_VERSION = "0";
export const ANALYSIS_ENGINE_VERSION = "0.1.0";

export const DIAGNOSTIC_DEFINITIONS = {
  "STAT-INPUT-001": {
    code: "STAT-INPUT-001",
    severity: "error",
    requiresAlternative: false,
    summary: "入力が空、または有効な値がありません",
  },
  "STAT-MISS-001": {
    code: "STAT-MISS-001",
    severity: "error",
    requiresAlternative: false,
    summary: "欠損値を含む入力が reject で指定されました",
  },
  "STAT-NUM-001": {
    code: "STAT-NUM-001",
    severity: "error",
    requiresAlternative: false,
    summary: "有限でない数値が含まれています",
  },
  "STAT-DF-001": {
    code: "STAT-DF-001",
    severity: "error",
    requiresAlternative: false,
    summary: "標本統計量を計算するための自由度が不足しています",
  },
  "STAT-DF-002": {
    code: "STAT-DF-002",
    severity: "warning",
    requiresAlternative: true,
    summary: "自由度不足のため複合結果の標本統計量は未定義です",
  },
  "STAT-SIZE-001": {
    code: "STAT-SIZE-001",
    severity: "warning",
    requiresAlternative: true,
    summary: "サンプル数が S0 の目安である 30 件を下回っています",
  },
  "STAT-CONST-001": {
    code: "STAT-CONST-001",
    severity: "warning",
    requiresAlternative: true,
    summary: "すべての値が同一です",
  },
} as const satisfies Record<string, DiagnosticDefinition>;

export type S0DiagnosticCode = keyof typeof DIAGNOSTIC_DEFINITIONS;

export const ASSUMPTION_DEFINITIONS = {
  "assume:no-missing": {
    id: "assume:no-missing",
    label: "欠損値がない",
  },
  "assume:numeric-scale": {
    id: "assume:numeric-scale",
    label: "数値尺度である",
  },
  "assume:independent-observations": {
    id: "assume:independent-observations",
    label: "観測が独立している",
  },
  "assume:normality": {
    id: "assume:normality",
    label: "母集団が正規分布に従う",
  },
} as const satisfies Record<string, AssumptionDefinition>;

export type S0AssumptionId = keyof typeof ASSUMPTION_DEFINITIONS;

export const DEFINITION_SENSITIVE_STATISTICS: readonly StatisticKey[] =
  Object.freeze(["interquartile-range"]);
