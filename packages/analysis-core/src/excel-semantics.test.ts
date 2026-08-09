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
  it("COUNT系とSUMでセル種別を区別する", () => {
    expect(evaluate({ fn: "COUNT" })).toEqual({ kind: "number", value: 2 });
    expect(evaluate({ fn: "COUNTA" })).toEqual({ kind: "number", value: 4 });
    expect(evaluate({ fn: "COUNTBLANK" })).toEqual({ kind: "number", value: 2 });
    expect(evaluate({ fn: "SUM" })).toEqual({ kind: "number", value: 30 });
  });

  it("AVERAGEとISBLANKを構造化呼び出しだけで評価する", () => {
    expect(evaluate({ fn: "AVERAGE" })).toEqual({
      kind: "number",
      value: 15,
    });
    expect(evaluate({ fn: "ISBLANK", index: 3 })).toEqual({
      kind: "boolean",
      value: true,
    });
    expect(evaluate({ fn: "ISBLANK", index: 0 })).toEqual({
      kind: "boolean",
      value: false,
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

  it("SUMとAVERAGEは範囲内のエラーを伝播する", () => {
    const errorRange: ExcelSemanticCellValue[] = [
      { kind: "number", value: 10 },
      { kind: "error", value: "#N/A" },
    ];
    for (const fn of ["SUM", "AVERAGE"] as const) {
      expect(
        evaluateExcelSemanticCase({ id: fn, call: { fn }, range: errorRange }),
      ).toEqual({ kind: "error", value: "#N/A" });
    }
  });

  it("事例の合算を評価し、数値以外の参照はVALUEエラーにする", () => {
    const cases: ExcelSemanticCase[] = [
      { id: "count", call: { fn: "COUNT" }, range },
      { id: "blank", call: { fn: "COUNTBLANK" }, range },
      { id: "isblank", call: { fn: "ISBLANK", index: 3 }, range },
      {
        id: "sum",
        call: { fn: "sum-of-cases", caseIds: ["count", "blank"] },
        range,
      },
      {
        id: "invalid-sum",
        call: { fn: "sum-of-cases", caseIds: ["isblank"] },
        range,
      },
    ];
    expect(evaluateExcelSemanticCase(cases[3]!, cases)).toEqual({
      kind: "number",
      value: 4,
    });
    expect(evaluateExcelSemanticCase(cases[4]!, cases)).toEqual({
      kind: "error",
      value: "#VALUE!",
    });
  });

  it("事例の欠落参照と循環参照を拒否する", () => {
    const missing: ExcelSemanticCase = {
      id: "missing",
      call: { fn: "sum-of-cases", caseIds: ["not-found"] },
      range,
    };
    expect(() => evaluateExcelSemanticCase(missing)).toThrow(
      "Excel 挙動事例の参照先がありません: not-found",
    );

    const cycle: ExcelSemanticCase = {
      id: "cycle",
      call: { fn: "sum-of-cases", caseIds: ["cycle"] },
      range,
    };
    expect(() => evaluateExcelSemanticCase(cycle)).toThrow(
      "Excel 挙動事例が循環参照しています: cycle",
    );
  });
});
