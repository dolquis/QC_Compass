/// <reference types="node" />

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  descriptive,
  type DescriptiveSummary,
  type MissingPolicy,
} from "@qc-compass/analysis-core";
import type { AnySchema } from "ajv";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";

type GoldenStatistic =
  | "count"
  | "missing-count"
  | "sum"
  | "mean"
  | "median"
  | "min"
  | "max"
  | "range"
  | "sample-variance"
  | "population-variance"
  | "sample-stddev"
  | "population-stddev";

interface ValueExpectation {
  statistic: GoldenStatistic;
  kind: "value";
  expected: string;
  tolerance: {
    kind: "absolute" | "relative";
    value: number;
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

type GoldenExpectation = ValueExpectation | NullExpectation;

interface GoldenCase {
  caseId: string;
  title: string;
  status: "certified";
  target: "descriptive";
  input: {
    file: string;
    column: string;
    rowCount: number;
  };
  conditions: {
    missingPolicy: MissingPolicy;
    definitionMode: "not-applicable";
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

const FIELD_BY_STATISTIC: Record<GoldenStatistic, keyof DescriptiveSummary> = {
  count: "count",
  "missing-count": "missingCount",
  sum: "sum",
  mean: "mean",
  median: "median",
  min: "min",
  max: "max",
  range: "range",
  "sample-variance": "sampleVariance",
  "population-variance": "populationVariance",
  "sample-stddev": "sampleStdDev",
  "population-stddev": "populationStdDev",
};

const REQUIRED_STATISTICS = Object.keys(
  FIELD_BY_STATISTIC,
) as GoldenStatistic[];
const goldenRoot = dirname(fileURLToPath(import.meta.url));
const descriptiveRoot = join(goldenRoot, "descriptive");
const schemaPath = join(goldenRoot, "schema", "golden-case.schema.json");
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
      return { directory, goldenCase: parsed as GoldenCase };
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
  caseId: string,
): void {
  const expected = Number(expectation.expected);
  const difference = Math.abs(actual - expected);
  const limit =
    expectation.tolerance.kind === "absolute"
      ? expectation.tolerance.value
      : expectation.tolerance.value * Math.abs(expected);

  expect(
    difference <= limit,
    [
      `GOLD-VALUE-001: ${caseId} / ${expectation.statistic}`,
      `actual=${actual}, expected=${expectation.expected}`,
      `difference=${difference}, limit=${limit}`,
      `LRE=${correctDigits(actual, expected)}`,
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

describe.each(cases)("$goldenCase.caseId", ({ directory, goldenCase }) => {
  it(goldenCase.title, () => {
    const inputPath = join(directory, goldenCase.input.file);
    const values = readValues(
      inputPath,
      goldenCase.input.column,
      goldenCase.input.rowCount,
    );
    const snapshot = [...values];
    const result = descriptive(values, goldenCase.conditions.missingPolicy);

    expect(values, "GOLD-INV-001: 入力配列が変更されました").toEqual(snapshot);
    expect(
      containsOnlyFiniteValues(result.value),
      "GOLD-INV-001: 結果に NaN または Infinity があります",
    ).toBe(true);
    expect(result.warnings.map(({ code }) => code).sort()).toEqual(
      [...goldenCase.expectedWarnings].sort(),
    );

    if (goldenCase.result.kind === "value-omitted") {
      expect(result.value, "GOLD-SHAPE-001: value が省略されていません").toBeUndefined();
      expect(
        result.warnings.some(
          ({ code, severity }) =>
            code === goldenCase.result.diagnostic?.code && severity === "error",
        ),
      ).toBe(true);
      return;
    }

    expect(result.value, "GOLD-SHAPE-001: value がありません").toBeDefined();
    for (const expectation of goldenCase.expectations) {
      const field = FIELD_BY_STATISTIC[expectation.statistic];
      const actual = result.value?.[field];
      if (expectation.kind === "null") {
        expect(actual, `GOLD-SHAPE-001: ${expectation.statistic}`).toBeNull();
        expect(
          result.warnings.some(
            ({ code, severity }) =>
              code === expectation.diagnostic.code &&
              severity === expectation.diagnostic.severity,
          ),
        ).toBe(true);
      } else {
        expect(typeof actual, `GOLD-SHAPE-001: ${expectation.statistic}`).toBe(
          "number",
        );
        compareValue(actual as number, expectation, goldenCase.caseId);
      }
    }
  });
});

it("covers every S0 descriptive statistic", () => {
  const covered = new Set(
    cases.flatMap(({ goldenCase }) =>
      goldenCase.expectations.map(({ statistic }) => statistic),
    ),
  );

  expect(
    REQUIRED_STATISTICS.filter((statistic) => !covered.has(statistic)),
    "GOLD-COVER-001: 期待値ケースを持たない統計量があります",
  ).toEqual([]);
});
