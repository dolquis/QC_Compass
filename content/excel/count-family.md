---
{
  "schemaVersion": "0",
  "id": "excel:count-family",
  "kind": "function",
  "category": "excel-workshop",
  "name": "COUNT・COUNTA・COUNTBLANK",
  "funTitle": "空っぽ判定審議会",
  "subtitle": "空欄・空文字・文字列数値の数え方を比べる",
  "humorLevel": 2,
  "aliases": ["COUNT 系", "空白セルの数え方"],
  "searchTerms": ["Excel 空欄 空文字", "COUNT COUNTA COUNTBLANK", "文字列数値"],
  "summary": "見た目が似ている空欄、空文字、スペース、文字列数値を並べ、COUNT 系関数の結果を比較します。",
  "purposes": ["空白に見えるセルが集計でどう数えられるか確かめたい", "COUNTとCOUNTAとCOUNTBLANKの違いを知りたい"],
  "support": {
    "primary": {
      "id": "count-family-formulas",
      "label": "COUNT 系関数を比較する",
      "requires": [],
      "formula": {
        "text": "=COUNT(A1:A7)",
        "arguments": [{"id": "range", "match": "A1:A7", "role": "比較範囲", "description": "7種類のセルを並べた範囲", "colorToken": "arg-1"}]
      },
      "procedures": [],
      "resultCheck": "各セルの種類を変えたときに、表示中のCOUNT系結果が更新されることを確認します。"
    },
    "fallbacks": []
  },
  "behaviors": [
    {
      "id": "count",
      "label": "数値セルを数える",
      "call": {"fn": "COUNT"},
      "anchor": "A1",
      "range": [{"kind": "number", "value": 10}, {"kind": "number", "value": 20}, {"kind": "text-number", "value": "30"}, {"kind": "text", "value": "不良"}, {"kind": "blank"}, {"kind": "empty-string-formula"}, {"kind": "space", "value": " "}],
      "expected": {"kind": "number", "value": 2},
      "reading": "範囲参照では、文字列として入った数値は数えません。",
      "evidence": {"status": "documented", "sourceRefIds": ["ref:microsoft-count"]}
    },
    {
      "id": "counta",
      "label": "空欄でないセルを数える",
      "call": {"fn": "COUNTA"},
      "anchor": "A1",
      "range": [{"kind": "number", "value": 10}, {"kind": "number", "value": 20}, {"kind": "text-number", "value": "30"}, {"kind": "text", "value": "不良"}, {"kind": "blank"}, {"kind": "empty-string-formula"}, {"kind": "space", "value": " "}],
      "expected": {"kind": "number", "value": 6},
      "reading": "空文字を返す数式もスペースも値として数えます。",
      "evidence": {"status": "documented", "sourceRefIds": ["ref:microsoft-counta"]}
    },
    {
      "id": "countblank",
      "label": "空白セルを数える",
      "call": {"fn": "COUNTBLANK"},
      "anchor": "A1",
      "range": [{"kind": "number", "value": 10}, {"kind": "number", "value": 20}, {"kind": "text-number", "value": "30"}, {"kind": "text", "value": "不良"}, {"kind": "blank"}, {"kind": "empty-string-formula"}, {"kind": "space", "value": " "}],
      "expected": {"kind": "number", "value": 2},
      "reading": "空文字を返す数式のセルも空白として数えます。",
      "evidence": {"status": "documented", "sourceRefIds": ["ref:microsoft-countblank"]}
    },
    {
      "id": "counta-plus-countblank",
      "label": "COUNTAとCOUNTBLANKを足す",
      "call": {"fn": "sum-of-cases", "caseIds": ["counta", "countblank"]},
      "anchor": "A1",
      "range": [{"kind": "number", "value": 10}, {"kind": "number", "value": 20}, {"kind": "text-number", "value": "30"}, {"kind": "text", "value": "不良"}, {"kind": "blank"}, {"kind": "empty-string-formula"}, {"kind": "space", "value": " "}],
      "expected": {"kind": "number", "value": 8},
      "reading": "空文字を返す数式が両方に数えられるため、合計がセル数を超えます。",
      "evidence": {"status": "documented", "sourceRefIds": ["ref:microsoft-counta", "ref:microsoft-countblank"]}
    },
    {
      "id": "sum",
      "label": "数値セルを合計する",
      "call": {"fn": "SUM"},
      "anchor": "A1",
      "range": [{"kind": "number", "value": 10}, {"kind": "number", "value": 20}, {"kind": "text-number", "value": "30"}, {"kind": "text", "value": "不良"}, {"kind": "blank"}, {"kind": "empty-string-formula"}, {"kind": "space", "value": " "}],
      "expected": {"kind": "number", "value": 30},
      "reading": "文字列として入った数値は合計に入りません。",
      "evidence": {"status": "documented", "sourceRefIds": ["ref:microsoft-count"]}
    }
  ],
  "methodIds": [],
  "caveats": ["見た目だけでは空欄と空文字を区別できません。セルの種類と数式を確認します。"],
  "references": [
    {"id": "ref:microsoft-count", "title": "WorksheetFunction.Count method (Excel)", "publisher": "Microsoft Learn", "url": "https://learn.microsoft.com/office/vba/api/excel.worksheetfunction.count", "accessedAt": "2026-08-09"},
    {"id": "ref:microsoft-counta", "title": "WorksheetFunction.CountA method (Excel)", "publisher": "Microsoft Learn", "url": "https://learn.microsoft.com/office/vba/api/excel.worksheetfunction.counta", "accessedAt": "2026-08-09"},
    {"id": "ref:microsoft-countblank", "title": "WorksheetFunction.CountBlank method (Excel)", "publisher": "Microsoft Learn", "url": "https://learn.microsoft.com/office/vba/api/excel.worksheetfunction.countblank", "accessedAt": "2026-08-09"}
  ],
  "accessibilitySummary": "7種類のセル内容を表で示し、COUNT、COUNTA、COUNTBLANK、合算、SUMの結果と読み違えやすい点を文章でも表示します。",
  "difficulty": 2,
  "estimatedMinutes": 8,
  "contentVersion": "0.1.0"
}
---

## 空白に見えても同じではない

空欄、空文字、スペースは見た目が似ていますが、COUNT 系関数では別の扱いになります。
