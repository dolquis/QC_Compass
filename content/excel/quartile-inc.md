---
{
  "schemaVersion": "0",
  "id": "excel:quartile-inc",
  "kind": "function",
  "category": "excel-workshop",
  "name": "QUARTILE.INC 関数",
  "funTitle": "真ん中50パーセント警備隊",
  "subtitle": "第1・第3四分位数からIQRを求める",
  "humorLevel": 2,
  "aliases": ["四分位範囲関数", "IQR"],
  "searchTerms": ["Excel 四分位範囲", "IQR"],
  "summary": "第3四分位数から第1四分位数を引いて四分位範囲を求めます。",
  "purposes": ["外れ値の影響を受けにくいばらつきをExcelで求めたい"],
  "support": {
    "primary": {
      "id": "quartile-inc-formula",
      "label": "QUARTILE.INC 関数を2回使う",
      "requires": [],
      "formula": {
        "text": "=QUARTILE.INC(A2:A8,3)-QUARTILE.INC(A2:A8,1)",
        "arguments": [
          {"id": "range-first", "match": "A2:A8", "occurrence": 1, "role": "対象範囲", "description": "第3四分位数を求める範囲", "colorToken": "arg-1"},
          {"id": "range-second", "match": "A2:A8", "occurrence": 2, "role": "対象範囲", "description": "第1四分位数を求める範囲", "colorToken": "arg-1"},
          {"id": "quartile-third", "match": ",3", "role": "四分位指定", "description": "第3四分位数", "colorToken": "arg-2"},
          {"id": "quartile-first", "match": ",1", "role": "四分位指定", "description": "第1四分位数", "colorToken": "arg-3"}
        ]
      },
      "procedures": [],
      "resultCheck": "第3四分位数から第1四分位数を引いていることを確認します。"
    },
    "fallbacks": []
  },
  "behaviors": [],
  "methodIds": ["method:interquartile-range"],
  "caveats": ["四分位数の定義はソフトウェアや関数によって異なる場合があります。"],
  "references": [{"id": "ref:nist-quantile", "title": "Quantile", "publisher": "NIST"}],
  "accessibilitySummary": "同じ対象範囲から第3四分位数と第1四分位数を求め、その差を表示します。",
  "difficulty": 2,
  "estimatedMinutes": 7,
  "contentVersion": "0.1.0"
}
---

## Excel で再現する

四分位数の定義名まで確認してから比較します。
