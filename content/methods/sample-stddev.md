---
{
  "schemaVersion": "0",
  "id": "method:sample-stddev",
  "kind": "metric",
  "category": "atlas",
  "name": "標本標準偏差",
  "funTitle": "散らばりの体温計",
  "subtitle": "平均からのばらつきを元の単位で表す指標",
  "humorLevel": 1,
  "aliases": ["標準偏差"],
  "searchTerms": ["ばらつき", "STDEV.S"],
  "summary": "標本の値が平均の周りにどの程度散らばるかを表します。",
  "problemIntents": ["測定値のばらつきの大きさを知りたい"],
  "dataRequirements": [{"role": "measurement", "columnTypes": ["number"], "required": true, "minRows": 2, "note": "2件以上の数値が必要です。"}],
  "answers": ["平均の周りの全体的なばらつき"],
  "cannotAnswer": ["外れ値の原因や工程の安定性"],
  "assumptions": [{"id": "assume:independent-observations", "statement": "観測の依存関係を別途確認すること", "checkHint": "時系列順と採取方法を確認します。", "ifViolated": "ランチャートなどで時間構造を確認します。"}],
  "risks": [{"id": "outlier-sensitive", "statement": "外れ値の影響を強く受けます。", "severity": "medium", "mitigation": "IQRと元データの点を併記します。"}],
  "avoidWhen": ["極端な値を確認せず標準偏差だけでばらつきを判断する場合"],
  "companions": [{"targetId": "method:interquartile-range", "reason": "中央50%のばらつきと比較できます。"}],
  "alternatives": [{"targetId": "method:interquartile-range", "reason": "外れ値の影響を抑えたばらつきが必要な場合に使います。"}],
  "excel": [{"id": "excel:stdev-s", "versions": ["excel-2016", "microsoft-365"], "formula": "=STDEV.S(A2:A8)", "steps": ["標本として扱う数値範囲を指定します。"], "caveats": ["母集団全体にはSTDEV.Pを使います。"]}],
  "formulas": [{"id": "formula:sample-stddev", "label": "標本標準偏差", "notation": "unicode-math", "levels": {"none": "平均からの散らばりを元の単位で表します。", "diagram": "各値と平均の距離をまとめます。", "practical": "s = √(Σ(x−x̄)²/(n−1))", "detailed": "偏差平方和を自由度n−1で割り、平方根を取ります。"}, "variables": [{"symbol": "n", "meaning": "標本の件数"}], "sourceRefIds": ["ref:nist-stddev"]}],
  "caseIds": ["case:mean-median"],
  "lessonIds": ["lesson:mean-vs-median"],
  "recipeIds": [],
  "references": [{"id": "ref:nist-stddev", "title": "Measures of Scale", "publisher": "NIST"}],
  "difficulty": 2,
  "estimatedMinutes": 7,
  "accessibilitySummary": "標本標準偏差は全観測値の距離を使うため、外れ値を追加すると大きくなりやすい指標です。",
  "contentVersion": "0.1.0"
}
---

# 標本標準偏差

標本標準偏差は全体の散らばりを見ます。外れ値が混ざるときは、IQRとの違いを確認します。
