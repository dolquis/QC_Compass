/// <reference types="node" />

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  DESCRIPTIVE_STATISTIC_KEYS,
  descriptive,
  type DefinitionOptions,
  type DescriptiveStatisticKey,
  type DescriptiveSummary,
  type UnivariateMissingPolicy,
} from "@qc-compass/analysis-core";
import type { AnySchema } from "ajv";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";

type GoldenStatistic = DescriptiveStatisticKey;

interface ValueExpectation {
  statistic: GoldenStatistic;
  kind: "value";
  expected: string;
  tolerance: {
    kind: "absolute" | "relative";
    value: number;
  };
  origin: Record<string, unknown>;
  calibration?: {
    referenceAlgorithm: string;
    referenceLre: number | null;
    rejectedAlgorithm?: string;
    rejectedLre?: number | null;
  };
}

interface NullExpectation {
  statistic: GoldenStatistic;
  kind: "null";
  diagnostic: {
    code: string;
    severity: "warning" | "info";
  };
}

interface PendingExpectation {
  statistic: GoldenStatistic;
  kind: "pending";
  note?: string;
}

type GoldenExpectation = ValueExpectation | NullExpectation;

interface GoldenCaseBase {
  caseId: string;
  title: string;
  target: "descriptive";
  input: {
    file: string;
    column: string;
    rowCount: number;
  };
  dataProvenance: Record<string, unknown>;
}

interface CertifiedGoldenCase extends GoldenCaseBase {
  status: "certified";
  conditions: {
    missingPolicy: UnivariateMissingPolicy;
    definitionMode: "general" | "excel";
    excelVersion?: "excel-2016" | "microsoft-365";
  };
  result: {
    kind: "value-present" | "value-omitted";
    diagnostic?: {
      code: string;
      severity: "error";
    };
  };
  expectations: GoldenExpectation[];
  expectedWarnings: string[];
}

interface PendingGoldenCase extends GoldenCaseBase {
  status: "pending";
  resolvedBy: string;
  conditions: {
    missingPolicy: UnivariateMissingPolicy;
    definitionMode: "general" | "excel" | "not-applicable";
  };
  expectations: PendingExpectation[];
}

type GoldenCase = CertifiedGoldenCase | PendingGoldenCase;

function definitionOptions(
  conditions: CertifiedGoldenCase["conditions"],
): DefinitionOptions {
  return conditions.definitionMode === "excel"
    ? {
        mode: "excel",
        excelVersion: conditions.excelVersion ?? "microsoft-365",
      }
    : { mode: "general" };
}

const FIELD_BY_STATISTIC = {
  count: "count",
  "missing-count": "missingCount",
  sum: "sum",
  mean: "mean",
  median: "median",
  min: "min",
  max: "max",
  range: "range",
  "interquartile-range": "interquartileRange",
  "sample-variance": "sampleVariance",
  "population-variance": "populationVariance",
  "sample-stddev": "sampleStdDev",
  "population-stddev": "populationStdDev",
} as const satisfies Record<GoldenStatistic, keyof DescriptiveSummary>;

const goldenRoot = dirname(fileURLToPath(import.meta.url));
const descriptiveRoot = join(goldenRoot, "descriptive");
const schemaPath = join(goldenRoot, "schema", "golden-case.schema.json");
const pendingExamplePath = join(
  goldenRoot,
  "schema",
  "examples",
  "pending-handoff.example.json",
);
const goldenSchema = JSON.parse(
  readFileSync(schemaPath, "utf8"),
) as AnySchema;
const schemaValidator = new Ajv2020({
  allErrors: true,
  strict: false,
});
addFormats(schemaValidator);
const validateGoldenCase =
  schemaValidator.compile<GoldenCase>(goldenSchema);

function validateTolerance(
  expectation: ValueExpectation,
  caseId: string,
): void {
  const expected = Number(expectation.expected);
  if (!Number.isFinite(expected)) {
    throw new TypeError(
      `GOLD-TOL-001: ${caseId} / ${expectation.statistic} の期待値が有限数ではありません`,
    );
  }
  if (expectation.tolerance.kind === "relative" && expected === 0) {
    throw new TypeError(
      `GOLD-TOL-001: ${caseId} / ${expectation.statistic} は期待値 0 に相対許容差を指定できません`,
    );
  }
}

function loadCases(): Array<{ directory: string; goldenCase: GoldenCase }> {
  return readdirSync(descriptiveRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const directory = join(descriptiveRoot, entry.name);
      const expectedPath = join(directory, "expected.json");
      const parsed: unknown = JSON.parse(readFileSync(expectedPath, "utf8"));
      if (!validateGoldenCase(parsed)) {
        throw new TypeError(
          `GOLD-SCHEMA-001: ${expectedPath}\n${JSON.stringify(validateGoldenCase.errors)}`,
        );
      }
      const goldenCase = parsed as GoldenCase;
      if (goldenCase.status === "certified") {
        for (const expectation of goldenCase.expectations) {
          if (expectation.kind === "value") {
            validateTolerance(expectation, goldenCase.caseId);
          }
        }
      }
      return { directory, goldenCase };
    });
}

function readValues(
  path: string,
  column: string,
  expectedRows: number,
): Array<number | null> {
  const lines = readFileSync(path, "utf8").trimEnd().split(/\r?\n/u);
  const headers = lines[0]?.split(",") ?? [];
  const columnIndex = headers.indexOf(column);
  if (headers.length < 2 || headers[0] !== "row_id" || columnIndex < 0) {
    throw new TypeError(`GOLD-SCHEMA-001: ${path} の見出しが不正です`);
  }

  const rows = lines.slice(1);
  if (rows.length !== expectedRows) {
    throw new TypeError(
      `GOLD-SCHEMA-001: ${path} の行数 ${rows.length} は期待 ${expectedRows} と一致しません`,
    );
  }

  return rows.map((line) => {
    const cell = line.split(",")[columnIndex];
    if (cell === undefined || cell === "") {
      return null;
    }
    const value = Number(cell);
    if (!Number.isFinite(value)) {
      throw new TypeError(`GOLD-SCHEMA-001: ${path} に有限でない数値があります`);
    }
    return value;
  });
}

function correctDigits(actual: number, expected: number): number {
  const error = Math.abs(actual - expected);
  if (error === 0) {
    return Number.POSITIVE_INFINITY;
  }
  if (expected === 0) {
    return -Math.log10(error);
  }
  return -Math.log10(error / Math.abs(expected));
}

function compareValue(
  actual: number,
  expectation: ValueExpectation,
  goldenCase: CertifiedGoldenCase,
  inputPath: string,
): void {
  const expected = Number(expectation.expected);
  const difference = Math.abs(actual - expected);
  const relativeError =
    expected === 0 ? null : difference / Math.abs(expected);
  const limit =
    expectation.tolerance.kind === "absolute"
      ? expectation.tolerance.value
      : expectation.tolerance.value * Math.abs(expected);
  const referenceLre =
    expectation.calibration?.referenceLre ?? "not-recorded";
  const referenceAlgorithm =
    expectation.calibration?.referenceAlgorithm ?? "not-recorded";

  expect.soft(
    difference <= limit,
    [
      `GOLD-VALUE-001: ${goldenCase.caseId} / ${expectation.statistic}`,
      `origin=${JSON.stringify(expectation.origin)}`,
      `actual=${actual}, expected=${expectation.expected}`,
      `difference=${difference}, relativeError=${relativeError ?? "not-applicable"}, tolerance=${expectation.tolerance.kind}:${expectation.tolerance.value}, limit=${limit}`,
      `LRE(actual)=${correctDigits(actual, expected)}, LRE(reference)=${referenceLre}, referenceAlgorithm=${referenceAlgorithm}`,
      `input=${inputPath}, rows=${goldenCase.input.rowCount}`,
      `missingPolicy=${goldenCase.conditions.missingPolicy}, definitionMode=${goldenCase.conditions.definitionMode}`,
    ].join("\n"),
  ).toBe(true);
}

function containsOnlyFiniteValues(value: unknown): boolean {
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (Array.isArray(value)) {
    return value.every(containsOnlyFiniteValues);
  }
  if (typeof value === "object" && value !== null) {
    return Object.values(value).every(containsOnlyFiniteValues);
  }
  return true;
}

const cases = loadCases();
const certifiedCases = cases.filter(
  (
    entry,
  ): entry is { directory: string; goldenCase: CertifiedGoldenCase } =>
    entry.goldenCase.status === "certified",
);
const pendingCases = cases.filter(
  (
    entry,
  ): entry is { directory: string; goldenCase: PendingGoldenCase } =>
    entry.goldenCase.status === "pending",
);

for (const { goldenCase } of pendingCases) {
  it.skip(
    `GOLD-PEND-001: ${goldenCase.caseId} は ${goldenCase.resolvedBy} の期待値採取待ち`,
    () => undefined,
  );
}

describe.each(certifiedCases)(
  "$goldenCase.caseId",
  ({ directory, goldenCase }) => {
    it(goldenCase.title, () => {
      const inputPath = join(directory, goldenCase.input.file);
      const values = readValues(
        inputPath,
        goldenCase.input.column,
        goldenCase.input.rowCount,
      );
      const snapshot = [...values];
      const result = descriptive(
        values,
        goldenCase.conditions.missingPolicy,
        definitionOptions(goldenCase.conditions),
      );

      expect.soft(
        values,
        "GOLD-INV-001: 入力配列が変更されました",
      ).toEqual(snapshot);
      expect.soft(
        containsOnlyFiniteValues(result.value),
        "GOLD-INV-001: 結果に NaN または Infinity があります",
      ).toBe(true);
      expect.soft(
        result.warnings.map(({ code }) => code).sort(),
        `GOLD-WARN-001: ${goldenCase.caseId} の警告コードが一致しません`,
      ).toEqual([...goldenCase.expectedWarnings].sort());

      if (goldenCase.result.kind === "value-omitted") {
        expect.soft(
          result.value,
          "GOLD-SHAPE-001: value が省略されていません",
        ).toBeUndefined();
        expect.soft(
          result.warnings.some(
            ({ code, severity }) =>
              code === goldenCase.result.diagnostic?.code &&
              severity === "error",
          ),
          `GOLD-WARN-001: ${goldenCase.caseId} の error 診断がありません`,
        ).toBe(true);
        return;
      }

      expect.soft(
        result.value,
        "GOLD-SHAPE-001: value がありません",
      ).toBeDefined();
      for (const expectation of goldenCase.expectations) {
        const field = FIELD_BY_STATISTIC[expectation.statistic];
        const actual = result.value?.[field];
        if (expectation.kind === "null") {
          expect.soft(
            actual,
            `GOLD-SHAPE-001: ${expectation.statistic}`,
          ).toBeNull();
          expect.soft(
            result.warnings.some(
              ({ code, severity }) =>
                code === expectation.diagnostic.code &&
                severity === expectation.diagnostic.severity,
            ),
            `GOLD-WARN-001: ${goldenCase.caseId} / ${expectation.statistic} の診断がありません`,
          ).toBe(true);
        } else if (typeof actual !== "number") {
          expect.soft(
            typeof actual,
            `GOLD-SHAPE-001: ${expectation.statistic}`,
          ).toBe("number");
        } else {
          compareValue(actual, expectation, goldenCase, inputPath);
        }
      }
    });
  },
);

it("covers every S0 descriptive statistic", () => {
  const covered = new Set(
    certifiedCases.flatMap(({ goldenCase }) =>
      goldenCase.expectations.map(({ statistic }) => statistic),
    ),
  );

  expect(
    DESCRIPTIVE_STATISTIC_KEYS.filter(
      (statistic) => !covered.has(statistic),
    ),
    "GOLD-COVER-001: 期待値ケースを持たない統計量があります",
  ).toEqual([]);
});

it("accepts the pending handoff shape without executing it", () => {
  const parsed: unknown = JSON.parse(
    readFileSync(pendingExamplePath, "utf8"),
  );

  expect(validateGoldenCase(parsed)).toBe(true);
  expect((parsed as GoldenCase).status).toBe("pending");
});

it("rejects relative tolerance when the expected value is zero", () => {
  expect(() =>
    validateTolerance(
      {
        statistic: "mean",
        kind: "value",
        expected: "0",
        tolerance: { kind: "relative", value: 1e-13 },
        origin: { kind: "exact-arithmetic" },
      },
      "test-zero-relative",
    ),
  ).toThrow(/GOLD-TOL-001/u);
});
