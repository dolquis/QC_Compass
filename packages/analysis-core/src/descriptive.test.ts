import { describe, expect, it } from "vitest";

import {
  ASSUMPTION_DEFINITIONS,
  DATA_CONTRACT_VERSION,
  DIAGNOSTIC_DEFINITIONS,
  count,
  descriptive,
  mean,
  median,
  missingCount,
  populationStdDev,
  sampleStdDev,
} from "./index.js";

const GENERAL_DEFINITION = { mode: "general" } as const;

describe("descriptive", () => {
  it("returns all S0 descriptive statistics without mutating its input", () => {
    const values = [1, 2, 3, 4] as const;
    const snapshot = [...values];

    const result = descriptive(values, "reject", GENERAL_DEFINITION);

    expect(values).toEqual(snapshot);
    expect(result.value).toEqual({
      count: 4,
      missingCount: 0,
      sum: 10,
      mean: 2.5,
      median: 2.5,
      min: 1,
      max: 4,
      range: 3,
      interquartileRange: 1.5,
      sampleVariance: 5 / 3,
      populationVariance: 1.25,
      sampleStdDev: Math.sqrt(5 / 3),
      populationStdDev: Math.sqrt(1.25),
    });
    expect(result.metadata.contractVersion).toBe(DATA_CONTRACT_VERSION);
    expect(result.metadata.missingPolicy).toBe("reject");
    expect(result.metadata.definitionMode).toBe("general");
    expect(result.metadata.parameters).toEqual({
      interquartileRangeDefinition: "hyndman-fan-type-7",
    });
    expect(result.metadata.calculatedAt).not.toBe(
      "1970-01-01T00:00:00.000Z",
    );
    expect(Number.isNaN(Date.parse(result.metadata.calculatedAt))).toBe(
      false,
    );
  });

  it("IQR の定義モードと Excel 版をメタデータへ記録する", () => {
    const result = descriptive([1, 2, 3, 4], "reject", {
      mode: "excel",
      excelVersion: "microsoft-365",
    });

    expect(result.metadata).toMatchObject({
      definitionMode: "excel",
      excelVersion: "microsoft-365",
      parameters: {
        interquartileRangeDefinition: "hyndman-fan-type-7",
      },
    });
  });

  it("requires an explicit missing-value policy", () => {
    const omitted = descriptive([10, null, 20], "omit", GENERAL_DEFINITION);
    const rejected = descriptive(
      [10, null, 20],
      "reject",
      GENERAL_DEFINITION,
    );

    expect(omitted.value?.count).toBe(2);
    expect(omitted.value?.missingCount).toBe(1);
    expect(omitted.metadata.input.missingCount).toBe(1);
    expect(omitted.metadata.input.excludedCount).toBe(0);
    expect(rejected.value).toBeUndefined();
    expect(rejected.warnings.map(({ code }) => code)).toEqual([
      "STAT-MISS-001",
    ]);
  });

  it("returns structured errors for empty and non-finite inputs", () => {
    const empty = descriptive([], "reject", GENERAL_DEFINITION);
    const allMissing = descriptive(
      [null, null],
      "omit",
      GENERAL_DEFINITION,
    );
    const nonFinite = descriptive(
      [1, Number.NaN],
      "reject",
      GENERAL_DEFINITION,
    );

    expect(empty.value).toBeUndefined();
    expect(empty.warnings[0]?.code).toBe("STAT-INPUT-001");
    expect(allMissing.value).toBeUndefined();
    expect(allMissing.warnings[0]?.code).toBe("STAT-INPUT-001");
    expect(nonFinite.value).toBeUndefined();
    expect(nonFinite.warnings[0]?.code).toBe("STAT-NUM-001");
    expect(
      nonFinite.assumptions.find(({ id }) => id === "assume:numeric-scale")
        ?.state,
    ).toBe("violated");
  });

  it("keeps composite results when only sample statistics are undefined", () => {
    const result = descriptive([42.5], "reject", GENERAL_DEFINITION);

    expect(result.value?.sampleVariance).toBeNull();
    expect(result.value?.sampleStdDev).toBeNull();
    expect(result.value?.populationVariance).toBe(0);
    expect(result.value?.interquartileRange).toBe(0);
    expect(result.warnings.map(({ code }) => code)).toEqual([
      "STAT-DF-002",
      "STAT-SIZE-001",
    ]);
  });

  it("reports a constant series and supplies alternatives for every advisory", () => {
    const result = descriptive([7, 7, 7], "reject", GENERAL_DEFINITION);

    expect(result.value?.populationStdDev).toBe(0);
    expect(result.warnings.map(({ code }) => code)).toEqual([
      "STAT-SIZE-001",
      "STAT-CONST-001",
    ]);
    expect(result.warnings.every(({ alternatives }) => alternatives.length > 0)).toBe(
      true,
    );
  });

  it("keeps calculation values deterministic and JSON round-trip safe", () => {
    const first = descriptive([3, 1, 2], "reject", GENERAL_DEFINITION);
    const second = descriptive([3, 1, 2], "reject", GENERAL_DEFINITION);
    const serialized = JSON.stringify(first);
    const withoutTimestamp = (result: typeof first) => ({
      ...result,
      metadata: {
        ...result.metadata,
        calculatedAt: "<dynamic>",
      },
    });

    expect(withoutTimestamp(second)).toEqual(withoutTimestamp(first));
    expect(serialized).not.toContain("NaN");
    expect(serialized).not.toContain("Infinity");
    expect(JSON.parse(serialized)).toEqual(first);
  });
});

describe("individual statistics", () => {
  const values = [1, 2, 3, 4] as const;

  it("exposes the six scalar functions in DEV-649", () => {
    expect(count(values, "reject").value).toBe(4);
    expect(missingCount([1, null], "omit").value).toBe(1);
    expect(mean(values, "reject").value).toBe(2.5);
    expect(median(values, "reject").value).toBe(2.5);
    expect(sampleStdDev(values, "reject").value).toBe(Math.sqrt(5 / 3));
    expect(populationStdDev(values, "reject").value).toBe(Math.sqrt(1.25));
  });

  it("returns count-only values without distribution warnings", () => {
    const emptyCount = count([], "reject");
    const allMissing = missingCount([null, null], "omit");
    const constantCount = count([1, 1, 1], "reject");

    expect(emptyCount.value).toBe(0);
    expect(allMissing.value).toBe(2);
    expect(constantCount.warnings).toEqual([]);
  });

  it("rejects multivariate missing-value policies in S0", () => {
    const callMean = mean as (
      input: readonly (number | null)[],
      policy: string,
    ) => unknown;

    expect(() => callMean([1, 2], "pairwise")).toThrow(
      /reject または omit/u,
    );
    expect(() => callMean([1, 2], "listwise")).toThrow(
      /reject または omit/u,
    );
  });

  it("uses the standalone degrees-of-freedom error", () => {
    const result = sampleStdDev([1], "reject");

    expect(result.value).toBeUndefined();
    expect(result.warnings[0]?.code).toBe("STAT-DF-001");
  });
});

describe("public registries", () => {
  it("publishes the S0 diagnostic and assumption identifiers", () => {
    expect(Object.keys(DIAGNOSTIC_DEFINITIONS)).toEqual([
      "STAT-INPUT-001",
      "STAT-MISS-001",
      "STAT-NUM-001",
      "STAT-DF-001",
      "STAT-DF-002",
      "STAT-SIZE-001",
      "STAT-CONST-001",
    ]);
    expect(Object.keys(ASSUMPTION_DEFINITIONS)).toEqual([
      "assume:no-missing",
      "assume:numeric-scale",
      "assume:independent-observations",
      "assume:normality",
    ]);
  });

  it("keeps runtime warnings complete and aligned with the registry", () => {
    const warnings = [
      ...descriptive([], "reject", GENERAL_DEFINITION).warnings,
      ...descriptive([null], "reject", GENERAL_DEFINITION).warnings,
      ...descriptive([Number.NaN], "reject", GENERAL_DEFINITION).warnings,
      ...sampleStdDev([1], "reject").warnings,
      ...descriptive([1], "reject", GENERAL_DEFINITION).warnings,
      ...descriptive([1, 1], "reject", GENERAL_DEFINITION).warnings,
    ];
    const warningByCode = new Map(
      warnings.map((warning) => [warning.code, warning]),
    );

    for (const [code, definition] of Object.entries(
      DIAGNOSTIC_DEFINITIONS,
    )) {
      expect(code).toMatch(/^STAT-[A-Z0-9]+-\d{3}$/u);
      expect(definition.code).toBe(code);
      expect(definition.summary.trim()).not.toBe("");

      const warning = warningByCode.get(code);
      expect(warning, `${code} を生成するテスト経路がありません`).toBeDefined();
      expect(warning?.severity).toBe(definition.severity);
      expect(warning?.what.trim()).not.toBe("");
      expect(warning?.impact.trim()).not.toBe("");
      expect(warning?.checkPoints.length).toBeGreaterThan(0);
      expect(
        warning?.checkPoints.every((item) => item.trim().length > 0),
      ).toBe(true);
      if (definition.requiresAlternative) {
        expect(warning?.alternatives.length).toBeGreaterThan(0);
        expect(
          warning?.alternatives.every(
            ({ label, reason }) =>
              label.trim().length > 0 && reason.trim().length > 0,
          ),
        ).toBe(true);
      }
    }

    expect(new Set(Object.keys(DIAGNOSTIC_DEFINITIONS)).size).toBe(
      Object.keys(DIAGNOSTIC_DEFINITIONS).length,
    );
  });

  it("uses the public assumption labels in runtime results", () => {
    const result = descriptive([1, null], "omit", GENERAL_DEFINITION);

    for (const assumption of result.assumptions) {
      const definition =
        ASSUMPTION_DEFINITIONS[
          assumption.id as keyof typeof ASSUMPTION_DEFINITIONS
        ];
      expect(definition).toBeDefined();
      expect(assumption.label).toBe(definition?.label);
      expect(assumption.basis.trim()).not.toBe("");
    }
  });
});
