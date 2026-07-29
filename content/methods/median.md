---
{
  "schemaVersion": "0",
  "id": "method:median",
  "kind": "metric",
  "category": "atlas",
  "name": "中央値",
  "funTitle": "真ん中の席",
  "subtitle": "小さい順に並べた中央の値で表す代表値",
  "humorLevel": 1,
  "aliases": ["メディアン"],
  "searchTerms": ["中央の値", "外れ値に強い代表値"],
  "summary": "観測値を順に並べたときの中央を表します。",
  "problemIntents": ["極端な値の影響を抑えて中心を知りたい"],
  "dataRequirements": [{"role": "measurement", "columnTypes": ["number"], "required": true, "minRows": 1, "note": "順序を比較できる数値列が必要です。"}],
  "answers": ["順位に基づくデータの中心"],
  "cannotAnswer": ["値どうしの間隔や分布の形"],
  "assumptions": [{"id": "assume:numeric-scale", "statement": "観測値を意味のある順序に並べられること", "checkHint": "列の尺度と単位を確認します。", "ifViolated": "カテゴリの最頻値や度数を検討します。"}],
  "risks": [{"id": "shape-hidden", "statement": "同じ中央値でも分布の形は異なります。", "severity": "medium", "mitigation": "IQRやグラフを併記します。"}],
  "avoidWhen": ["全観測値の大きさを反映した中心が必要な場合"],
  "companions": [{"targetId": "method:mean", "reason": "全観測値を使う中心と比較できます。"}],
  "alternatives": [{"targetId": "method:mean", "reason": "値の総量を反映する中心が必要な場合に使います。"}],
  "excel": [{"id": "excel:median", "versions": ["excel-2016", "microsoft-365"], "formula": "=MEDIAN(A2:A8)", "steps": ["数値範囲を指定します。"], "caveats": ["偶数件では中央2値の平均になります。"]}],
  "formulas": [{"id": "formula:median", "label": "中央値", "notation": "plain", "levels": {"none": "並べたときの真ん中です。", "diagram": "両端から同じ数だけ取り除いて残る中央です。", "practical": "median(x)", "detailed": "偶数件では中央2値の算術平均を取ります。"}, "variables": [{"symbol": "x", "meaning": "観測値"}], "sourceRefIds": ["ref:nist-median"]}],
  "caseIds": ["case:mean-median"],
  "lessonIds": ["lesson:mean-vs-median"],
  "recipeIds": [],
  "references": [{"id": "ref:nist-median", "title": "Measures of Location", "publisher": "NIST"}],
  "difficulty": 1,
  "estimatedMinutes": 5,
  "accessibilitySummary": "中央値は順位に基づくため、外れ値を追加しても平均より変化しにくい代表値です。",
  "contentVersion": "0.1.0"
}
---

# 中央値

中央値は順番の中央を見ます。平均と一緒に表示し、二つが離れた理由をデータで確認します。
