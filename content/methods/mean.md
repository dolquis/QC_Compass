---
{
  "schemaVersion": "0",
  "id": "method:mean",
  "kind": "metric",
  "category": "atlas",
  "name": "平均",
  "funTitle": "全員参加の重心",
  "subtitle": "すべての値を合計して件数で割る代表値",
  "humorLevel": 1,
  "aliases": ["算術平均"],
  "searchTerms": ["平均値", "データの中心"],
  "summary": "すべての観測値を使ってデータの中心を表します。",
  "problemIntents": ["データ全体の中心を一つの値で知りたい"],
  "dataRequirements": [{"role": "measurement", "columnTypes": ["number"], "required": true, "minRows": 1, "note": "意味のそろった数値列が必要です。"}],
  "answers": ["全観測値を反映した中心"],
  "cannotAnswer": ["分布の形や外れ値の有無"],
  "assumptions": [{"id": "assume:numeric-scale", "statement": "加減と比が意味を持つ数値であること", "checkHint": "列の単位と測定尺度を確認します。", "ifViolated": "度数やカテゴリ別集計を検討します。"}],
  "risks": [{"id": "outlier-sensitive", "statement": "少数の極端な値でも大きく動きます。", "severity": "medium", "mitigation": "中央値とIQRを併記して分布を確認します。"}],
  "avoidWhen": ["極端な値を含むデータを平均だけで説明する場合"],
  "companions": [{"targetId": "method:median", "reason": "外れ値への反応の違いを比較できます。"}],
  "alternatives": [{"targetId": "method:median", "reason": "順位に基づく中心が必要な場合に使います。"}],
  "excel": [{"id": "excel:average", "versions": ["excel-2016", "microsoft-365"], "formula": "=AVERAGE(A2:A8)", "steps": ["数値範囲を指定します。"], "caveats": ["空白と文字列の扱いを確認します。"]}],
  "formulas": [{"id": "formula:mean", "label": "算術平均", "notation": "unicode-math", "levels": {"none": "値を均等にならしたときの高さです。", "diagram": "合計を件数分に分けます。", "practical": "x̄ = Σx / n", "detailed": "観測値の総和を有効件数で除します。"}, "variables": [{"symbol": "n", "meaning": "有効な値の件数"}], "sourceRefIds": ["ref:nist-mean"]}],
  "caseIds": ["case:mean-median"],
  "lessonIds": ["lesson:mean-vs-median"],
  "recipeIds": [],
  "references": [{"id": "ref:nist-mean", "title": "Measures of Location", "publisher": "NIST"}],
  "difficulty": 1,
  "estimatedMinutes": 5,
  "accessibilitySummary": "平均は全観測値を反映するため、外れ値を追加すると変化しやすい指標です。",
  "contentVersion": "0.1.0"
}
---

# 平均

平均は全員の値が一票ずつ参加する代表値です。外れ値があるときは、中央値や分布の形も
合わせて確認します。
