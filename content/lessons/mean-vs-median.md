---
{
  "schemaVersion": "0",
  "id": "lesson:mean-vs-median",
  "category": "intuition-lab",
  "name": "平均と中央値",
  "funTitle": "外れ値管理委員会、緊急招集",
  "subtitle": "外れ値で代表値とばらつきがどう動くか比べる",
  "humorLevel": 1,
  "question": "普段の値から離れた測定値が一つ加わると、平均と中央値は同じように動くでしょうか。",
  "prediction": {
    "question": "外れ値を動かしたとき、どちらの代表値が大きく変化すると思いますか。",
    "options": [
      {"id": "mean", "label": "平均のほうが大きく動く", "isTypicalMisconception": false, "feedback": "平均はすべての値を使うため、外れ値の影響が現れやすい指標です。"},
      {"id": "median", "label": "中央値のほうが大きく動く", "isTypicalMisconception": true, "feedback": "中央値は順位の中央を見るため、端の値が動いても変化しにくい場合があります。"},
      {"id": "same", "label": "同じくらい動く", "isTypicalMisconception": true, "feedback": "二つの代表値は値の使い方が異なるため、反応も同じとは限りません。"}
    ],
    "revealAfter": "first-interaction"
  },
  "simulation": {
    "kind": "dataset-edit",
    "datasetId": "dataset:mean-median",
    "controls": [{"kind": "add-outlier", "id": "add-outlier", "label": "追加する外れ値", "valueRange": [0, 100]}],
    "seed": 651,
    "generatorVersion": "0"
  },
  "metrics": [
    {"id": "mean", "methodId": "method:mean", "label": "平均", "statistic": "mean", "decimals": 1, "emphasizeOnChange": true},
    {"id": "median", "methodId": "method:median", "label": "中央値", "statistic": "median", "decimals": 1, "emphasizeOnChange": true},
    {"id": "sample-stddev", "methodId": "method:sample-stddev", "label": "標本標準偏差", "statistic": "sample-stddev", "decimals": 1, "emphasizeOnChange": true},
    {"id": "iqr", "methodId": "method:interquartile-range", "label": "IQR", "statistic": "interquartile-range", "definition": {"mode": "excel", "excelVersion": "microsoft-365"}, "decimals": 1, "emphasizeOnChange": true}
  ],
  "observations": [
    {
      "id": "after-outlier",
      "when": {"kind": "control-used", "controlId": "add-outlier"},
      "message": {
        "lead": "平均と標準偏差は、中央値とIQRより大きく変化しています。",
        "why": "平均と標準偏差はすべての値を使うため、外れ値を追いかけやすいからです。",
        "checkNext": "反応の大きさは元データと外れ値の位置で変わるため、データ点も確認してください。"
      },
      "humorLevel": 1
    }
  ],
  "fallbackObservation": {
    "lead": "まだ基準データだけを表示しています。",
    "why": "外れ値を追加する前なので、4指標はいずれも同じ入力を要約しています。",
    "checkNext": "追加する値を動かし、平均・中央値・標本標準偏差・IQRの変化量を比べてください。"
  },
  "pitfalls": [{"id": "outlier", "label": "外れ値の影響", "controlId": "add-outlier", "expectedEffect": "平均と標本標準偏差の変化が目立ちます。", "warningLabel": "外れ値管理委員会からの確認事項", "organization": "outlier-committee"}],
  "comparison": [{"id": "center-and-spread", "label": "中心とばらつきの比較", "methodIds": ["method:mean", "method:median", "method:sample-stddev", "method:interquartile-range"], "point": "平均と標準偏差、中央値とIQRを組にして、外れ値への反応を比較します。"}],
  "excelLinks": [
    {"excelId": "excel:average", "methodId": "method:mean", "note": "AVERAGE関数で平均を再現できます。"},
    {"excelId": "excel:median", "methodId": "method:median", "note": "MEDIAN関数で中央値を再現できます。"},
    {"excelId": "excel:stdev-s", "methodId": "method:sample-stddev", "note": "STDEV.S関数で標本標準偏差を再現できます。"},
    {"excelId": "excel:quartile-inc", "methodId": "method:interquartile-range", "note": "QUARTILE.INCの差でIQRを再現できます。"}
  ],
  "conclusion": {
    "takeaways": ["代表値は平均と中央値を併記し、ばらつきは標準偏差とIQRを比べます。", "変化した理由は元データと外れ値の位置を見て確認します。"],
    "fieldCheckPrompt": "現場のデータで平均と中央値が離れているとき、元データの点と測定条件を確認してください。",
    "relatedMethodIds": ["method:mean", "method:median", "method:sample-stddev", "method:interquartile-range"]
  },
  "methodIds": ["method:mean", "method:median", "method:sample-stddev", "method:interquartile-range"],
  "accessibilitySummary": "7個の基準値に外れ値を1個加え、その値をスライダーで動かします。平均、中央値、標本標準偏差、IQRの現在値と増減を数値と文章で知らせます。",
  "estimatedMinutes": 10,
  "contentVersion": "0.1.0"
}
---

# 平均と中央値

## 現場の相談

普段の測定値から離れた値が一つ見つかりました。平均だけを報告してよいか、元データを
動かしながら確認します。

## 種明かし

平均と標準偏差はすべての値から計算するため、離れた値の影響が現れやすい指標です。
中央値とIQRは並べた値の中央付近を見るため、端の値だけが動いた場合は変化が小さくなる
ことがあります。ただし、値が動いたことだけで原因を決めず、測定条件と記録も確認してください。
