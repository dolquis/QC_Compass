---
{
  "schemaVersion": "0",
  "id": "excel:average",
  "kind": "function",
  "category": "excel-workshop",
  "name": "AVERAGE 関数",
  "funTitle": "平均の集計係",
  "subtitle": "数値セルの算術平均を求める",
  "humorLevel": 2,
  "aliases": ["平均関数"],
  "searchTerms": ["Excel 平均", "算術平均"],
  "summary": "指定範囲の数値を合計し、数値として扱われるセルの件数で割ります。",
  "purposes": ["測定値の平均をExcelで求めたい"],
  "support": {
    "primary": {
      "id": "average-formula",
      "label": "AVERAGE 関数を使う",
      "requires": [],
      "formula": {
        "text": "=AVERAGE(A2:A8)",
        "arguments": [{"id": "range", "match": "A2:A8", "role": "対象範囲", "description": "平均を求める数値セルの範囲", "colorToken": "arg-1"}]
      },
      "procedures": [],
      "resultCheck": "対象範囲と件数が意図した行だけを含むことを確認します。"
    },
    "fallbacks": []
  },
  "behaviors": [],
  "methodIds": ["method:mean"],
  "caveats": ["空欄、空文字、文字列として入力した数値は扱いが異なるため、COUNT 系ガイドも確認します。"],
  "references": [{"id": "ref:nist-mean", "title": "Measures of Location", "publisher": "NIST"}],
  "accessibilitySummary": "AVERAGE の対象範囲 A2:A8 を引数ラベル付きで表示します。",
  "difficulty": 1,
  "estimatedMinutes": 5,
  "contentVersion": "0.1.0"
}
---

## Excel で再現する

対象範囲を確認してから数式をコピーします。
