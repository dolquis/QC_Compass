---
{
  "schemaVersion": "0",
  "id": "excel:visible-cells-copy",
  "kind": "operation",
  "category": "excel-workshop",
  "name": "可視セルのみのコピー",
  "funTitle": "見えている行だけ乗車",
  "subtitle": "フィルタ後の表示行だけを安全にコピーする",
  "humorLevel": 2,
  "aliases": ["可視セルコピー", "フィルタ後コピー"],
  "searchTerms": ["Excel 表示行だけコピー", "非表示行を除外"],
  "summary": "フィルタで表示されているセルだけを選択し、非表示行を混ぜずにコピーします。",
  "purposes": [
    "フィルタ後の表示行だけを別シートへ移したい",
    "抽出結果だけを報告用の表へ貼り付けたい",
    "非表示行をコピー対象から除外したい"
  ],
  "support": {
    "primary": {
      "id": "visible-cells-copy-procedure",
      "label": "可視セルを選んでコピーする",
      "requires": [],
      "procedures": [
        {
          "id": "visible-cells-shortcut",
          "route": "shortcut",
          "label": "ショートカット経路",
          "steps": [
            {"text": "オートフィルタを設定し、必要な行だけを表示します。"},
            {"text": "見出しを含めてコピーする範囲を選択します。"},
            {"text": "可視セルだけを選択します。", "keys": [{"modifiers": ["alt"], "key": ";", "readingLabel": "セミコロン"}]},
            {"text": "選択した可視セルをコピーします。", "keys": [{"modifiers": ["ctrl"], "key": "C"}]},
            {"text": "貼り付け先の先頭セルへ貼り付けます。", "keys": [{"modifiers": ["ctrl"], "key": "V"}]}
          ]
        },
        {
          "id": "visible-cells-ribbon",
          "route": "ribbon",
          "label": "リボン経路",
          "steps": [
            {"text": "オートフィルタを設定し、必要な行だけを表示します。"},
            {"text": "見出しを含めてコピーする範囲を選択します。"},
            {"text": "ホームから条件を選択してジャンプを開きます。", "uiPath": {"labels": ["ホーム", "検索と選択", "条件を選択してジャンプ"], "englishLabels": ["Home", "Find & Select", "Go To Special"]}},
            {"text": "可視セルを選択して確定します。", "uiPath": {"labels": ["可視セル", "OK"], "englishLabels": ["Visible cells only", "OK"]}},
            {"text": "選択した可視セルをコピーします。", "keys": [{"modifiers": ["ctrl"], "key": "C"}]},
            {"text": "貼り付け先の先頭セルへ貼り付けます。", "keys": [{"modifiers": ["ctrl"], "key": "V"}]}
          ]
        }
      ],
      "resultCheck": "貼り付け後のデータ行数がフィルタ後に表示されていた件数と一致することを確認します。"
    },
    "fallbacks": []
  },
  "behaviors": [],
  "methodIds": [],
  "caveats": [
    "見出し行を含めるかを先に決めます。",
    "結合セルを含む範囲では貼り付け結果を必ず確認します。",
    "貼り付け後の行数をフィルタ後の件数と照合します。",
    "再現できるようにフィルタ条件を記録します。"
  ],
  "references": [{"id": "ref:excel-visible-cells", "title": "可視セルのみをコピーする操作手順", "publisher": "Microsoft Excel"}],
  "accessibilitySummary": "可視セルコピーを、Altとセミコロンのショートカット経路と、ホームから可視セルを選ぶリボン経路で説明します。",
  "difficulty": 2,
  "estimatedMinutes": 6,
  "contentVersion": "0.1.0"
}
---

## 操作の要点

コピー前に可視セルだけを選び、貼り付け後の行数まで確認します。
