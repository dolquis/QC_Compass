export type ExcelSemanticError =
  | "#N/A"
  | "#DIV/0!"
  | "#VALUE!"
  | "#REF!"
  | "#NAME?"
  | "#NUM!"
  | "#NULL!";

export type ExcelSemanticCellValue =
  | { kind: "number"; value: number }
  | { kind: "text"; value: string }
  | { kind: "text-number"; value: string }
  | { kind: "blank" }
  | { kind: "empty-string-formula" }
  | { kind: "space"; value: string }
  | { kind: "error"; value: ExcelSemanticError };

export type ExcelSemanticCall =
  | { fn: "COUNT" | "COUNTA" | "COUNTBLANK" | "SUM" | "AVERAGE" }
  | { fn: "ISBLANK"; index: number }
  | { fn: "sum-of-cases"; caseIds: string[] };

export type ExcelSemanticResult =
  | { kind: "number"; value: number }
  | { kind: "text"; value: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "error"; value: ExcelSemanticError };

export interface ExcelSemanticCase {
  id: string;
  call: ExcelSemanticCall;
  range: readonly ExcelSemanticCellValue[];
}

function evaluateDirect(
  call: Exclude<ExcelSemanticCall, { fn: "sum-of-cases" }>,
  range: readonly ExcelSemanticCellValue[],
): ExcelSemanticResult {
  switch (call.fn) {
    case "COUNT":
      return {
        kind: "number",
        value: range.filter(({ kind }) => kind === "number").length,
      };
    case "COUNTA":
      return {
        kind: "number",
        value: range.filter(({ kind }) => kind !== "blank").length,
      };
    case "COUNTBLANK":
      return {
        kind: "number",
        value: range.filter(
          ({ kind }) => kind === "blank" || kind === "empty-string-formula",
        ).length,
      };
    case "ISBLANK":
      return { kind: "boolean", value: range[call.index]?.kind === "blank" };
    case "SUM":
    case "AVERAGE": {
      const error = range.find(({ kind }) => kind === "error");
      if (error?.kind === "error") return { kind: "error", value: error.value };
      const values = range.flatMap((cell) =>
        cell.kind === "number" ? [cell.value] : [],
      );
      if (call.fn === "AVERAGE" && values.length === 0) {
        return { kind: "error", value: "#DIV/0!" };
      }
      const sum = values.reduce((total, value) => total + value, 0);
      return {
        kind: "number",
        value: call.fn === "AVERAGE" ? sum / values.length : sum,
      };
    }
  }
}

export function evaluateExcelSemanticCase(
  caseItem: ExcelSemanticCase,
  cases: readonly ExcelSemanticCase[] = [caseItem],
  resolving = new Set<string>(),
): ExcelSemanticResult {
  if (caseItem.call.fn !== "sum-of-cases") {
    return evaluateDirect(caseItem.call, caseItem.range);
  }
  if (resolving.has(caseItem.id)) {
    throw new TypeError(`Excel 挙動事例が循環参照しています: ${caseItem.id}`);
  }
  const nextResolving = new Set(resolving).add(caseItem.id);
  let total = 0;
  for (const id of caseItem.call.caseIds) {
    const referenced = cases.find((candidate) => candidate.id === id);
    if (!referenced) {
      throw new TypeError(`Excel 挙動事例の参照先がありません: ${id}`);
    }
    const result = evaluateExcelSemanticCase(referenced, cases, nextResolving);
    if (result.kind !== "number") {
      return { kind: "error", value: "#VALUE!" };
    }
    total += result.value;
  }
  return { kind: "number", value: total };
}
