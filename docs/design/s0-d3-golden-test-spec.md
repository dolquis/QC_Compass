---
title: "ゴールデンテスト基盤 spec（S0-D3） — QC Compass"
version: "0.2-draft"
date: "2026-07-27"
language: "ja-JP"
status: "living"
---

# ゴールデンテスト基盤 spec（S0-D3）

## 1. 本書の位置づけ

本書は `tests/golden/` の構成、入力 CSV と期待値 JSON の書式、出所の記録規則、
`pnpm test:numerical` のランナー仕様を確定する設計文書である（Linear DEV-646、
`docs/design/task-breakdown.md` 5 章の S0-D3）。

読者は下流の実装タスクである S0-I3（`analysis-core` 骨格とゴールデンテスト、DEV-649）と、
Excel 実機で期待値を採取する人間タスク S1-H1、S4-H1 である。

本書が必要な理由は `AGENTS.md`「実装上の不変条件」 と技術仕様書 24.1 にある。
統計計算については**数値コードの目視レビューを行わない前提**で開発するため、テストが唯一の
防衛線になる。期待値を実装より先に用意し、実装 Issue の受入条件を「このテストを通すこと」で
渡す運用は、期待値の出所と許容誤差が誰の目にも追えることを前提としている。

要件の正典は `docs/project/requirements.md`（14.2）、技術構成の正典は
`docs/project/technical-spec.md`（9.3、20.3、24.1）、データ契約の正典は
`docs/design/data-contract.md`（S0-D1）である。
本書はそれらを実装可能な書式まで具体化したものであり、記述が食い違う場合は正典が優先し、
本書を直す。進捗と状態は書かない（正典は Linear。`AGENTS.md`「Linear・ブランチ・PR」）。

## 2. スコープ

### 2.1 本書で確定する範囲

1. `tests/golden/` のディレクトリ構成とファイル命名（4 章）
2. 入力 CSV の書式（4.3）と期待値 JSON のスキーマ（5 章）
3. 期待値の出所の記録規則。NIST StRD / 厳密計算 / 参照実装 / 実機 Excel の 4 系統（5.3）
4. 許容誤差の決め方と、それを実測から較正する手順（5.5）
5. `pnpm test:numerical` のランナー仕様。比較方法、失敗時の出力、被覆の検査（6 章）
6. S0 分の期待値データ 16 ケース（7 章）
7. 上記に伴う data-contract への差分 3 件（8 章）

### 2.2 本書で確定しない範囲

| 対象 | 扱い |
|---|---|
| `AnalysisResult<T>` とその不変条件 | S0-D1（`docs/design/data-contract.md` 6 章）。本書は参照するだけ |
| 分位数の Excel 互換定義と一般定義の差 | S1-D1。本書は両者を JSON 上で区別できる器だけを用意する（5.2） |
| 表示桁と丸め規則（OD-008） | S1-D1。ゴールデンテストは表示前の内部値を比較するため影響を受けない（6.1） |
| 回帰分析の必須テスト 13 種（技術仕様書 20.4） | S4-D1。本書の書式をそのまま使えることだけを確認した（9.2） |
| 性能試験、E2E、視覚差分 | `tests/performance`、`tests/browser`、`tests/visual`。本書の対象外 |
| Excel 実機での期待値採取そのもの | S1-H1 / S4-H1（人間タスク）。本書は受け皿の書式を定める（5.3.4） |

### 2.3 決定一覧

| ID | 決定 | 根拠 |
|---|---|---|
| D3-01 | 期待値は**入力 CSV に書かれた 10 進数**から厳密に導く。倍精度へ丸めた後の値からは導かない | 5.4 |
| D3-02 | 期待値は JSON の数値ではなく **10 進文字列**で持つ | 5.4 |
| D3-03 | 許容誤差は相対と絶対の 2 種類だけとし、期待値が 0 のときのみ絶対を使う | 5.5.1 |
| D3-04 | 相対許容誤差の既定は 1e-13。下限は 1e-15 とし、それより厳しい値を宣言できない | 5.5.2 |
| D3-05 | ばらつきの統計量の許容誤差は、**採用アルゴリズムの誤差を実測して較正**する。一律の値を置かない | 5.5.3 |
| D3-06 | 較正した許容誤差は、**禁止アルゴリズム（二乗和法）を落とせること**を生成時に検査する | 5.5.4 |
| D3-07 | 出所は 4 系統の判別可能ユニオンで記録し、実機 Excel 由来のものは `capturedBy: "human"` で区別する | 5.3 |
| D3-08 | 期待値未採取のケースは `status: "pending"` として先にコミットでき、`resolvedBy` に Linear Issue を必須で持つ | 5.6 |
| D3-09 | ランナーは JSON を読んで実行するデータ駆動とし、ケース追加でコードを変更しない | 6.2 |
| D3-10 | 失敗時は**正しい桁数（LRE）**を出力する。誤差の絶対値だけを出さない | 6.4 |
| D3-11 | S0 の統計量に期待値ケースが 1 件も無い状態を、ランナーが失敗として検出する | 6.5 |
| D3-12 | 入力 CSV は必ず 2 列以上とする。単一列では末尾の空行と空セルを区別できない | 4.3 |

---

## 3. 何を守るテストなのか

ゴールデンテストは「実装が期待値と一致すること」を見るが、実際に守っているのは
**数値的に不適切なアルゴリズムが混入しないこと**である。
この違いは許容誤差の決め方を左右するため、先に述べる。

分散の計算には、教科書に載る二乗和法（Σx² から Σx の二乗を引く）と、逐次更新する Welford 法が
ある。両者は数学的に同値だが、平均がばらつきに対して大きいデータでは倍精度での結果が
まったく異なる。技術仕様書 9.3 は Welford 法を基本候補とし、data-contract もこれを引き継ぐ。

問題は、**素直なデータではこの差が出ない**ことである。
7.3 の実測表のとおり、円周率の桁や抽選番号のように平均とばらつきが同程度のデータでは、
二乗和法でも 15 桁以上一致する。差が出るのは平均がばらつきの 1e4 倍を超えるデータであり、
NIST StRD はまさにその目的で NumAcc1 から NumAcc4 を用意している。

したがって、ゴールデンテストの設計目標は次の 2 つを同時に満たすことである。

1. 採用アルゴリズム（Welford 法、Neumaier 補償和）が**確実に通る**。
2. 禁止アルゴリズム（二乗和法、補償なしの逐次加算）が**確実に落ちる**。

一律の許容誤差ではこれを満たせない。
1e-13 に固定すると NumAcc3 と NumAcc4 では正しい実装が落ち（7.3 のとおり Welford 法でも
有効桁は 8〜9 桁しか残らない）、1e-7 に固定すると Mavro や Michelso で二乗和法が通ってしまう。
5.5.3 の較正手順はこの要求から導かれている。

---

## 4. ディレクトリ構成

### 4.1 レイアウト

```text
tests/golden/
├── README.md                       # 運用の入口。本書への参照と追加手順
├── schema/
│   ├── golden-case.schema.json     # 期待値 JSON のスキーマ（JSON Schema 2020-12）
│   └── examples/                   # スキーマの正例（引き渡しの前後の形）
├── sources/
│   └── nist-strd-univariate.md     # 取り込んだ外部データの来歴と利用条件
├── tools/
│   ├── derive_descriptive_expectations.py   # 期待値の導出
│   ├── validate_golden_cases.py             # 生成物の検査
│   └── check_schema_examples.py             # スキーマの正例と負例の固定
└── <group>/
    └── <case-id>/
        ├── input.csv               # 入力データ
        └── expected.json           # 期待値と計算条件
```

`<group>` は検査対象の API 系統に対応するディレクトリで、S0 は `descriptive/` の 1 つだけである。
S1 以降は `quantile/`、`capability/`、`regression/` を同じ構成で追加する。
グループを切るのは、Excel 実機での採取が要るグループ（`quantile/`、`regression/`）と
要らないグループ（`descriptive/`）を、ディレクトリ単位で人間タスクへ渡せるようにするためである。

### 4.2 命名

- ケース ID は `<group 略号>-<出所>-<主題>` の小文字ハイフン区切りとする。
  例：`desc-nist-numacc3`、`desc-edge-constant`。
- ディレクトリ名とケース ID を一致させる。
  `validate_golden_cases.py` がこの一致を検査する。
  一致させることで、失敗メッセージのケース ID からファイルの場所が一意に決まる。
- 出所の部分は `nist`（NIST StRD 由来）、`excel`（実機 Excel 由来）、`edge`（境界条件のために自作）、
  `ref`（参照実装由来）の 4 語に限る。

### 4.3 入力 CSV の書式

- 文字コードは UTF-8、改行は LF、行末に改行を置く。
- 1 行目は見出し行とする。
- **列は必ず 2 つ以上**とし、1 列目は `row_id` とする（D3-12）。
  単一列にすると、ファイル末尾の空行と「空セル 1 個の行」が区別できず、欠損の件数が
  ファイルの書き方に依存する。実際に本書の作業でこの取り違えが起きた。
  この契約は `validate_golden_cases.py` が**見出し行**（`DictReader.fieldnames`）に対して
  検査する。データ行から見ると、行が 0 件のケース（`desc-edge-empty`）で検査自体が飛ぶ。
- 欠損は空セルで表す。`NA` や `-` などの文字列を欠損として扱わない。
  欠損の表現を入力側で解釈するのはデータ取り込み層（`DATA` ドメイン、S5-D1）の責務であり、
  計算コアの期待値はその手前で確定させる。
- 数値は 10 進の平文で書き、桁区切りや単位を付けない。
- 外部から取り込んだデータでも、この書式へ整形して保存する。
  元ファイルはコミットせず、`sources/` に取得元・取得日・利用条件を記録する。

`input.csv` を元ファイルのまま置かないのは、NIST StRD の `.dat` のように 60 行のヘッダーを
持つ形式をランナーが解釈する必要をなくすためである。
整形の再現性は `tools/` のスクリプトが担保する。

---

## 5. 期待値 JSON

正式なスキーマは `tests/golden/schema/golden-case.schema.json`（JSON Schema 2020-12）である。
本章はその意図を述べる。両者が食い違う場合はスキーマファイルが正であり、本書を直す。

### 5.1 全体の形

```jsonc
{
  "schemaVersion": "0",
  "caseId": "desc-nist-numacc3",
  "title": "NIST StRD NumAcc3",
  "description": "1000000.2 を中心に 0.1 だけ振れる 1001 点。平均と標準偏差の比は 1e7",
  "status": "certified",
  "target": "descriptive",
  "input": { "file": "input.csv", "column": "value", "rowCount": 1001 },
  "conditions": {
    "missingPolicy": "reject",
    "definitionMode": "general",
    "parameters": {}
  },
  "dataProvenance": { /* 5.3.1 */ },
  "result": { "kind": "value-present" },
  "expectations": [ /* 5.2 */ ],
  "expectedWarnings": ["STAT-SIZE-001"]
}
```

`target` は検査対象の `analysis-core` API を指す。S0 は `descriptive` のみである。

`conditions` は技術仕様書 20.3 が保存を求める「計算条件」にあたる。
`missingPolicy` は data-contract 6.6 のとおり既定値を持たないため、ケース側で必ず指定する。
`definitionMode` が `excel` のときだけ `excelVersion` を必須にする（data-contract 8.1）。
スキーマは逆向きの制約も課しており、`excel` 以外のときに `excelVersion` を書くと失格する。
モードと版が食い違ったケースが混ざると、どちらの定義で採った値か判別できなくなるためである。

`expectedWarnings` は結果に現れる診断コードの**完全な集合**とする。
部分一致にしない理由は、余計な警告が増えたことを検出できるようにするためである。
警告は利用者の判断に直結するため（要件 13.3）、静かに増減してよい対象ではない。

### 5.2 結果の 3 形

data-contract 6.2 の不変条件をそのまま写し、期待値の表し方を 3 つに分ける。

| 形 | 表し方 | 意味 |
|---|---|---|
| 結果全体が無い | `result.kind = "value-omitted"` と `result.diagnostic`（severity は `error`） | `AnalysisResult.value` が省略される。`expectations` は空にする |
| 個別の統計量が `null` | `expectations[].kind = "null"` と `diagnostic`（severity は `warning` か `info`） | 複合結果の当該フィールドだけが `null` になる |
| 値がある | `expectations[].kind = "value"` | `expected` と `tolerance` を持つ |

`expectations[].kind` にはこのほかに `pending`（採取待ち）があるが、これは結果の形ではなく
採取の状態を表すものであり、`status: "pending"` のケースでのみ使う（5.6）。

data-contract 6.2 は「`severity` が `error` の警告があるとき `value` は省略される」と
「個別の統計量が定義されないときは `null` を入れる」を同時に述べている。
両立させるには、複合結果の 1 フィールドだけが定義されない場合の診断が `error` であってはならない。
この帰結として診断コードを 1 件追加する（8.1）。

```jsonc
// 値がある場合
{
  "statistic": "sample-stddev",
  "kind": "value",
  "expected": "0.1",
  "tolerance": { "kind": "relative", "value": 1e-8 },
  "origin": { /* 5.3 */ },
  "calibration": { /* 5.5.3 */ }
}

// 個別の統計量が null になる場合
{
  "statistic": "sample-stddev",
  "kind": "null",
  "diagnostic": { "code": "STAT-DF-002", "severity": "warning" },
  "origin": { /* 5.3 */ }
}
```

`statistic` は data-contract 6.7 の `StatisticKey` を使う。
教材と同じく計算キーで指すことで（data-contract 4.6）、ゴールデンテストが統計式を持たない。

定義差のある統計量（S1 以降の分位数）は、`conditions.definitionMode` を変えた**別のケース**として
持つ。1 つのケースに両方の期待値を混ぜない。
混ぜると、Excel 実機での採取が要る期待値と要らない期待値が同じファイルに同居し、
`status: "pending"` をファイル単位で扱えなくなる（5.6）。

### 5.3 出所の記録

`origin` は期待値 1 件ごとに、**その値をどう establish したか**を記録する判別可能ユニオンである。
`dataProvenance` はケース単位で**入力データがどこから来たか**を記録する別の項目であり、
両者を混同しない。NIST のデータを使いながら期待値は自前の厳密計算で出す、という組み合わせが
実際に生じるためである（7.1）。

#### 5.3.1 `dataProvenance`

```jsonc
// 外部データセット
{
  "kind": "nist-strd",
  "collection": "Univariate Summary Statistics",
  "dataset": "NumAcc3",
  "url": "https://www.itl.nist.gov/div898/strd/univ/data/NumAcc3.dat",
  "retrievedAt": "2026-07-27",
  "license": "米国政府の著作物であり、権利の主張はない（NIST StRD の利用条件）"
}

// 自作データ
{
  "kind": "authored",
  "author": "QC Compass（S0-D3）",
  "retrievedAt": "2026-07-27",
  "note": "境界条件を突くために自作した。業務由来の実データを含まない"
}
```

`authored` の `note` に「業務由来の実データを含まない」ことを明記する。
`AGENTS.md`「実装上の不変条件」 は業務由来の実データのコミットを禁じており、テストデータはその判定が
必要な箇所である。

#### 5.3.2 `nist-certified`

NIST StRD が認証値として公表している値をそのまま採る場合に使う。

```jsonc
{
  "kind": "nist-certified",
  "dataset": "NumAcc3",
  "statement": "Sample Standard Deviation (denom. = n-1) s: 0.1"
}
```

`statement` には認証値の行を**そのまま写す**。
値だけを写すと、`denom. = n-1` が標本側であることや `(exact)` の注記が失われ、
標本と母集団を取り違えたときに検出できなくなる。

NIST が認証しているのは標本平均と標本標準偏差（および 1 次自己相関）だけである。
中央値と母標準偏差は認証されていないため、5.3.3 の厳密計算で出す。

#### 5.3.3 `exact-arithmetic`

入力 CSV の 10 進値から厳密に導く場合に使う。S0 の期待値の大半はこれである。

```jsonc
{
  "kind": "exact-arithmetic",
  "tool": "Python",
  "toolVersion": "3.11.15",
  "script": "tests/golden/tools/derive_descriptive_expectations.py",
  "note": "入力 CSV の 10 進値から厳密な有理数の分散を求め、平方根を decimal の 60 桁精度で評価した"
}
```

有理数のまま計算できる統計量（合計、平均、中央値、最小、最大、範囲、分散）は
`fractions.Fraction` で厳密に求める。
標準偏差は無理数になるため、厳密な有理数の分散から `decimal` の 60 桁精度で平方根を取り、
25 有効桁へ丸めて記録する。25 桁としたのは、倍精度の 17 桁に対して十分な余裕を持たせ、
かつファイルが読める長さに収まるためである。

厳密計算の妥当性は、**NIST が認証している 2 統計量との突き合わせ**で確認する。
`derive_descriptive_expectations.py` は 9 データセットすべてについて、自前の厳密計算が
NIST 認証値と 14 桁以上一致することを実行時に検査し、一致しなければ生成せず異常終了する。
認証値は 15 有効桁で公表されるため、切り捨てられた分を見込んで 14 桁とした。

#### 5.3.4 `reference-implementation` と `excel`

R や Python の信頼できる実装から採る場合と、実機 Excel から採る場合に使う。
S0 では使わないが、S1-H1 と S4-H1 の受け皿として先に定めておく。

```jsonc
{
  "kind": "reference-implementation",
  "software": "R", "version": "4.4.1", "call": "quantile(x, 0.25, type = 7)"
}

{
  "kind": "excel",
  "product": "Microsoft 365 Excel",
  "version": "2405 (ビルド 16.0.17628.20164)",
  "formula": "=QUARTILE.INC(A2:A51, 1)",
  "capturedBy": "human",
  "capturedAt": "2026-08-15",
  "displayedDigits": 15
}
```

`excel` は `capturedBy: "human"` を定数として必須にする（D3-07）。
実機 Excel でしか採れない値を AI セッションが生成することは、`AGENTS.md`「実装上の不変条件」 と
`docs/design/task-breakdown.md` 14 章が明示的に禁じている経路であり、型で塞ぐ。
`version` はビルド番号まで記録する。`PERCENTILE.INC` のように版で推奨式が変わる関数があるためである。

`displayedDigits` は画面から書き写した桁数を記録する。
Excel の既定表示は 15 桁であり、そこから採った期待値の許容誤差を 1e-15 より厳しくすることは
できない。5.5.2 の下限がこの制約に対応する。

### 5.4 期待値は 10 進文字列で持つ

```jsonc
"expected": "0.09995003746877731916316267"
```

JSON の数値として書かない（D3-02）。
JSON の数値は読み込み時に倍精度へ丸まるため、25 桁の期待値を書いても 17 桁で頭打ちになり、
ファイルに書かれた文字列と実際に比較される値が食い違う。
文字列にしておけば、ファイルが唯一の正になり、将来より高い精度で比較したくなったときも
データを作り直さずに済む。

期待値は**入力 CSV に書かれた 10 進数**から導く（D3-01）。
倍精度へ読み込んだ後の値からは導かない。
後者にすると、期待値が特定の CSV パーサーの丸め方に依存し、テストが計算ではなく
読み込みを検査することになる。
読み込み時の丸め（1 値あたり最大 0.5 ulp）は誤差の一部として許容誤差が吸収する。

### 5.5 許容誤差

#### 5.5.1 2 種類だけ持つ

| 種別 | 合格条件 | 使う場面 |
|---|---|---|
| `relative` | \|実測 − 期待\| ≤ 許容値 × \|期待\| | 期待値が 0 でないすべて |
| `absolute` | \|実測 − 期待\| ≤ 許容値 | 期待値が厳密に 0 のとき |

期待値が 0 のとき相対許容誤差は定義できない。
その場合の絶対許容誤差は、データの代表尺度（`max|x|`）に既定の相対許容誤差を掛けて決める。
絶対値を固定すると、値が 7 前後のデータと 1e6 前後のデータに同じ絶対誤差を課すことになり、
後者では正しい実装が落ちる。

件数（`count`、`missing-count`）は整数であり、許容誤差は絶対 0 とする。
`validate_golden_cases.py` はこれを検査し、あわせて期待値が `input.csv` の実際の行数と
一致することも確認する。

#### 5.5.2 既定値と下限

- 既定の相対許容誤差は **1e-13** とする。
  NIST 認証値が 15 有効桁で公表されること、および倍精度の丸め（約 2.2e-16）に対して
  2 桁以上の余裕を持たせることによる。
- 相対許容誤差の**下限は 1e-15** とする（D3-04）。
  これより厳しい値は宣言できない。
  期待値の 10 進文字列を倍精度へ読み取る時点で最大 0.5 ulp（約 1.1e-16）の丸めが入るため、
  1e-15 を下回る許容誤差は計算の正しさではなく読み取りの丸めを検査することになる。
  スキーマがこの下限を強制する。

#### 5.5.3 ばらつきの統計量は実測で較正する

3 章のとおり、分散と標準偏差の到達精度はデータの条件に強く依存する。
そこで、既定値を当てはめるのではなく、**採用アルゴリズムの誤差を実測して許容誤差を決める**
（D3-05）。手順は次のとおりである。

1. `derive_descriptive_expectations.py` が、data-contract と技術仕様書 9.3 が指定する
   アルゴリズム（平均と分散は Welford 法、合計は Neumaier 補償和）を倍精度で実行する。
2. 5.3.3 の厳密値との**正しい桁数**を求める。
   LRE（log relative error）= −log₁₀(相対誤差) を使う。NIST が精度評価に用いる指標である。
3. 許容誤差を `max(1e-13, 10^−(⌊LRE⌋−1))` とする。
   正しい桁数を 1 桁切り下げ、さらに 1 桁の余裕を取る。既定の 1e-13 より緩い側にだけ動く。
4. 実測値を `calibration` として期待値の隣に記録する。

```jsonc
"tolerance": { "kind": "relative", "value": 1e-8 },
"calibration": {
  "referenceAlgorithm": "welford",
  "referenceLre": 9.45,
  "rejectedAlgorithm": "sum-of-squares",
  "rejectedLre": 1.14
}
```

`calibration` を残すのは、許容誤差が恣意的に緩められていないことを人間が確認できるようにする
ためである。`referenceLre` が `null` のときは厳密に一致したことを表す。
許容誤差だけを見ても、1e-8 が妥当なのか手加減なのかは判断できない。
正しい桁数が 9.45 で、禁止アルゴリズムは 1.14 しか出ていない、という 2 つの数字が並んで初めて
判断できる。

較正は Python の倍精度で行う。
Python の `float` と JavaScript の `number` はいずれも IEEE 754 binary64 であり、
同じ演算順序なら同じ結果を返す。この前提が崩れた場合は、S0-I3 の実測値で較正し直す
（10 章）。

#### 5.5.4 較正の自己検査

較正が意味を持つことを、生成時に 2 点検査する（D3-06）。

1. 採用アルゴリズムの実測誤差が、宣言した許容誤差の内側にあること。
   外にあれば生成せず異常終了する。
2. 禁止アルゴリズムを許容誤差の外へ落とす期待値が、ばらつきの統計量に存在すること。
   1 件も無ければ較正が緩すぎるとみなし、異常終了する。

現在の 16 ケースでは 20 件の期待値が禁止アルゴリズムを落とす（7.3）。
`validate_golden_cases.py` は 1 のみを、ランナーとは独立にもう一度検査する。

### 5.6 採取待ちのケース

期待値をまだ採取できていないケースを、先にコミットできるようにする（D3-08）。

`pending` のケースは、**どの統計量を採るかだけを宣言し、値・許容誤差・出所を持たない**。

```jsonc
{
  "status": "pending",
  "resolvedBy": "DEV-XXX",
  "target": "descriptive",
  "input": { "file": "input.csv", "column": "value", "rowCount": 50 },
  "conditions": {
    "missingPolicy": "reject",
    "definitionMode": "excel",
    "excelVersion": "microsoft-365",
    "parameters": { "p": 0.25 }
  },
  "dataProvenance": { /* 5.3.1 */ },
  "expectations": [
    { "statistic": "sample-stddev", "kind": "pending",
      "note": "=STDEV.S(B2:B51) の表示を 15 桁で読み取る" }
  ]
}
```

- ランナーは `pending` のケースを実行せず、実行後の要約に一覧として出す。
- `resolvedBy` は必須とし、採取を担う Linear Issue を指す。
  採取待ちのまま持ち主が消えると、テストの穴が誰にも見えないまま残るためである。
- `pending` は終了コードに影響しない。
  影響させると、人間タスクの完了を待つ間 CI が赤のままになり、赤に慣れる副作用のほうが大きい。
- `result` と `expectedWarnings` は持たない。
  いずれも採取して初めて確定するため、持てるようにすると半端に埋まったケースが生まれる。
- 逆に `certified` のケースは `result` と `expectedWarnings` を必須とし、
  `kind: "pending"` の期待値を 1 件も含められない。
  採取漏れのまま `status` だけを `certified` へ変える経路を塞ぐためである。

採取する統計量を `expectations` に列挙させるのは、6.5 の被覆検査のためでもある。
どの統計量が採取待ちなのかをケース側が宣言していないと、「`pending` のケースしか無い統計量」を
被覆から外す判定ができない。

この仕組みは S1-H1（分位数の Excel 実機採取）への引き渡しに使う。
S1-D1 が入力 CSV と `conditions`、および採取対象を書いた `pending` ケースを置き、
人間が各 `expectations[]` を `kind: "value"` へ書き換えて `expected` と
`origin`（`kind: "excel"`）を埋め、`result` と `expectedWarnings` を加えて
`status` を `certified` へ変える。

引き渡しの前後の形は、`tests/golden/schema/examples/` に正例として固定してある。

| ファイル | 内容 |
|---|---|
| `pending-handoff.example.json` | S1-D1 が置く形 |
| `certified-excel.example.json` | S1-H1 が埋めた後の形 |

`tests/golden/tools/check_schema_examples.py` が、この 2 件が通ることと、
そこへ加えた 17 通りの改変（`resolvedBy` 欠落、採取漏れのままの `certified` 化、
`capturedBy` の詐称、許容誤差の下限違反など）がすべて失格することを検査する。
スキーマが緩む方向へ変わったことを検出するための回帰試験である。

---

## 6. `pnpm test:numerical` ランナー仕様

実装は S0-I3（DEV-649）が行う。本章はその受入条件を定める。

### 6.1 位置づけ

- Vitest のプロジェクトとして分離し、`pnpm test:numerical` で単独実行できるようにする。
  `pnpm test`（単体テスト）とは別のコマンドにするのは、技術仕様書 21.1 と `README.md`「開発セットアップ」 が
  両者を別ゲートとして挙げているためである。
- CI では両方を必須ゲートにする（技術仕様書 24.1）。
- 比較するのは `analysis-core` が返す**内部値**であり、UI の表示文字列ではない。
  したがって表示桁と丸め規則（OD-008、S1-D1）の決定はゴールデンテストに影響しない。

### 6.2 データ駆動

ランナーは `tests/golden/*/*/expected.json` を走査し、1 ケース 1 テストとして実行する（D3-09）。
ケースを増やしてもランナーのコードは変えない。

この方針は S1-H1 への引き渡しのために必要である。
人間が Excel から採った値を JSON へ書き込むだけでテストが増える形にしておかないと、
採取のたびに実装タスクが挟まる。

読み込んだ JSON は、実行前に `schema/golden-case.schema.json` と同じ制約で構造検査する。
構造が壊れているケースは、比較を試みる前に `GOLD-SCHEMA-001` で失格させる。
壊れた JSON が「値が一致しない」として報告されると、原因の切り分けが遠回りになる。

### 6.3 1 ケースの手順

1. `input.csv` を読み、`input.column` の列を取り出す。空セルは欠損として扱う。
2. `conditions` のとおり `target` の API を呼ぶ。
3. `result.kind` が `value-omitted` なら、`AnalysisResult.value` が省略されており、
   かつ `result.diagnostic.code` の警告が `severity: "error"` で含まれることを確認する。
   `expectations` は空なので値の比較は行わない。
4. `result.kind` が `value-present` なら、`value` が存在することを確認したうえで、
   `expectations` を 1 件ずつ検査する。
   - `kind` が `value`：5.5.1 の合格条件で比較する。
   - `kind` が `null`：当該フィールドが `null` であり、`diagnostic.code` の警告が
     指定した `severity` で含まれることを確認する。
5. 結果の警告コードの集合が `expectedWarnings` と**完全に一致**することを確認する。
6. `value` の内部に `NaN` と `Infinity` が無いことを確認する（data-contract 6.2）。
7. 入力配列が呼び出しの前後で変化していないことを確認する（data-contract 6.2）。

6 と 7 は期待値の一致とは別の観点だが、1 ケースごとに確認できるためランナーに含める。
data-contract 10.3 が「不変条件は期待値の一致とは別の検査項目」としているのは、
これらを**期待値の一致だけで代用しない**という意味であり、同じ実行で見てはならないという
意味ではない。不変条件の網羅的な検査（性質テスト）は S0-I3 の単体テストが持つ。

### 6.4 失敗時の出力

失敗 1 件につき次を出力する（D3-10）。

```text
[GOLD-VALUE-001] desc-nist-numacc3 / sample-stddev
  期待値   0.1                        （出所: NIST StRD NumAcc3 の認証値
                                       "Sample Standard Deviation (denom. = n-1) s: 0.1"）
  実測値   0.10000000372529030
  相対誤差 3.73e-08                   （許容 1.00e-08）
  正しい桁数 7.43 桁                  （較正時の採用アルゴリズム welford は 9.45 桁）
  入力     tests/golden/descriptive/desc-nist-numacc3/input.csv（1001 行）
  条件     missingPolicy=reject, definitionMode=general
```

**正しい桁数を必ず出す**のがこの書式の要点である。
「相対誤差 3.73e-08」だけでは、実装が惜しいのか根本的に誤っているのかが読み取れない。
7.43 桁と出れば、較正時の 9.45 桁から 2 桁落ちた、つまりアルゴリズムは近いが精度が
劣化している、と切り分けられる。二乗和法を混入させた場合は 1 桁台まで落ちるため、
一見して区別が付く。

出所を失敗メッセージに含めるのは、期待値そのものを疑うべき場合があるからである。
実装を直す前に、期待値が NIST 認証値なのか自前の厳密計算なのか実機 Excel なのかが分かると、
どちらを疑うかの判断が早い。

複数の期待値が落ちた場合は最初の 1 件で止めず、ケース内の全件を出力する。
1 往復で直せるようにするためであり、`validate:content` の方針（data-contract 5.1）と揃える。

### 6.5 被覆の検査

期待値ケースが 1 件も無い統計量を、ランナーが失敗として検出する（D3-11）。

- `analysis-core` が公開する `StatisticKey` のうち、S0 で実装済みのものを列挙する。
  複合結果を指す `descriptive-summary` は対象から除く。
  これは個別の統計量ではなく `target` そのものであり、`expectations` の `statistic` には現れない
  （スキーマの `statisticKey` も 12 件のみを許す）。
- ゴールデンケース全体に 1 件も期待値が現れないキーがあれば `GOLD-COVER-001` で失格させる。

この検査が無いと、統計量を追加したのに期待値を書き忘れた状態でテストが緑になる。
「実装より先に期待値を用意する」（`AGENTS.md`「実装上の不変条件」）を運用ではなく仕組みで守るための項目である。

`pending` のケースしか無い統計量は、被覆を満たさないものとして扱う。
採取待ちであることは `resolvedBy` で追えるが、テストとしては通っていないためである。

### 6.6 診断コード

ランナーは `GOLD` ドメインのコードを使う（8.3）。

| コード | severity | 内容 |
|---|---|---|
| `GOLD-SCHEMA-001` | error | 期待値 JSON がスキーマに適合しない |
| `GOLD-VALUE-001` | error | 期待値との差が許容誤差を超える |
| `GOLD-SHAPE-001` | error | 値の有無（`value-present` / `value-omitted` / `null`）が期待と異なる |
| `GOLD-WARN-001` | error | 警告コードの集合が `expectedWarnings` と一致しない |
| `GOLD-INV-001` | error | data-contract 6.2 の不変条件に反する（`NaN`、`Infinity`、入力の変更） |
| `GOLD-COVER-001` | error | 期待値ケースを持たない統計量がある |
| `GOLD-TOL-001` | error | 許容誤差が 5.5.2 の下限を下回る、または期待値 0 に相対許容誤差を使っている |
| `GOLD-PEND-001` | info | 採取待ちのケースを実行しなかった |

---

## 7. S0 の期待値データ

### 7.1 ケース一覧

`tests/golden/descriptive/` に 17 ケースを置いた。
すべて `target: "descriptive"` で、既存 16 ケースは `definitionMode: "general"`、
Excel の `PERCENTILE.INC` 互換を検査する 1 ケースは `definitionMode: "excel"` である。

| ケース | n | 出所 | 何を守るか |
|---|---:|---|---|
| `desc-nist-numacc1` | 3 | NIST StRD | 8 桁整数が下 1 桁だけ異なる。二乗和法の古典的な破綻例 |
| `desc-nist-numacc2` | 1001 | NIST StRD | 平均とばらつきの比 12 |
| `desc-nist-numacc3` | 1001 | NIST StRD | 平均とばらつきの比 1e7。Welford 法でも 9 桁まで落ちる |
| `desc-nist-numacc4` | 1001 | NIST StRD | 平均とばらつきの比 1e8。二乗和法は有効桁 0 |
| `desc-nist-pidigits` | 5000 | NIST StRD | 円周率の桁。S0 で最大の件数 |
| `desc-nist-lew` | 200 | NIST StRD | 平均が負。ばらつきが平均より大きい |
| `desc-nist-lottery` | 218 | NIST StRD | 件数が偶数。中央値がデータに現れない値になる |
| `desc-nist-mavro` | 50 | NIST StRD | ばらつきが平均の 2e-4 |
| `desc-nist-michelso` | 100 | NIST StRD | 実測値らしい分布 |
| `desc-edge-single-value` | 1 | 自作 | 自由度不足。複合結果の一部だけが `null` になる |
| `desc-edge-constant` | 5 | 自作 | ばらつきが厳密に 0。相対許容誤差が使えない |
| `desc-edge-even-count-median` | 4 | 自作 | 中央 2 点の平均 |
| `desc-edge-signed-zero-mean` | 5 | 自作 | 平均が厳密に 0 |
| `desc-edge-missing-omit` | 5（有効 3） | 自作 | 欠損の除外 |
| `desc-edge-missing-reject` | 5（有効 3） | 自作 | 欠損の拒否。結果全体が無い |
| `desc-edge-empty` | 0 | 自作 | 有効な値が 0 件。結果全体が無い |
| `desc-excel-percentile-inc-iqr` | 10 | 自作・厳密計算 | 非整数の補間位置を使う Excel 互換 IQR |

NIST の 9 データセットについて、期待値の出所は統計量によって分かれる。

- 平均と標本標準偏差 → `nist-certified`（NIST が認証している 2 つ）
- 中央値、母標準偏差、分散、合計、最小、最大、範囲 → `exact-arithmetic`（NIST は認証していない）

この分かれ方があるため、`dataProvenance`（データの出所）と `origin`（期待値の出所）を
別項目にしている（5.3）。

### 7.2 対象の統計量

data-contract 6.7 の `DescriptiveSummary` の全 13 フィールドに期待値を持たせた。

`count`、`missing-count`、`sum`、`mean`、`median`、`min`、`max`、`range`、
`interquartile-range`、`sample-variance`、`population-variance`、`sample-stddev`、
`population-stddev`

DEV-646 が挙げた 4 つ（平均、中央値、標本標準偏差、母標準偏差）に限らなかったのは、
残り 9 つが同じ厳密計算から追加費用なく得られ、かつ 6.5 の被覆検査が
`DescriptiveSummary` 全体を対象にするためである。

`range` を含めたことには実質的な意味がある。
`max − min` は桁落ちを起こす演算であり、NumAcc3 では正しい桁数が 9.46 まで落ちる。
既定の 1e-13 を当てていれば、正しい実装が落ちていた。5.5.3 の較正はこの取りこぼしも拾う。

### 7.3 較正の実測値

`derive_descriptive_expectations.py` が出力した正しい桁数（LRE）である。
「採用」は Welford 法と Neumaier 補償和、「禁止」は二乗和法と補償なしの逐次加算を指す。
`exact` は厳密に一致したことを表す。

| データセット | n | 平均 採用 | 平均 禁止 | 標本標準偏差 採用 | 標本標準偏差 禁止 | 範囲 採用 |
|---|---:|---:|---:|---:|---:|---:|
| NumAcc1 | 3 | exact | exact | exact | exact | exact |
| NumAcc2 | 1001 | 15.78 | 14.03 | 15.22 | 11.57 | 15.70 |
| NumAcc3 | 1001 | exact | 15.22 | **9.45** | **1.14** | 9.46 |
| NumAcc4 | 1001 | 16.00 | 14.01 | **8.25** | **0.00** | 8.25 |
| PiDigits | 5000 | 14.66 | exact | 15.35 | 16.60 | exact |
| Lew | 200 | 15.77 | exact | 15.89 | 15.89 | exact |
| Lottery | 218 | 15.84 | 16.32 | 15.82 | 15.82 | exact |
| Mavro | 50 | 15.30 | exact | 12.05 | 9.44 | 12.96 |
| Michelso | 100 | 15.78 | 15.63 | 12.38 | 8.28 | 13.60 |

読み取れることは 3 点ある。

1. **一律の許容誤差は成立しない。**
   標本標準偏差の到達精度は 8.25 桁から 16 桁まで開く。
2. **素直なデータには判別力が無い。**
   PiDigits と Lottery では二乗和法のほうが良い値を出すことすらある。
   NumAcc1 から NumAcc4、Mavro、Michelso を入れて初めて、禁止アルゴリズムを落とせる。
3. **平均では判別できない。**
   平均の正しい桁数は採用・禁止のいずれも 14 桁を超える。
   判別力を持つのはばらつきの統計量である。

較正の結果、20 件の期待値が禁止アルゴリズムを許容誤差の外へ落とす。
S0-I3 が二乗和法で実装した場合、NumAcc3 の標本標準偏差は許容 1e-8 に対して相対誤差 7e-2 で
失敗する。

### 7.4 再現手順

```bash
# 1. NIST StRD の元データを取得する（コミットしない）
mkdir -p /tmp/nist
for f in PiDigits Lottery Lew Mavro Michelso NumAcc1 NumAcc2 NumAcc3 NumAcc4; do
  curl -sS -o /tmp/nist/$f.dat https://www.itl.nist.gov/div898/strd/univ/data/$f.dat
done

# 2. 入力 CSV と期待値 JSON を生成する（NIST 認証値との突き合わせを含む）
python3 tests/golden/tools/derive_descriptive_expectations.py /tmp/nist

# 3. 生成物をスキーマと整合規則で検査する
pip install jsonschema
python3 tests/golden/tools/validate_golden_cases.py

# 4. スキーマの正例 2 件と負例 17 件を検査する（スキーマを変更したとき）
python3 tests/golden/tools/check_schema_examples.py
```

2 から 4 は CI の必須ゲートに含めない。
Python と外部データの取得を CI へ持ち込むことになり、`README.md`「開発セットアップ」 の
コマンド体系（pnpm に閉じる）から外れるためである。
生成物は成果物としてコミットし、CI が検査するのはランナー（`pnpm test:numerical`）が
その生成物で通ることである。
生成スクリプトを残すのは、期待値を後から検証・再生成できるようにするためであり、
CI で毎回実行するためではない。

---

## 8. data-contract への差分

本書の作業で、S0-D1（`docs/design/data-contract.md`）に 3 件の修正が必要になった。
いずれも同じ PR で反映した。要件とスコープは変えていない。

### 8.1 `STAT-DF-002` の追加

data-contract 6.2 は「`severity` が `error` の警告があるとき `value` は省略される」を
双条件として定めている。
一方 6.7 の `DescriptiveSummary` は各フィールドが `number | null` であり、
「個別の統計量が定義されないときは `null` を入れる」とも定めている。

標本が 1 点のとき、`descriptive` は平均・中央値・母標準偏差を返せるが標本標準偏差は返せない。
ここで `STAT-DF-001`（error）を出すと、6.2 の双条件により結果全体が省略され、
返せるはずの平均まで失われる。

そこで、複合結果の一部だけが定義されない場合の診断として `STAT-DF-002`（warning）を追加した。

| コード | severity | 内容 | 代替提示 |
|---|---|---|---|
| `STAT-DF-001` | error | 自由度不足。単独の標本分散・標本標準偏差の呼び出しで、結果を返せない | 不要 |
| `STAT-DF-002` | warning | 自由度不足のため複合結果の標本分散と標本標準偏差が `null`。ほかの統計量は算出した | 必要（母標準偏差） |

コードの意味を変えるのではなく新しいコードを足したのは、data-contract 7.1 の
「コードは一度公開したら意味を変えない」に従うためである。
severity をコードの固定属性のまま保てるので、`DiagnosticDefinition` の形も変わらない。

### 8.2 `STAT-N-001` の改称

data-contract 7.1 のコード書式は `^[A-Z]{3,8}-[A-Z0-9]{2,8}-[0-9]{3}$` であり、
`SUBJECT` は 2 文字以上を要求する。
7.3 が挙げていた `STAT-N-001` は `SUBJECT` が 1 文字であり、自身の書式に適合していなかった。

**`STAT-SIZE-001`** へ改称した。
書式を緩める案も採れるが、書式は可読性のために置かれており、緩めるより 1 件を直すほうが
影響が小さい。まだどこにも実装されておらず、公開済みコードの意味変更にもあたらない。

あわせて、警告を出す標本数の閾値を **30 未満**と定めた。
ゴールデンテストは `expectedWarnings` を完全一致で検査するため（5.1）、閾値が決まらないと
ケースを書けない。data-contract と技術仕様書のいずれも値を定めていなかった。
30 は要件 13.2 が例示する目安であり、S1-D1 が記述統計 API を拡張する際に再検討する（10 章）。

### 8.3 `GOLD` ドメインの追加

data-contract 7.2 のドメイン割り当て表に、ランナーが使う `GOLD` を追加した。

| ドメイン | 対象 | 所有 | 決めるタスク |
|---|---|---|---|
| `GOLD` | ゴールデンテストのランナーと期待値データ | `tests/golden` | 本書 |

コードの一覧は 6.6 のとおりである。

---

## 9. 将来の系統への適用

### 9.1 分位数（S1）

分位数は一般定義と Excel 互換定義（`PERCENTILE.INC`、`QUARTILE.INC`）で値が変わる
（ADR-006、data-contract 8.3）。本書の書式は次のように使う。

- `conditions.definitionMode` を `general` と `excel` に分けた**別ケース**として持つ（5.2）。
- `excel` 側は `origin.kind = "excel"`、`capturedBy: "human"` で採る（5.3.4）。
- S1-D1 が入力 CSV と `conditions` だけの `pending` ケースを置き、S1-H1 が値を埋める（5.6）。
- `general` 側は `reference-implementation`（R の `quantile(x, p, type = 7)` など）または
  `exact-arithmetic` で採れるため、人間タスクを待たずに置ける。

この分離により、S1-I1 は Excel 実機の採取完了を待たずに一般定義側の実装へ着手できる。

### 9.2 回帰分析（S4）

技術仕様書 20.4 は回帰の必須テスト 13 種を挙げている。
本書の書式のうち変更が要るのは次の 2 点であり、いずれも S4-D1 の範囲とする。

- `input.csv` が複数の説明変数列を持つため、`input.column`（単一列）を
  列の役割の割り当て（`ColumnRole`。data-contract 4.5）へ拡張する。
- 期待値が係数・標準誤差・t 値・R² などのベクトルになるため、`statistic` に
  出力項目のパスを許す。

較正の考え方（5.5.3）はそのまま使える。
むしろ回帰では、QR 分解と正規方程式の差が本書の NumAcc3 / NumAcc4 と同じ形で現れるため、
較正の必要性は S0 より高い。

---

## 10. 未決事項と人間ゲート

| 項目 | 扱い |
|---|---|
| `STAT-SIZE-001` の閾値 30 | 本書が S0 の暫定値として置いた（8.2）。S1-D1 が記述統計 API の拡張時に再検討する |
| 較正を Python の倍精度で行っていること | IEEE 754 binary64 の同一性を前提にしている（5.5.3）。S0-I3 の実測値と食い違った場合は、S0-I3 の値で較正し直し本書を改訂する |
| Excel 互換定義の期待値 | S1-H1 / S4-H1（人間タスク）。本書は受け皿の書式のみを定める（5.3.4、9.1） |
| 回帰の入力書式と期待値のパス表現 | S4-D1（9.2） |
| 生成スクリプトを CI へ載せるか | 現状は載せない（7.4）。期待値データの件数が増え、手動再生成が現実的でなくなった時点で再検討する |

人間ゲート（`docs/HUMAN_GATES.md`）との関係は次のとおりである。

- 本書には HG-1 から HG-7 に該当する判断を含まない。
- ただし S1-H1 と S4-H1 は、AI セッションでは代替できない期待値採取である
  （`docs/design/task-breakdown.md` 14 章）。
  5.3.4 の `capturedBy: "human"` と 5.6 の `pending` は、この境界を機械可読にしたものである。
- `tests/golden/` に取り込んだ外部データは NIST StRD のみであり、米国政府の著作物として
  権利の主張がない。職場由来情報（HG-3）は含まない。

本書は要件とスコープを変更していない。
data-contract に対する差分 3 件は 8 章に記録した。

## 11. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月27日 | 初版。`tests/golden/` の構成、期待値 JSON のスキーマ、出所の 4 系統、実測による許容誤差の較正、`test:numerical` ランナー仕様、S0 の期待値 16 ケース、data-contract への差分 3 件を確定 |
| 0.2-draft | 2026年7月27日 | PR #8 のレビュー指摘 2 件（P2）を反映。5.6 に採取待ちの期待値（`kind: "pending"`）の形を定義し、`status` ごとに `result` / `expectedWarnings` / `resolvedBy` の要否を分けた。あわせて引き渡しの前後を `schema/examples/` の正例として固定し、負例 17 件と併せて `check_schema_examples.py` で回帰試験にした（4.1、5.6）。4.3 に、CSV の列契約を見出し行に対して検査する旨を明記（データ行から見ると 0 行のケースで検査が飛ぶ） |
