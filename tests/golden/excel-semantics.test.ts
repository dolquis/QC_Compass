import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  evaluateExcelSemanticCase,
  type ExcelSemanticCall,
  type ExcelSemanticCase,
  type ExcelSemanticCellValue,
  type ExcelSemanticResult,
} from "@qc-compass/analysis-core";
import { describe, expect, it } from "vitest";

interface Fixture {
  schemaVersion: number;
  source: {
    software: string;
    version: string;
    references: string[];
    tolerance: string;
  };
  range: ExcelSemanticCellValue[];
  cases: Array<{
    id: string;
    call: ExcelSemanticCall;
    expected: ExcelSemanticResult;
  }>;
}

const fixturePath = fileURLToPath(
  new URL("./excel-semantics/count-family/expected.json", import.meta.url),
);
const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as Fixture;

describe("Excel COUNT 系ゴールデンケース", () => {
  it("記録済みの出所と完全一致条件を持つ", () => {
    expect(fixture.source.software).toBe("Microsoft Excel");
    expect(fixture.source.references).toHaveLength(3);
    expect(fixture.source.tolerance).toBe("exact integer");
  });

  it("公開ドキュメント由来の5事例と一致する", () => {
    const cases: ExcelSemanticCase[] = fixture.cases.map(({ id, call }) => ({
      id,
      call,
      range: fixture.range,
    }));
    for (const [index, caseItem] of cases.entries()) {
      expect(evaluateExcelSemanticCase(caseItem, cases)).toEqual(
        fixture.cases[index]?.expected,
      );
    }
  });
});
