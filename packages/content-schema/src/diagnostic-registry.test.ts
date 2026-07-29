import { DIAGNOSTIC_DEFINITIONS } from "@qc-compass/analysis-core";
import { describe, expect, it } from "vitest";

import { qualityCodeSeverity } from "./validation.ts";

describe("diagnostic code registries", () => {
  it("keeps analysis and content diagnostic codes globally unique", () => {
    const analysisCodes = Object.keys(DIAGNOSTIC_DEFINITIONS);
    const contentCodes = Object.keys(qualityCodeSeverity);
    const combinedCodes = [...analysisCodes, ...contentCodes];

    expect(new Set(combinedCodes).size).toBe(combinedCodes.length);
    expect(
      analysisCodes.every((code) => /^STAT-[A-Z0-9]+-\d{3}$/u.test(code)),
    ).toBe(true);
    expect(
      contentCodes.every((code) =>
        /^CONTENT-[A-Z0-9]+-\d{3}$/u.test(code),
      ),
    ).toBe(true);
  });
});
