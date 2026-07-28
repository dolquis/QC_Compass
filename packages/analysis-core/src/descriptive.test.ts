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

describe("descriptive", () => {
  it("returns all S0 descriptive statistics without mutating its input", () => {
    const values = [1, 2, 3, 4] as const;
    const snapshot = [...values];

    const result = descriptive(values, "reject");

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
      sampleVariance: 5 / 3,
      populationVariance: 1.25,
      sampleStdDev: Math.sqrt(5 / 3),
      populationStdDev: Math.sqrt(1.25),
    });
    expect(result.metadata.contractVersion).toBe(DATA_CONTRACT_VERSION);
    expect(result.metadata.missingPolicy).toBe("reject");
    expect(result.metadata.definitionMode).toBe("not-applicable");
  });

  it("requires an explicit missing-value policy", () => {
    const omitted = descriptive([10, null, 20], "omit");
    const rejected = descriptive([10, null, 20], "reject");

    expect(omitted.value?.count).toBe(2);
    expect(omitted.value?.missingCount).toBe(1);
    expect(rejected.value).toBeUndefined();
    expect(rejected.warnings.map(({ code }) => code)).toEqual([
      "STAT-MISS-001",
    ]);
  });

  it("returns structured errors for empty and non-finite inputs", () => {
    const empty = descriptive([], "reject");
    const allMissing = descriptive([null, null], "omit");
    const nonFinite = descriptive([1, Number.NaN], "reject");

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
    const result = descriptive([42.5], "reject");

    expect(result.value?.sampleVariance).toBeNull();
    expect(result.value?.sampleStdDev).toBeNull();
    expect(result.value?.populationVariance).toBe(0);
    expect(result.warnings.map(({ code }) => code)).toEqual([
      "STAT-DF-002",
      "STAT-SIZE-001",
    ]);
  });

  it("reports a constant series and supplies alternatives for every advisory", () => {
    const result = descriptive([7, 7, 7], "reject");

    expect(result.value?.populationStdDev).toBe(0);
    expect(result.warnings.map(({ code }) => code)).toEqual([
      "STAT-SIZE-001",
      "STAT-CONST-001",
    ]);
    expect(result.warnings.every(({ alternatives }) => alternatives.length > 0)).toBe(
      true,
    );
  });

  it("is deterministic and JSON round-trip safe", () => {
    const first = descriptive([3, 1, 2], "reject");
    const second = descriptive([3, 1, 2], "reject");
    const serialized = JSON.stringify(first);

    expect(second).toEqual(first);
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
});
