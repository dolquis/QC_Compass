import { describe, expect, it } from "vitest";

import {
  evaluateExcelSemanticCase,
  type ExcelSemanticCase,
  type ExcelSemanticCellValue,
} from "./excel-semantics.js";

const range: ExcelSemanticCellValue[] = [
  { kind: "number", value: 10 },
  { kind: "number", value: 20 },
  { kind: "text-number", value: "30" },
  { kind: "blank" },
  { kind: "empty-string-formula" },
];

function evaluate(call: ExcelSemanticCase["call"]) {
  return evaluateExcelSemanticCase({ id: call.fn, call, range });
}

describe("Excel 固定セマンティクス", () => {
  it("COUNTIF、AVERAGE、ISBLANKを構造化呼び出しだけで評価する", () => {
    expect(evaluate({ fn: "COUNTIF", criteria: ">=15" })).toEqual({
      kind: "number",
      value: 2,
    });
    expect(evaluate({ fn: "AVERAGE" })).toEqual({
      kind: "number",
      value: 15,
    });
    expect(evaluate({ fn: "ISBLANK", index: 3 })).toEqual({
      kind: "boolean",
      value: true,
    });
  });

  it("AVERAGEの数値対象が無い場合はExcel互換エラーを返す", () => {
    expect(
      evaluateExcelSemanticCase({
        id: "average-empty",
        call: { fn: "AVERAGE" },
        range: [{ kind: "blank" }],
      }),
    ).toEqual({ kind: "error", value: "#DIV/0!" });
  });
});
