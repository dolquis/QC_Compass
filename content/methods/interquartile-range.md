---
{
  "schemaVersion": "0",
  "id": "method:interquartile-range",
  "kind": "metric",
  "category": "atlas",
  "name": "四分位範囲（IQR）",
  "funTitle": "中央50%の守備範囲",
  "subtitle": "第3四分位数と第1四分位数の差で表すばらつき",
  "humorLevel": 1,
  "aliases": ["IQR"],
  "searchTerms": ["四分位範囲", "外れ値に強いばらつき"],
  "summary": "並べた値の中央50%が占める幅を表します。",
  "problemIntents": ["外れ値の影響を抑えてばらつきを知りたい"],
  "dataRequirements": [{"role": "measurement", "columnTypes": ["number"], "required": true, "minRows": 1, "note": "順序を比較できる数値列が必要です。"}],
  "answers": ["中央50%の値が占める幅"],
  "cannotAnswer": ["外れ値そのものの原因や発生頻度"],
  "assumptions": [{"id": "assume:numeric-scale", "statement": "観測値を順序付けできること", "checkHint": "列の尺度を確認します。", "ifViolated": "カテゴリ別の度数を検討します。"}],
  "risks": [{"id": "tails-hidden", "statement": "両端の値の広がりはIQRだけでは分かりません。", "severity": "medium", "mitigation": "標準偏差と全データ点を併記します。"}],
  "avoidWhen": ["裾の極端な値を含む全体の散らばりを一つの値で示したい場合"],
  "companions": [{"targetId": "method:sample-stddev", "reason": "全観測値を使うばらつきと比較できます。"}],
  "alternatives": [{"targetId": "method:sample-stddev", "reason": "裾を含む全体の散らばりが必要な場合に使います。"}],
  "excel": [{"id": "excel:quartile-inc", "versions": ["excel-2016", "microsoft-365"], "formula": "=QUARTILE.INC(A2:A8,3)-QUARTILE.INC(A2:A8,1)", "steps": ["第3四分位数から第1四分位数を引きます。"], "caveats": ["四分位数の定義がソフトウェアで異なる場合があります。"]}],
  "formulas": [{"id": "formula:iqr", "label": "四分位範囲", "notation": "unicode-math", "levels": {"none": "中央半分の値が入る幅です。", "diagram": "Q1からQ3までの距離です。", "practical": "IQR = Q3 − Q1", "detailed": "Q1とQ3はPERCENTILE.INC相当のtype-7線形補間で求めます。"}, "variables": [{"symbol": "Q1", "meaning": "第1四分位数"}, {"symbol": "Q3", "meaning": "第3四分位数"}], "sourceRefIds": ["ref:nist-quantile"]}],
  "caseIds": ["case:mean-median"],
  "lessonIds": ["lesson:mean-vs-median"],
  "recipeIds": [],
  "references": [{"id": "ref:nist-quantile", "title": "Quantile", "publisher": "NIST"}],
  "difficulty": 2,
  "estimatedMinutes": 7,
  "accessibilitySummary": "IQRは中央50%の幅なので、外れ値を追加しても標本標準偏差より変化しにくい指標です。",
  "contentVersion": "0.1.0"
}
---

# 四分位範囲（IQR）

IQRは中央50%の幅を見ます。裾の広がりも確認できるよう、全データ点と標準偏差を併記します。
