---
{
  "schemaVersion": "0",
  "id": "excel:median",
  "kind": "function",
  "category": "excel-workshop",
  "name": "MEDIAN 関数",
  "funTitle": "真ん中の席を探す係",
  "subtitle": "並べた値の中央を求める",
  "humorLevel": 2,
  "aliases": ["中央値関数"],
  "searchTerms": ["Excel 中央値", "メディアン"],
  "summary": "指定範囲を小さい順に見たときの中央の値を返します。",
  "purposes": ["外れ値の影響を受けにくい中心をExcelで求めたい"],
  "support": {
    "primary": {
      "id": "median-formula",
      "label": "MEDIAN 関数を使う",
      "requires": [],
      "formula": {
        "text": "=MEDIAN(A2:A8)",
        "arguments": [{"id": "range", "match": "A2:A8", "role": "対象範囲", "description": "中央値を求める数値セルの範囲", "colorToken": "arg-1"}]
      },
      "procedures": [],
      "resultCheck": "値を並べたときの中央と結果が一致することを確認します。"
    },
    "fallbacks": []
  },
  "behaviors": [],
  "methodIds": ["method:median"],
  "caveats": ["データが偶数件なら中央2値の算術平均になります。"],
  "references": [{"id": "ref:nist-median", "title": "Measures of Location", "publisher": "NIST"}],
  "accessibilitySummary": "MEDIAN の対象範囲 A2:A8 を引数ラベル付きで表示します。",
  "difficulty": 1,
  "estimatedMinutes": 5,
  "contentVersion": "0.1.0"
}
---

## Excel で再現する

件数が偶数か奇数かも合わせて確認します。
