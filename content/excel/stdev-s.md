---
{
  "schemaVersion": "0",
  "id": "excel:stdev-s",
  "kind": "function",
  "category": "excel-workshop",
  "name": "STDEV.S 関数",
  "funTitle": "ばらつきの標本調査班",
  "subtitle": "標本標準偏差を求める",
  "humorLevel": 2,
  "aliases": ["標本標準偏差関数"],
  "searchTerms": ["Excel 標準偏差", "標本 ばらつき"],
  "summary": "標本として扱う数値範囲から標本標準偏差を求めます。",
  "purposes": ["標本データのばらつきをExcelで求めたい"],
  "support": {
    "primary": {
      "id": "stdev-s-formula",
      "label": "STDEV.S 関数を使う",
      "requires": [],
      "formula": {
        "text": "=STDEV.S(A2:A8)",
        "arguments": [{"id": "range", "match": "A2:A8", "role": "標本範囲", "description": "標本として扱う数値セルの範囲", "colorToken": "arg-1"}]
      },
      "procedures": [],
      "resultCheck": "標本として扱う範囲と件数を確認します。"
    },
    "fallbacks": []
  },
  "behaviors": [],
  "methodIds": ["method:sample-stddev"],
  "caveats": ["母集団全体の標準偏差には STDEV.P を使います。"],
  "references": [{"id": "ref:nist-stddev", "title": "Measures of Scale", "publisher": "NIST"}],
  "accessibilitySummary": "STDEV.S の標本範囲 A2:A8 を引数ラベル付きで表示します。",
  "difficulty": 2,
  "estimatedMinutes": 7,
  "contentVersion": "0.1.0"
}
---

## Excel で再現する

標本か母集団全体かを先に確認します。
