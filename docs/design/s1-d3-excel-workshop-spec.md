---
title: "Excel 工房データモデル spec（S1-D3） — QC Compass"
version: "0.2-draft"
date: "2026-07-31"
language: "ja-JP"
status: "living"
---

# Excel 工房データモデル spec（S1-D3）

## 1. 本書の位置づけ

本書は Excel 工房のコンテンツ構造を、原稿を書ける粒度まで固定する設計文書である（Linear DEV-695、`docs/design/task-breakdown.md` 6 章の S1-D3）。

読者は下流の 3 タスクである。
S1-I4（Excel 工房 最小、DEV-702）は 5 章から 8 章の型を実装し、3 章の版切替と 6 章の選択規則を評価器として書く。
S1-I3（教材 4 本、DEV-701）は 4 章の参照方法で教材から Excel 手順へリンクする。
S1-H2（教材レビュー、DEV-703）は 3.6 と 8.5 の未確認項目を実機で確認する。

要件の正典は `docs/project/requirements.md`（7.7、8.1、8.4、9.7、OD-009）、技術構成の正典は `docs/project/technical-spec.md`（6.3 Excel Bridge、7.2、7.5、ADR-006）、データ契約の正典は `docs/design/data-contract.md`（S0-D1、4.2 から 4.5、5.2）である。
Excel 操作の一次情報は基礎資料 `docs/project/reference/qc-excel-analysis-methods.md`（3 章、4 章、31 章）と Microsoft の公式ドキュメントである。
記述が食い違う場合は正典が優先し、本書を直す。
進捗と状態は書かない（正典は Linear。`AGENTS.md`「Linear・ブランチ・PR」）。

S0 は `MethodEntry.excel[]` に「対応バージョンの配列＋手順の文字列配列」を持たせたところまでである。
この形は、指標カルテの脚注として Excel 式を 1 本添えるには足りるが、Excel 工房そのものを画面として組み立てるには足りない。
足りない点を 4.1 に列挙する。

## 2. スコープ

### 2.1 本書で確定する範囲

1. Excel 版の分類方法と、機能の有無で分岐させる構造（3 章、OD-009 の決定案）
2. Excel 工房の項目を独立したコンテンツ種別へ引き上げる判断と ID 体系（4 章）
3. `ExcelSupport` の再定義（5 章）
4. バージョン別代替の表現と、版から方法を選ぶ規則（6 章）
5. 可視セルコピー手順の構造（7 章、FR-EXL-010）
6. COUNT 系の空欄・空文字・文字列数値の差を検証可能な事例として持つ方法（8 章、FR-EXL-007）
7. Excel 分析ツールの扱い（9 章、FR-EXL-011）
8. 追加する品質ゲート 6 件と、既存 3 件（ゲート 2、3、8）の再定義・対象追加（10 章）
9. 既存 `content/methods/*.md` 4 本へ適用した場合の差分（11 章）
10. `content-schema`、`analysis-core`、`data-contract.md`、正典文書への差分（12 章）

### 2.2 本書で確定しない範囲

| 対象 | 置き場 |
|---|---|
| 実際の Excel で式と手順が再現できるかの確認 | S1-H2（HG-2）。本書は構造だけを決める |
| Excel 工房の画面レイアウト、部品の見た目 | S1-I4。本書は表示に必要なデータの有無だけを決める |
| 20 目的以上の「やりたいこと」索引の中身（FR-EXL-001） | S3-D1 の検索設計。本書は `purposes` の器を置く |
| 引数の色そのもの（トークンに対する実際の色） | S6-D1 のデザインシステム。本書はトークン名まで |
| 診断教材 5 種の中身（FR-EXL-009） | S4 以降。本書は 8 章の事例表がその器になることだけを示す |
| Excel 分析ツールの回帰出力表との対応（要件 9.7） | S4-D1。本書は `toolpakPath` と分類だけを置く |
| 数式の構文解析、任意の数式の評価 | 対象外。8.2 の固定された関数だけを評価する |

### 2.3 決定一覧

| ID | 決定 | 節 |
|---|---|---|
| D3-01 | 版名で分岐させず、機能フラグ（`ExcelCapabilityId`）で宣言する。版と機能の対応は 1 つの表に集約する | 3.2 |
| D3-02 | `ExcelRelease` は 2016 / 2019 / 2021 / 2024 / Microsoft 365 の 5 値。永続版を「新しい永続版」の 1 語へ畳まない | 3.3 |
| D3-03 | 対応表の値は `available` / `unavailable` / `unverified` の三値とし、未確認を「使えない」と断定しない | 3.4 |
| D3-04 | 版選択は表示だけを切り替え、数値計算へ影響させない。`DefinitionOptions.excelVersion` は広げない | 3.7 |
| D3-05 | Excel 工房の項目を `ExcelGuideEntry` として独立させ、`content/excel/` と `content/toolpak/` に置く | 4.2 |
| D3-06 | `MethodEntry.excel: ExcelSupport[]` を `excelIds: ExcelGuideId[]` へ置き換える | 4.3 |
| D3-07 | 手順は文字列配列ではなく `ExcelProcedure` とし、キー操作とリボン経路を構造として持つ | 5.3 |
| D3-08 | 引数のラベル付けは文字オフセットではなく、数式内の部分文字列との照合で表す | 5.4 |
| D3-09 | 代替は 1 本の文字列ではなく `ExcelMethod` の配列にし、必要機能は方法ごとに持たせる。`whenMissing` は表示用にとどめる | 5.1、6.1 |
| D3-10 | 版から方法を選ぶのは各方法自身の `requires` だけで決める。`available` を `unverified` より優先し、同状態なら宣言順 | 6.2 |
| D3-11 | 代替が無いことも表示する。無言で空にせず、理由を必須にする | 6.3 |
| D3-12 | キー操作は表示用文字列ではなく修飾キーとキーの組で持つ | 7.2 |
| D3-13 | リボン経路は日本語版 Excel のラベルを正とし、英語ラベルを併記できる形にする | 7.3 |
| D3-14 | 挙動の差は手順ではなく、入力・呼び出し・期待値の 3 点を持つ事例表として持つ。表示する数式は生成し、原稿に書かせない | 8.1、8.2 |
| D3-15 | セルの中身を 7 種の判別可能ユニオンで表し、空欄と空文字とスペースを型で区別する | 8.3 |
| D3-16 | 事例の期待値は出所を必須にする。文献由来と実機確認済みを型で区別する | 8.5 |
| D3-17 | 事例の評価器は `analysis-core` に置き、対応する関数を列挙した固定実装にする | 8.2 |

---

## 3. Excel 版の分類（OD-009 の決定案）

### 3.1 版名で分岐させると原稿が壊れる

S0 の `ExcelSupport.versions` は、その項目が使える版を列挙する形をとっている。
この形は版が 2 つのうちは動くが、永続版を増やした瞬間に破綻する。

理由は 2 つある。

1 つは、原稿の記述量が版の数だけ増えることである。
`AVERAGE` は全版で使えるが、`versions` を列挙する形では 5 版すべてを書く必要がある。
版が 1 つ増えるたびに、既存の全項目へ追記する作業が発生する。

もう 1 つは、版名が分岐の理由を持たないことである。
`FILTER` が Excel 2016 で使えない理由は「2016 だから」ではなく「動的配列関数を持たないから」である。
理由が消えた状態で版名だけが残ると、新しい版が出たときに「この版はどちら側か」を判断する根拠が原稿の中に無い。

### 3.2 機能フラグで宣言する（D3-01）

原稿は版ではなく、必要な機能を宣言する。

```ts
export type ExcelCapabilityId =
  | "dynamic-array"    // FILTER、SORT、SORTBY、UNIQUE、SEQUENCE、RANDARRAY
  | "xlookup"          // XLOOKUP、XMATCH
  | "let"              // LET
  | "lambda"           // LAMBDA と LAMBDA ヘルパー関数
  | "text-join-ifs"    // TEXTJOIN、CONCAT、IFS、SWITCH、MAXIFS、MINIFS
  | "text-array"       // TEXTSPLIT、VSTACK、TAKE、DROP、CHOOSECOLS ほかの文字列・配列関数
  | "analysis-toolpak"; // Excel 分析ツール
```

版と機能の対応表は `content-schema` に 1 つだけ置き、原稿からは参照しない。
対応版の一覧は宣言ではなく、この表からの導出結果として得る（導出関数は 5.1）。

宣言の単位は項目ではなく**方法**である。
`FILTER` を使う既定の方法と、オートフィルタで代替する方法は必要機能が違うため、両者が同じ `requires` を共有できない。
この点は 5.1 と 6.2 で扱う。

`requires` が空配列のときは、対応表を引かずに全版を `available` とする。
空配列は「制約なし」を表す正当な値であり、記入漏れではない。
記入漏れはキーの欠落として Zod が弾く（`aliases` と同じ扱い。data-contract 4.3）。

### 3.3 扱う版（D3-02）

```ts
export type ExcelRelease =
  | "excel-2016"
  | "excel-2019"
  | "excel-2021"
  | "excel-2024"
  | "microsoft-365";
```

要件 FR-EXL-002 は選択肢を「2016、新しい永続版、Microsoft 365」の 3 分類で書いている。
本書はこれを 5 値へ具体化する。
「新しい永続版」を 1 つに畳むと、動的配列関数の有無がその 1 語の内側で割れるためである。
2019 と 2021 を同じ選択肢へ入れると、`FILTER` について「使える」とも「使えない」とも答えられない選択肢ができあがる。

畳まないことによる原稿の追加コストはない。
原稿が書くのは機能フラグであり、版の数はコンテンツ側の記述量に影響しないためである（3.2）。

### 3.4 対応表は三値にする（D3-03）

対応表の各セルは 3 つの状態を取る。

```ts
export type ExcelAvailability = "available" | "unavailable" | "unverified";

export const EXCEL_CAPABILITY_MATRIX: Record<
  ExcelCapabilityId,
  Record<ExcelRelease, ExcelAvailability>
>;
```

`unverified` を置く理由は、本プロジェクトが版ごとの機能一覧を実機でも一次資料でも確認しきれていないからである。
確認していない状態を `unavailable` へ倒すと、利用者には「この版では使えません」と読める。
これは要件 8.3 の断定語の扱い、および HG-2 の「AI が統計的・事実的な断定を確定させない」に反する。

UI は 3 つの状態を別の文言で出す。

| 状態 | 表示 |
|---|---|
| `available` | この版で使える |
| `unavailable` | この版では使えないため代替を示す（6 章） |
| `unverified` | この版では未確認。既定の方法を出しつつ、確認できていない旨を併記する |

### 3.5 対応表の読み取り規約

セルの値は、Microsoft の関数リファレンス（support.microsoft.com）の「Applies To」欄と本文から決める。
ただし **「Applies To」欄をそのまま可否として読まない**。
同欄は「この記事がどの製品向けに保守されているか」を表しており、機能の可否と一致しない例が両方向に存在する。

- `XLOOKUP` のページは Applies To に Excel 2016 と Excel 2019 を挙げているが、本文に「XLOOKUP is not available in Excel 2016 and Excel 2019」と明記している。掲載されていても使えない。
- 「Load the Analysis ToolPak in Excel」のページは Applies To に 2016 と 2019 を挙げていないが、分析ツールはそれ以前から存在する。掲載がないことは使えないことを意味しない。

そこで次の規約で読む。

| 一次資料の状態 | セルの値 |
|---|---|
| Applies To に当該版があり、本文がその版を否定していない | `available` |
| 本文がその版で使えないと明記している | `unavailable` |
| 上記のいずれでもない（掲載がなく、本文の明記もない） | `unverified` |

3 つ目を `unavailable` へ倒さないことが、この規約の要点である。
掲載漏れと未提供を区別できない以上、区別できていないことをそのまま値にする。

### 3.6 版と機能の対応（現時点の値）

3.5 の規約で読んだ結果を次のとおりとする。

| 機能 | 2016 | 2019 | 2021 | 2024 | 365 |
|---|---|---|---|---|---|
| `dynamic-array` | `unavailable` | `unverified` | `available` | `available` | `available` |
| `xlookup` | `unavailable` | `unavailable` | `available` | `available` | `available` |
| `let` | `unavailable` | `unverified` | `available` | `available` | `available` |
| `lambda` | `unavailable` | `unverified` | `unverified` | `available` | `available` |
| `text-join-ifs` | `unavailable` | `available` | `available` | `available` | `available` |
| `text-array` | `unverified` | `unverified` | `unverified` | `available` | `available` |
| `analysis-toolpak` | `unverified` | `unverified` | `available` | `available` | `available` |

出典は次のとおりである。
いずれも代表関数 1 つのページを機能グループ全体の根拠として使う。

| 機能 | 代表関数・ページ | Applies To | 本文の明記 |
|---|---|---|---|
| `dynamic-array` | FILTER 関数 | 365 / 2024 / 2021 | — |
| `xlookup` | XLOOKUP 関数 | 365 / 2024 / 2021 / 2019 / 2016 | 「XLOOKUP is not available in Excel 2016 and Excel 2019」 |
| `let` | LET 関数 | 365 / 2024 / 2021 | — |
| `lambda` | LAMBDA 関数 | 365 / 2024 | — |
| `text-join-ifs` | TEXTJOIN 関数 | 365 / 2024 / 2021 / 2019 | 「available on Windows or Mac if you have Office 2019, or if you have a Microsoft 365 subscription」 |
| `text-array` | TEXTSPLIT 関数 | 365 / 2024 | — |
| `analysis-toolpak` | Load the Analysis ToolPak in Excel | 365 / 2024 / 2021 | — |

2016 の `dynamic-array` / `let` / `lambda` を `unavailable` にしたのは、Applies To の欠落ではなく基礎資料 3 章による。
同章は `FILTER`、`SORT`、`UNIQUE`、`LET`、`LAMBDA` を Excel 2016 では「原則として使用できません」と書き、代替として使う関数群を列挙している。
`text-join-ifs` の 2016 が `unavailable` なのは、TEXTJOIN ページの本文が下限を 2019 と明記しているためである。

残る `unverified` は 6 セルで、いずれも「掲載がなく、本文の明記もない」ものである。
2019 の `dynamic-array` / `let` / `lambda`、2021 の `lambda`、2016 と 2019 の `text-array`、2016 と 2019 の `analysis-toolpak` がこれにあたる。
これらは S1-H1（DEV-697）の採取項目へ送る（13.2）。
セルの値はデータであり、埋まってもコードは変わらない。

出典の URL は次のとおりで、S1-I4 が `ExcelGuideEntry.references` へ写す。

- FILTER: `https://support.microsoft.com/office/filter-function-f4f7cb66-82eb-4767-8f7c-4877ad80c759`
- XLOOKUP: `https://support.microsoft.com/office/xlookup-function-b7fd680e-6d10-43e6-84f9-88eae8bf5929`
- LET: `https://support.microsoft.com/office/let-function-34842dd8-b92b-4d3f-b325-b8b8f9908999`
- LAMBDA: `https://support.microsoft.com/office/lambda-function-bd212d27-1cd1-4321-a34a-ccbf254b8b67`
- TEXTJOIN: `https://support.microsoft.com/office/textjoin-function-357b449a-ec91-49d0-80c3-0e8fc845691c`
- TEXTSPLIT: `https://support.microsoft.com/office/textsplit-function-b1ca414e-4c21-4ca0-b1b7-bdecace8a6e7`
- 分析ツール: `https://support.microsoft.com/office/load-the-analysis-toolpak-in-excel-6a63e598-cd6d-42e3-9317-6b40ba1a66b4`

これらは `references[].url` に入る値であり、実行時に取得しない。
参考資料の URL を本文用モジュールへ残さない規約（`content/README.md`）に従い、専用モジュールへ集約する。

代表関数 1 つでグループ全体を代表させる扱いには、グループ内で提供時期が割れていた場合に取りこぼす危険がある。
`text-join-ifs` の 6 関数（TEXTJOIN、CONCAT、IFS、SWITCH、MAXIFS、MINIFS）はいずれも 2019 世代とされるが、本書が確認したのは TEXTJOIN の 1 ページだけである。
グループの分割が要ると分かった時点で、`ExcelCapabilityId` を分ける（14 章）。

### 3.7 版選択は数値計算へ影響させない（D3-04）

`analysis-core` の `ExcelVersion`（`excel-2016` / `microsoft-365`）と、本書の `ExcelRelease` は別の軸である。
前者は「どの Excel から採った期待値と突き合わせるか」を記録する軸であり、ゴールデンテストの期待値集合と 1 対 1 に対応する（data-contract 8.4）。
後者は「利用者がどの版を使っているか」であり、表示する式と手順を選ぶための軸である。

`ExcelVersion` は広げない。
広げると期待値の組が版の数だけ増えるが、MVP が扱う統計関数（`AVERAGE`、`MEDIAN`、`STDEV.S`、`STDEV.P`、`PERCENTILE.INC`、`QUARTILE.INC`）に版差があるという根拠はまだない。
版差の有無そのものが S1-H1 の採取項目である（`docs/design/s1-d1-descriptive-api-spec.md` 11.2 の 4）。

したがって S1 では、Excel 工房の版選択は教材の `metrics[].definition` を上書きしない。
版を変えると表示中の統計量が動く挙動を、版差が実在すると確認する前に作ると、利用者はその変化を Excel の仕様差だと読む。
実在しない差を教材が教えることになる。

S1-H1 が版差を検出した統計量が出た時点で、その統計量に限って上書きの経路を作る。
検出されなかった場合は、`ExcelRelease` から `ExcelVersion` への写像そのものが不要になる。

### 3.8 UI に出す選択肢（D3-02 の帰結）

選択肢に出す版を、対応表の列だけで決めない。
決めるのは次の条件とする。

> **収録済みの全項目について、その版で表示する方法が `unverified` に触れずに決まる版**を選択肢に出す。

「`unverified` に触れずに決まる」とは、6.2 の選択規則を当該版で走らせたとき、どの項目でも 4 番（未確認を併記して primary を出す）に落ちないことをいう。
判定はコンテンツから導出し、`supportedReleases` と同じ表を引く。

この形にしたのは、選択肢の条件と実際の表示を一致させるためである。
列に `unverified` が 1 つでもあれば版を出さない形にすると、その機能を誰も使っていなくても版が消える。
逆に版を無条件に出すと、未確認の primary を「この版で使える」と表示する経路が残る。
条件を「実際に表示するものが確定しているか」に置けば、どちらも起きない。

S1 に収録する 6 項目（13.1 の 2）はいずれも `requires` が空である。
`AVERAGE`、`MEDIAN`、`STDEV.S`、`QUARTILE.INC`、可視セルコピー、COUNT 系はどれも版に依存する機能を使わない。
したがって S1 時点では 5 版すべてが条件を満たし、選択肢に出る。
`requires` が空の項目について「この版で使える」と表示することは、対応表を引かずに決まる（3.2）ため、未確認の主張にならない。

FR-EXL-002 の受入条件（2016、新しい永続版、Microsoft 365 の切替）は S1 で満たす。

既定は `excel-2016` とする。
2016 で動く式は他の版でも動くためである。
逆向きの既定は、2016 利用者に使えない式を最初に見せる。

コンテンツが `requires` を持つ項目を追加した時点で、条件を満たさない版は自動的に選択肢から外れる。
たとえば `FILTER` を使う項目を入れると、`dynamic-array` が `unverified` の 2019 が外れる。
外れた版は、対応表のセルが埋まれば戻る。
どちらもデータの変更だけで起き、コード変更を伴わない。

版の選択は永続設定に置く（`docs/design/s0-d2-runtime-foundation-spec.md` 10.1 のバケツ 5、IndexedDB の `settings`）。
URL には載せない。

### 3.9 オーナー承認欄

本章の決定案は、次の承認をもって OD-009 を消化した。

| 項目 | 内容 |
|---|---|
| 対象 | 3.1 から 3.8 の決定案（D3-01、D3-02、D3-03、D3-04） |
| 承認者 | オーナー |
| 承認日 | 2026年8月2日 |
| 判定 | 条件付き承認 |
| 条件、指摘 | 次の 1 件を条件とする。反映済み |

判断を仰いだ 3 点への回答は次のとおりである。

| # | 判断事項 | 回答 |
|---|---|---|
| 1 | 永続版を 5 値へ細分すること（3.3） | 承認。原稿が書くのは機能フラグであり、版を増やしても原稿の記述量は増えない（3.2）。3 分類へ畳むと 2019 と 2021 で `dynamic-array` の可否が割れ、どちらとも答えられない選択肢ができる。ただし承認の範囲は**実装粒度を 5 値にすること**に限る。要件 FR-EXL-002 の本文は 3 分類のまま残し、要件文言の書き換えは要件変更として別に扱う |
| 2 | 未確認を `unverified` として利用者に見せること（3.4） | 承認。要件 8.3 の断定語の扱いと HG-2 に整合する。なお 3.8 の選択肢条件と、S1 収録 6 項目の `requires` がすべて空であることから、**S1 では利用者に「未確認」が出る経路がない**。この決定が効くのは版依存の項目を収録する S2 以降である。「未確認」の文面そのものは S1-I4 の原稿として S1-H2（DEV-703、HG-2）で別に見る |
| 3 | 機能グループを代表関数 1 つのページで代表させること（3.6 末尾） | 条件付きで承認。下記の条件 1 を満たすこと |

条件は次の 1 件である。

| # | 条件 | 反映先 |
|---|---|---|
| 1 | `text-join-ifs` グループの分割要否を、S1-H1（DEV-697）の採取項目として明示的に立てる。同グループは TEXTJOIN 1 ページの本文だけを根拠に 6 関数すべての 2016 を `unavailable` にしており、グループ内で提供時期が割れていた場合の誤りは「実際は使えるのに使えないと言う」向きになる。これは 3.4 が三値で避けた断定側の誤りと同じ向きであり、採取待ちとして明示しないと埋まらない | 13.2 の採取項目 13、14 章 |

グループを最初から関数単位へ細分する案は採らない。
対応表が数十セルへ膨らみ、その大半が `unverified` になるだけで、S1 の表示は変わらないためである。

承認を受けて、実装（S1-I4）とは切り離した docs 専用 PR で次を行う。
OD-008 の反映と束ね方を揃え、実装の進行状況に消化を依存させないためである。

1. `docs/project/requirements.md` 17 章の OD-009 の行を決定済みへ更新し、決定の参照先として本章を書く（同表は OD-001 と同じく決定済みの行を残す形をとる）。
2. `docs/design/task-breakdown.md` 16 章の OD-009 の行を消化済みへ更新する。

---

## 4. Excel 工房の項目を独立させる

### 4.1 いまの構造で足りない点

`MethodEntry.excel[]` に埋め込む形では、次の 6 つが表現できない。

| 要件 | 足りない点 |
|---|---|
| FR-EXL-001 「やりたいこと」から関数を探せる | 項目が指標カルテの内側にあり、独立した検索対象にならない |
| FR-EXL-003 対応しない関数に代替を表示 | `fallback` が 1 本の文字列であり、どの機能が無いときの代替かを持たない |
| FR-EXL-004 引数を色とラベルで対応表示 | 数式が 1 本の文字列であり、引数の区切りを持たない |
| FR-EXL-006 サンプル表と計算結果を連動 | 参照するサンプルデータを持たない |
| FR-EXL-007 空欄・空文字・文字列数値の区別 | 挙動の差を書く場所が `caveats` の散文しかなく、検証できない |
| FR-EXL-010 可視セルコピー手順 | 手順が文字列配列であり、ショートカットとメニュー経路を区別できない |

加えて、同じ関数が複数のカルテに現れると実体が重複する。
`AVERAGE` は平均、±nσ、歩留まりのいずれのカルテにも現れる。
埋め込みのままでは同じ手順を 3 か所に書くことになり、片方だけ直した原稿が生まれる。
これは S1-D2 が `risks` を教材へ複製しないと決めたのと同じ理由である（`docs/design/s1-d2-lesson-template-spec.md` 3.3）。

### 4.2 `ExcelGuideEntry` を新設する（D3-05）

Excel 工房の項目を、`MethodEntry` / `InteractiveLesson` と並ぶ 3 つ目のコンテンツ種別にする。

```ts
export type ExcelGuideKind = "function" | "operation" | "toolpak";

export interface ExcelGuideEntry {
  schemaVersion: "0";
  id: ExcelGuideId;
  kind: ExcelGuideKind;
  category: ContentCategory;      // 実質 "excel-workshop"

  name: string;                   // 正式名。"AVERAGE 関数"、"可視セルのみのコピー"
  funTitle?: string;
  subtitle: string;
  humorLevel: HumorLevel;

  aliases: string[];
  searchTerms: string[];
  summary: string;
  purposes: string[];             // FR-EXL-001 の「やりたいこと」。1 件以上

  support: ExcelSupport;          // 5 章
  behaviors: ExcelBehaviorCase[]; // 8 章。0 件可
  sampleDatasetId?: DatasetId;    // FR-EXL-006 の連動表
  methodIds: MethodId[];          // 逆参照。0 件可
  caveats: string[];              // 読み違えやすい項目。1 件以上
  references: ReferenceEntry[];   // 1 件以上

  accessibilitySummary: string;
  difficulty: 1 | 2 | 3 | 4;
  estimatedMinutes: number;
  contentVersion: string;
}
```

`kind` の意味は次のとおりである。

| `kind` | 対象 | 置き場 | ID 接頭辞 |
|---|---|---|---|
| `function` | ワークシート関数（`AVERAGE`、`COUNTIFS` ほか） | `content/excel/` | `excel:` |
| `operation` | 関数を使わない操作（可視セルコピー、オートフィルタ、条件付き書式） | `content/excel/` | `excel:` |
| `toolpak` | Excel 分析ツールの各機能 | `content/toolpak/` | `toolpak:` |

`category` は `excel-workshop` を想定する。
ネタ濃度の上限下限は既存の表（data-contract 3.2、`validation.ts` の `humorBounds`）の `excel-workshop` 行がそのまま適用され、2 以上 3 以下になる。

`caveats` と `references` を 1 件以上必須にしたのは、要件 9.7 が「Excel 側の制約」と「読み違えやすい項目」を対応付け必須の項目に挙げており、また品質ゲート 6（参考資料未登録）が全公開項目に適用されるためである。

### 4.3 `MethodEntry.excel` を参照へ置き換える（D3-06）

```ts
export interface MethodEntry {
  // ...
  excelIds: ExcelGuideId[];   // 旧 excel: ExcelSupport[]
  // ...
}
```

要件 8.1 の必須項目の対応表（data-contract 4.3）を次のように改める。

| 要件 8.1 の項目 | 旧 | 新 |
|---|---|---|
| Excel での方法 | `excel[].steps` | `excelIds` が指す `ExcelGuideEntry.support.primary` |
| 対応 Excel バージョン | `excel[].versions` | `excelIds` が指す `ExcelGuideEntry` の `supportedReleases`（5.1）からの導出 |

要件そのものは変えていない。
カルテが Excel での方法と対応バージョンを表示する義務は残り、その値の供給元が実体から参照に変わるだけである。

`InteractiveLesson.excelLinks[].excelId` は変更しない。
参照先が `MethodEntry` の内側から独立した実体へ移るだけで、ID の値も書式も変わらない。

### 4.4 ID とファイル名

```ts
export type ExcelGuideId = `excel:${string}` | `toolpak:${string}`;
```

`contentIdPattern`（`schema.ts`）は既に `excel` と `toolpak` の接頭辞を許している。
新しい接頭辞の追加は不要である。

品質ゲート 8（同じ ID の重複）はファイル名の slug と ID の一致を検査している。
`excel:visible-cells-copy` は `content/excel/visible-cells-copy.md` に置く。
`kind` と接頭辞の対応（4.2 の表）が崩れていないことは新しいゲートで検査する（10 章の `CONTENT-EXCEL-006`）。

`content/known-ids.yml` は変更しない。
Excel 工房の項目は実体の Markdown から解決するため、登録できる接頭辞（`case:` / `dataset:` / `recipe:`）に加える必要がない。

---

## 5. `ExcelSupport` の再定義

### 5.1 全体

```ts
export interface ExcelSupport {
  primary: ExcelMethod;            // 既定の方法
  fallbacks: ExcelFallback[];      // 空配列可。6 章
  noFallbackReason?: string;       // 代替を用意しない理由。6.3
  toolpakPath?: string[];          // 分析ツールのメニュー経路。9 章
}

export interface ExcelMethod {
  id: string;
  label: string;
  requires: ExcelCapabilityId[];   // この方法自身が必要とする機能。空配列可
  formula?: ExcelFormula;          // 5.4
  procedures: ExcelProcedure[];    // 5.3。空配列可
  resultCheck: string;             // 結果が正しいことの確かめ方
}
```

`requires` は `ExcelSupport` ではなく `ExcelMethod` が持つ。
項目全体が 1 つの必要機能を持つのではなく、**方法ごとに必要機能が違う**ためである。
代替は元の方法より必要機能が少ないから代替たりうるのであって、必要機能を持たないわけではない（6.1）。

項目の対応版は、方法ごとの `requires` から導出する。

```ts
// 方法 1 つが、ある版で使えるかどうか
export function methodAvailability(
  method: ExcelMethod,
  release: ExcelRelease,
): ExcelAvailability;   // requires のいずれかが unavailable なら unavailable、
                        // 1 つでも unverified なら unverified、すべて available なら available

// 項目全体。primary と全 fallback のうち最良の状態を版ごとに集めたもの
export function supportedReleases(
  support: ExcelSupport,
): { available: ExcelRelease[]; unverified: ExcelRelease[]; unavailable: ExcelRelease[] };
```

`requires` が空配列のときは、対応表を引かずに `available` とする（3.2）。

`primary` と `fallbacks` が同じ `ExcelMethod` を使うのは、代替が「劣った説明」ではなく同格の方法だからである。
2016 利用者にとって、オートフィルタと可視セルコピーは代替ではなく本手順である。

`resultCheck` を必須にした理由は基礎資料 4.5 にある。
可視セルコピーの注意点として「コピー後に行数が想定どおりか確認する」が挙げられており、手順は実行しただけでは完了しない。
確かめ方を任意項目にすると、原稿は手順だけを書いて終わる。

### 5.2 `ExcelMethod` は式と手順の両方を持てる

`formula` と `procedures` はどちらも省略可能だが、両方が空になることは許さない（10 章の `CONTENT-EXCEL-001`）。

| 項目の例 | `formula` | `procedures` |
|---|---|---|
| `AVERAGE` | あり | なし |
| 可視セルのみのコピー | なし | あり（2 経路） |
| フィルタ後の件数 | あり（`SUBTOTAL`） | あり（オートフィルタの適用） |

### 5.3 手順 `ExcelProcedure`（D3-07）

```ts
export type ExcelProcedureRoute = "shortcut" | "ribbon" | "dialog" | "toolpak";

export interface ExcelProcedure {
  id: string;
  route: ExcelProcedureRoute;
  label: string;
  steps: ExcelStep[];              // 1 件以上
}

export interface ExcelStep {
  text: string;                    // 何をするか
  keys?: ExcelKeyStroke[];         // キー操作
  uiPath?: ExcelUiPath;            // リボン・ダイアログの経路
}
```

`route` を持たせたのは FR-EXL-010 のためである。
同要件は可視セルコピーについて「ショートカットとメニュー手順を表示する」を受入条件にしており、2 つの経路が揃っていることを検査できる形が要る。
文字列配列のままでは、手順が 1 つしかないのか 2 経路あるのかを機械的に判定できない。

### 5.4 数式 `ExcelFormula` と引数ラベル（D3-08）

```ts
export interface ExcelFormula {
  text: string;                    // "=AVERAGE(A2:A8)"
  copyText?: string;               // 省略時は text をそのままコピーする
  arguments: ExcelArgumentLabel[]; // 0 件可
  localeNote?: string;             // 引数区切りなど、日本語版で異なる点
}

export interface ExcelArgumentLabel {
  id: string;
  match: string;                   // text 内の部分文字列。"A2:A8"
  occurrence?: number;             // 1 始まり。省略時は 1
  role: string;                    // "対象範囲"
  description: string;
  colorToken: ExcelArgumentColorToken;
}

export type ExcelArgumentColorToken = "arg-1" | "arg-2" | "arg-3" | "arg-4";
```

引数の位置を文字オフセットで持たない理由は、原稿の編集に弱いためである。
`=AVERAGE(A2:A8)` を `=AVERAGE($A$2:$A$8)` へ直した瞬間に、後続の全オフセットがずれる。
ずれても Zod は通るため、検査で捕まえられない。
部分文字列との照合なら、一致しなくなった時点でゲートが落ちる（10 章の `CONTENT-EXCEL-003`）。
実際の開始位置と終了位置は、ビルド時に `match` と `occurrence` から求める。

色は原稿が決めない。
`colorToken` はデザイントークンの名前であり、実際の色は S6-D1 のデザインシステムが与える。
FR-EXL-004 が「色とラベルで対応表示する」と書いているとおり、色は単独の手掛かりにならない（技術仕様書 11.5、S1-D4 8.5 の「色だけに依存しない」）。
`role` は色と併記する短いラベルであり、色を認識できない環境でも対応が取れる。

`copyText` を分けたのは、表示上は改行やスペースを入れた式を、コピーでは 1 行の式として渡したい場合があるためである。

### 5.5 数式コピーと書き出しのサニタイズは別経路にする

FR-EXL-005 の数式コピーは、`=` で始まる文字列をクリップボードへ意図的に渡す機能である。
FR-SAV-004 の CSV / TSV 書き出しは、`=` で始まるセル値を表計算ソフトが数式として解釈する経路（CSV 数式インジェクション）を塞ぐ必要がある。

この 2 つを同じサニタイズ関数に通してはならない。
書き出し側の防御を数式コピーへ適用すると、コピーした式が Excel で文字列になり、機能そのものが壊れる。
逆向きに揃えると書き出しに穴が空く。

S1-I4 は数式コピーを専用の関数として実装し、書き出し側のサニタイズを共用しない。
両者を同じユーティリティに置かないことを実装の受入条件に含める（13.1）。

---

## 6. バージョン別代替

### 6.1 代替は配列にする（D3-09）

```ts
export interface ExcelFallback {
  id: string;
  method: ExcelMethod;             // 自身の requires を持つ（5.1）
  whenMissing: ExcelCapabilityId[]; // 表示用。この代替が回避する機能
  differenceNote: string;          // 既定の方法との違い
}
```

`whenMissing` は**選択には使わない**。
選択は `method.requires` だけで決まる（6.2）。
`whenMissing` は「この版では動的配列関数が使えないため、こちらを出しています」と説明するための表示用の情報であり、選択の根拠ではない。

両者を分けたのは、`whenMissing` で選ぶと選んだ方法がその版で動く保証がないためである。
`FILTER` と `LET` の両方を使う項目で、`dynamic-array` 用として書いた代替が `LET` を使っていることがある。
`whenMissing` が `dynamic-array` に一致するというだけで選ぶと、`LET` も無い版にその代替を出してしまう。
選択を `method.requires` に寄せれば、選んだ方法は定義上その版で動く。

`whenMissing` が表示用でも正しさの検査は要る。
`whenMissing` の各要素は、`primary.requires` に含まれ、かつ `method.requires` に含まれない機能でなければならない。
この 2 条件は、その代替が実際にその機能への依存を外していることを意味する。
ゲートで検査する（10 章の `CONTENT-EXCEL-002`）。

`differenceNote` を必須にしたのは、代替がたいてい等価でないためである。
オートフィルタと可視セルコピーは `FILTER` と違って結果が自動更新されない。
この差を書かせないと、原稿は「2016 ではこうしてください」だけを書き、利用者は元データを直したあとの再実行を忘れる。

### 6.2 版から方法を選ぶ規則（D3-10）

利用者が選んだ版を R とし、候補を次の順に並べる。

```
candidates = [primary, ...fallbacks.map(f => f.method)]   // fallbacks の宣言順
```

各候補について `methodAvailability(method, R)`（5.1）を求め、次の順に選ぶ。

1. `available` の候補があれば、その先頭を出す。primary 以外を選んだ場合は、その `whenMissing` と `differenceNote` を併記する。
2. `available` が無く `unverified` の候補があれば、その先頭を出し、「この版では未確認」を併記する。どの機能が未確認かを機能の名前で示す。
3. すべての候補が `unavailable` なら、方法を出さずに `noFallbackReason` を出す（6.3）。
4. いずれの場合も、その版で何が起きているか（どの機能が無い、または未確認か）を機能の名前で示す。

`available` を `unverified` より優先するのは、確認済みの方法があるならそれを出すべきだからである。
宣言順を二次の優先順として使うのは、同じ状態の候補が複数あるときに、どれを先に見せるかを決める根拠が原稿の並び順以外にないためである。
順序に意味があることは原稿を書く側にも伝わる必要があるため、`content/README.md` の執筆ルールへ 1 行加える（12.5）。

規則 2 と 4 は要件 8.3 の「断定語を慎重に使う」に対応する。
「使えません」だけを出すと、利用者は自分の Excel の設定を疑う。
「動的配列関数を持たない版のため」まで書けば、何を調べればよいかが分かる。

この規則には、`whenMissing` で選んでいたときの不整合が構造的に起きない。
選ばれた方法は `methodAvailability` が `available` または `unverified` を返したものであり、`unavailable` の機能を要求する方法が選ばれる経路がない。

### 6.3 代替が無いことも表示する（D3-11）

6.2 の規則 3（すべての候補が `unavailable`）に落ちる版があっても、画面は空にならない。
`noFallbackReason` に次のどちらかを書かせる。

- 代替そのものが存在しない（例: その版に同等の機能がない）
- 代替は存在するが本プロジェクトの収録範囲外である（例: マクロを使う方法。要件 16 章の対象外事項）

必須になる条件は「`fallbacks` が空かどうか」ではなく、**規則 3 に落ちる版が実在するかどうか**とする。
`fallbacks` があっても、その代替自身の `requires` のせいでどの候補も使えない版が残ることがあるためである（6.1）。
検査は版を全走査して行う（10 章の `CONTENT-EXCEL-002`）。

FR-EXL-003 は「対応しない関数には代替方法を表示する」を Must の受入条件にしており、代替の欠落を原稿の書き忘れとして放置できない。

---

## 7. 可視セルコピー（FR-EXL-010）

### 7.1 2 経路を必ず持つ

`kind` が `operation` の項目は、`route` が `shortcut` の手順と `ribbon` の手順を 1 件以上ずつ持つ。
これはゲートで検査する（10 章の `CONTENT-EXCEL-004`）。

基礎資料 4.2 と 4.3 が、同じ操作をショートカットとメニューの 2 通りで書いている。
現場ではショートカットが使えない環境（キーボード配列、リモートデスクトップ経由）があり、どちらか一方では手順として成立しない。

### 7.2 キー操作の表記（D3-12）

```ts
export type ExcelModifierKey = "ctrl" | "alt" | "shift" | "win";

export interface ExcelKeyStroke {
  modifiers: ExcelModifierKey[];   // 空配列可
  key: string;                     // "C"、";"、"F5"
  readingLabel?: string;           // 読み上げ用。省略時は key をそのまま読む
}
```

`"Alt + ;"` のような表示用文字列で持たない理由は 2 つある。

1 つは読み上げである。
`;` を含む文字列をそのまま読み上げると、環境によっては記号が読み飛ばされ、`Alt` だけが伝わる。
`readingLabel` に「セミコロン」を置けば、表示は記号のまま、読み上げは語で出せる。

もう 1 つは表示部品である。
`kbd` 要素へ 1 キーずつ分けて入れるには、分解済みの構造が要る。
文字列を画面側で分割すると、`+` を含むキー（テンキーの `+`）で壊れる。

### 7.3 リボン経路の表記（D3-13）

```ts
export interface ExcelUiPath {
  labels: string[];                // ["ホーム", "検索と選択", "条件を選択してジャンプ", "可視セル"]
  englishLabels?: string[];        // 同じ長さ。英語版 Excel のラベル
}
```

日本語版のラベルを正とする。
要件 4 章が日本語 OS・日本語 Excel を主対象と定めており、画面に出すのは日本語ラベルである。

`englishLabels` を任意で持てるようにしたのは、検索と将来の多言語化のためである。
現場では英語版 Excel のスクリーンショットを参照することがあり、対応が付くと調べやすい。
両方を書く場合は長さを揃える（10 章の `CONTENT-EXCEL-004`）。

### 7.4 `excel:visible-cells-copy` の内容

S1-I4 が書く原稿の骨格を示す。
本書は構造を確定するもので、原稿の文面は S1-I4 が書き、S1-H2 が確認する。

| 項目 | 値 |
|---|---|
| `id` | `excel:visible-cells-copy` |
| `kind` | `operation` |
| `purposes` | 「フィルタ後の表示行だけを別シートへ移したい」ほか。基礎資料 4.4 の 5 例 |
| `support.primary.requires` | `[]`（版に依存する機能を使わない） |
| `support.primary.procedures[0]` | `route: "shortcut"`。基礎資料 4.2 の 5 手順。`Alt + ;` → `Ctrl + C` → `Ctrl + V` |
| `support.primary.procedures[1]` | `route: "ribbon"`。基礎資料 4.3 の 6 手順 |
| `support.primary.resultCheck` | 貼り付け後の行数がフィルタ後の件数と一致すること |
| `caveats` | 基礎資料 4.5 の 4 点（見出し行、結合セル、行数確認、フィルタ条件の記録） |

基礎資料 4.5 の最後の一文（何を除き何を残したかも分析結果の一部である）は `caveats` ではなく本文へ置く。
これは操作上の注意ではなく、分析の姿勢に関する記述であり、トーン方針の対象になる。

---

## 8. 挙動の差を検証可能にする（FR-EXL-007）

### 8.1 事例表として持つ（D3-14）

COUNT 系の空欄と空文字の差は、手順でも注意書きでもない。
「この入力にこの数式を当てるとこの値になる」という、確かめられる事実である。

散文の `caveats` に書くと、正しさを検査できない。
入力・呼び出し・期待値の 3 点を持たせれば、同じ 3 点をゴールデンテストの入力にできる。
表示する数式はこの 3 点から生成する（8.2）ため、原稿には持たせない。

```ts
export interface ExcelBehaviorCase {
  id: string;
  label: string;
  call: ExcelBehaviorCall;         // 評価する対象。8.2
  anchor: string;                  // range の先頭セル。"A1"
  range: ExcelCellValue[];         // anchor から下方向の中身。8.3
  expected: ExcelBehaviorResult;
  reading: string;                 // 読み違えやすい点
  evidence: ExcelEvidence;         // 8.5
}

export type ExcelBehaviorResult =
  | { kind: "number"; value: number }
  | { kind: "text"; value: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "error"; value: ExcelErrorValue };

export type ExcelErrorValue =
  | "#N/A" | "#DIV/0!" | "#VALUE!" | "#REF!" | "#NAME?" | "#NUM!" | "#NULL!";
```

### 8.2 評価器は固定実装にする（D3-17）

FR-EXL-006 は、サンプル表のセル値を変えると結果が更新されることを受入条件にしている。
そのためには `formula` を評価する必要があるが、任意の数式を解釈してはならない。
技術仕様書 7.1 は「実行時に任意コードを評価しない」と定めており、教材データからの任意コード実行は `AGENTS.md`「実装上の不変条件」 の禁止事項である。

S1 が評価する関数を次の 7 つに固定する。

`COUNT` / `COUNTA` / `COUNTBLANK` / `COUNTIF` / `SUM` / `AVERAGE` / `ISBLANK`

数式は構文解析しない。
`ExcelBehaviorCase` は関数名と引数を `call` として構造で持つ。

**表示する数式の文字列は原稿に書かせない。** `call` と `anchor` と `range.length` から生成する。

```ts
export function formatBehaviorFormula(c: ExcelBehaviorCase): string;
// { fn: "COUNT" }, anchor "A1", range 7 件      → "=COUNT(A1:A7)"
// { fn: "COUNTIF", criteria: ">=10" }           → "=COUNTIF(A1:A7,\">=10\")"
// { fn: "ISBLANK", index: 5 }                   → "=ISBLANK(A6)"
// { fn: "sum-of-cases", caseIds: ["a","b"] }    → 参照先 2 件の生成結果を "+" で連結
```

表示式を持たせない理由は、二重表現が食い違うと教材が壊れるためである。
表示を `=COUNT(A1:A7)`、`call.fn` を `COUNTA`、`expected` を 6 と書いた原稿は、評価器のゴールデンテストを通る。
`expected` は `call` に対する期待値であって、表示式に対する期待値ではないからである。
それでも画面には「式は `COUNT`、結果は 6」という誤りが出る。
ゲートで両者の一致を検査する案もあるが、検査できるのは結局「生成した文字列と一致するか」であり、それなら生成した文字列をそのまま使えばよい。

生成した文字列は表示にもコピーにも使う。
原稿が書くのは `call`、`anchor`、`range`、`expected` の 4 つだけになる。

```ts
export type ExcelBehaviorCall =
  | { fn: "COUNT" | "COUNTA" | "COUNTBLANK" | "SUM" | "AVERAGE" }
  | { fn: "COUNTIF"; criteria: string }
  | { fn: "ISBLANK"; index: number }        // range 内の 0 始まり位置
  | { fn: "sum-of-cases"; caseIds: string[] }; // 同じ項目内の他の事例の和
```

`sum-of-cases` だけが Excel の関数名ではない。
8.4 の事例 4 のように、2 つの関数の結果を足した式を扱うために置く。
入れ子の式を一般に表せるようにはしない。
一般化した時点で、それは構文解析を持たない数式エンジンになり、この節の前提が崩れる。
参照先の事例は同じ `ExcelGuideEntry` の中に限り、循環参照はゲートで落とす（`CONTENT-EXCEL-005` と同じ検査の中で見る）。

評価器は `packages/analysis-core` の `excel-semantics` モジュールに置く。
React にも DOM にも依存しない純粋計算であり、`pnpm test:numerical` の対象にできる。
`apps/web` に置くと、教材が主張する挙動をゴールデンテストで守れない。

関数を増やす場合は、この列挙を増やす。
数式パーサを入れる判断は S4 以降へ送る（14 章）。

### 8.3 セルの中身（D3-15）

```ts
export type ExcelCellValue =
  | { kind: "number"; value: number }
  | { kind: "text"; value: string }
  | { kind: "text-number"; value: string }      // 文字列として入った数値。"100"
  | { kind: "blank" }                           // 何も入っていない
  | { kind: "empty-string-formula" }            // ="" の結果
  | { kind: "space"; value: string }            // 空白文字のみ
  | { kind: "error"; value: ExcelErrorValue };
```

`blank`、`empty-string-formula`、`space` を別の枝にしたことが、この型の要点である。
3 つとも画面上は空のセルに見えるが、COUNT 系の返す値が違う。
文字列で `""` と書き分ける形にすると、原稿を書く側がどれを意図したのか読み取れない。

`text-number` を `text` と分けたのは、FR-EXL-007 が文字列数値を独立した項目に挙げているためである。
値そのものは文字列だが、教材上の役割が違う。

### 8.4 COUNT 系の MVP 事例

`excel:count-family` に載せる事例を次のとおりとする。
入力は A1 から A7 の 7 セル、内容は次の 7 種を 1 つずつ並べたものである。

| セル | 中身 |
|---|---|
| A1 | `{ kind: "number", value: 10 }` |
| A2 | `{ kind: "number", value: 20 }` |
| A3 | `{ kind: "text-number", value: "30" }` |
| A4 | `{ kind: "text", value: "不良" }` |
| A5 | `{ kind: "blank" }` |
| A6 | `{ kind: "empty-string-formula" }` |
| A7 | `{ kind: "space", value: " " }` |

| # | 生成される数式 | 期待値 | 読み違えやすい点 |
|---|---|---:|---|
| 1 | `=COUNT(A1:A7)` | 2 | 範囲参照では、文字列として入った数値は数えない |
| 2 | `=COUNTA(A1:A7)` | 6 | `=""` の結果もスペースも「値」として数える |
| 3 | `=COUNTBLANK(A1:A7)` | 2 | `=""` を返す数式のセルも空白として数える |
| 4 | `=COUNTA(A1:A7)+COUNTBLANK(A1:A7)` | 8 | 合計がセル数（7）を超える |
| 5 | `=ISBLANK(A6)` | `FALSE` | 見た目が空でも、数式が入っていれば空欄ではない |
| 6 | `=SUM(A1:A7)` | 30 | 文字列として入った数値は合計に入らない |
| 7 | `=AVERAGE(A1:A7)` | 15 | 分母は 2 であり、7 でも 3 でもない |

事例 4 は事例 2 と 3 の帰結であり、単独では新しい事実を持たない。
それでも独立した事例にしたのは、「空でないセル数と空セル数を足すとセル数になる」という素朴な期待が破れることを、数字で見せるためである。
A6（`=""` を返す数式）が `COUNTA` と `COUNTBLANK` の両方で数えられるため、合計はセル数 7 に対して 8 になる。
A6 を空欄（`blank`）に変えると合計は 7 に戻り、差が A6 に由来することが分かる。

事例 7 の期待値は、`AVERAGE` が `COUNT` と同じ 2 件を分母に取ることを前提にしている。
この前提は 8.5 の出所で確認する。

### 8.5 期待値の出所（D3-16）

```ts
export interface ExcelEvidence {
  status: "documented" | "verified";
  sourceRefIds: ReferenceId[];               // 1 件以上
  verifiedOn?: { release: ExcelRelease; date: string }[];
}
```

`documented` は公開ドキュメントから導いた値、`verified` は実機で確認した値である。
`verified` を名乗るには `verifiedOn` が 1 件以上必要になる（10 章の `CONTENT-EXCEL-005`）。

S1 時点の出所は次のとおりである。

| 事例 | 出所 | 引用 |
|---|---|---|
| 1、6 | Microsoft「WorksheetFunction.Count method (Excel)」 | 範囲参照では「Empty cells, logical values, text, or error values in the array or reference are ignored」 |
| 2 | Microsoft「WorksheetFunction.CountA method (Excel)」 | 「A value is any type of information, including error values and empty text (""). A value does not include empty cells」 |
| 3 | Microsoft「WorksheetFunction.CountBlank method (Excel)」 | 「Cells with formulas that return "" (empty text) are also counted」 |
| 4 | 上記 2 と 3 の帰結。`sourceRefIds` には両方を書く | — |
| 5、7 | 未確認 | — |

事例 5 と 7 は S1 の原稿へ載せない。
`ISBLANK` の返り値と `AVERAGE` の分母について、本セッションでは一次情報を確認できていない。
`ExcelEvidence.sourceRefIds` は 1 件以上が必須であり、出所を書けない事例は原稿として成立しない。
S1-H1 の採取項目へ追加し（13.2）、採取が済んだ時点で `status` を `verified` として載せる。

出所を持つ事例（1 から 4、6）だけで FR-EXL-007 の受入条件（COUNT 系教材で違いが表示される）は満たす。

### 8.6 ゴールデンテストとの関係

`behaviors` の各事例は、`tests/golden/` の期待値ケースとして置く。
`call` と `anchor` と `range` が入力、`expected` が期待値になる。
表示式は入力から生成されるため、ゴールデンテストの対象は評価器の返り値だけでよい（8.2）。

`status` が `documented` の事例は、公開ドキュメントの記述からの導出であり、実機との一致は保証しない。
S0-D3 の期待値 JSON は出所と許容誤差の記録を必須にしている（`AGENTS.md`「実装上の不変条件」）。
`ExcelEvidence` はその記録をコンテンツ側に持たせたものであり、ケースを置くときに JSON へ写す。
許容誤差は整数の一致なので 0 とする。

---

## 9. Excel 分析ツール

### 9.1 メニュー経路

`ExcelSupport.toolpakPath` は既存の形（文字列配列）を保つ。
`ExcelUiPath` へ寄せる案もあるが、要件 9.7 が対応付けの対象に挙げているのは「Excel メニュー名」であり、S4-D1 が回帰出力表との対応を確定するまで構造を増やさない。

`kind` が `toolpak` の項目は `toolpakPath` を必須とする（10 章の `CONTENT-EXCEL-006`）。

### 9.2 有効化手順（FR-EXL-011）

分析ツールの有効化手順は `toolpak:enable-analysis-toolpak` として `content/toolpak/` に置く。
`kind` は `toolpak`、`support.primary.procedures` は `route: "dialog"` の 1 経路になる。

原稿は S4 で書く。
S1 の範囲は、この項目が置ける構造になっていることの確認までである。
`analysis-toolpak` の行は 2016 と 2019 が `unverified` である（3.6）ため、その 2 版向けの原稿を書く前に有無を確認する必要がある。

---

## 10. 品質ゲート

### 10.1 追加・再定義するコード

| ゲート | 対象 | 合格条件 | severity | コード |
|---|---|---|---|---|
| Excel 対応バージョン未指定（ゲート 3 の再定義） | `ExcelGuideEntry` | `primary` と全 `fallbacks[].method` が `requires` キーを持ち、`supportedReleases` の `available` と `unverified` の和が空でない。各方法に `formula` と `procedures` の少なくとも一方がある | error | `CONTENT-EXCEL-001` |
| 代替の欠落と `whenMissing` の不整合 | `support` | (a) 6.2 の規則 3 に落ちる `ExcelRelease` が 1 つでもあるなら `noFallbackReason` が空でない。(b) 各 `fallbacks[].whenMissing` の全要素が `primary.requires` に含まれ、かつ当該 `method.requires` に含まれない | error | `CONTENT-EXCEL-002` |
| 引数ラベルの不一致 | `formula.arguments[]` | 各 `match` が `formula.text` に `occurrence` 回以上出現し、同じ `id` が重複しない | error | `CONTENT-EXCEL-003` |
| 操作手順の経路欠落 | `kind: "operation"` | `route` が `shortcut` の手順と `ribbon` の手順を 1 件以上ずつ持つ。`ExcelUiPath` に `englishLabels` があるとき `labels` と長さが等しい | error | `CONTENT-EXCEL-004` |
| 挙動事例の出所欠落 | `behaviors[]` | `sourceRefIds` が 1 件以上あり、全要素が `references` の `id` 集合に含まれる。`status` が `verified` のとき `verifiedOn` が 1 件以上。`sum-of-cases` の `caseIds` が同じ項目内で解決し、循環しない | error | `CONTENT-EXCEL-005` |
| 事例の範囲指定の不整合 | `behaviors[]` | `anchor` が A1 形式であり、`call` が `ISBLANK` のとき `index` が `range` の範囲内である | error | `CONTENT-EXCEL-007` |
| 種別と置き場の不一致 | `ExcelGuideEntry` | `kind` が `toolpak` なら ID 接頭辞が `toolpak:` かつ `toolpakPath` を持ち、それ以外なら接頭辞が `excel:` | error | `CONTENT-EXCEL-006` |

ゲートの通し番号は data-contract 5.2 の 13 件に対して振られており、S1-D2 と S1-D4 の追加分も含めて再採番していない。
本書も番号を振らず、コードで識別する。

ゲート 2（存在しない関連 ID、`CONTENT-REF-001`）の解決対象へ `MethodEntry.excelIds` を加える。
`InteractiveLesson.excelLinks[].excelId` は既に対象であり、解決先が実体へ変わるだけで検査は変わらない。

ゲート 8（同じ ID の重複、`CONTENT-DUP-001`）の対象へ `ExcelGuideEntry` を加える。
ファイル名の slug と ID の一致検査は既存の実装がそのまま働く。

ゲート 1、6、9、10、11、12、13 は `ExcelGuideEntry` にもそのまま適用する。
新しいコンテンツ種別を検査の対象外にすると、Excel 工房だけが三層タイトルとネタ濃度の検査を免れる。

### 10.2 severity をすべて error にした理由

追加 6 件はいずれも error である。
`CONTENT-TERM-002` や `CONTENT-HUMOR-003` のような「表現上の目安」ではなく、いずれも欠けると画面が成立しない項目のためである。
代替が無ければ 2016 利用者の画面が空になり、引数の照合が外れれば色分けが消え、出所が無ければ挙動の主張を確かめられない。

例外登録（`content/gate-exceptions.yml`）は error を降格できないため、6 件はいずれも例外登録の対象外である。

---

## 11. 既存 4 本への適用差分

### 11.1 差分の一覧

`content/methods/*.md` 4 本は、いずれも `excel` に 1 要素だけを持っている。
これを切り出して参照に変える。

| 現在 | 変更後 |
|---|---|
| `methods/mean.md` の `excel: [{ id: "excel:average", ... }]` | `excelIds: ["excel:average"]` ＋ `content/excel/average.md` を新設 |
| `methods/median.md` の `excel: [{ id: "excel:median", ... }]` | `excelIds: ["excel:median"]` ＋ `content/excel/median.md` を新設 |
| `methods/sample-stddev.md` の `excel: [{ id: "excel:stdev-s", ... }]` | `excelIds: ["excel:stdev-s"]` ＋ `content/excel/stdev-s.md` を新設 |
| `methods/interquartile-range.md` の `excel: [{ id: "excel:quartile-inc", ... }]` | `excelIds: ["excel:quartile-inc"]` ＋ `content/excel/quartile-inc.md` を新設 |

新設する 4 本で、既存の値は次のように移る。

| 旧フィールド | 新フィールド |
|---|---|
| `versions: ["excel-2016", "microsoft-365"]` | `support.primary.requires: []`（版に依存する機能を使わないため制約なし） |
| `formula: "=AVERAGE(A2:A8)"` | `support.primary.formula.text` |
| `steps: ["数値範囲を指定します。"]` | `support.primary.procedures`（`AVERAGE` は式だけで済むため空配列にし、手順は本文へ） |
| `caveats: ["空白と文字列の扱いを確認します。"]` | `caveats` |

新設する 4 本は、既存の値だけでは埋まらない項目を持つ。
`purposes`、`subtitle`、`humorLevel`、`accessibilitySummary`、`references`、`caveats` の追記、`support.primary.resultCheck`、`support.primary.formula.arguments` は新規に書く。
`references` は既存カルテの `references` を流用できない（カルテのものは統計定義の出典であり、Excel 関数の挙動の出典ではない）。

`mean.md` の `caveats`「空白と文字列の扱いを確認します。」は、8 章の事例で置き換えられる。
`excel:average` の `behaviors` に事例 7 を置くのが本来だが、その期待値は未確認のため S1 では置かない（8.5）。
S1 の `excel:average` は `behaviors: []` とし、`caveats` の文言を残す。

`content/lessons/mean-vs-median.md` は変更しない。
`excelLinks` の 4 件は ID の値も書式も変わらず、参照先が実体へ移るだけである。

### 11.2 変更の順序

1 つの PR で行う。順序は次のとおり。

1. `content-schema` に `ExcelGuideEntry` と補助型、`EXCEL_CAPABILITY_MATRIX`、`methodAvailability`、`supportedReleases`、`formatBehaviorFormula` を追加する。
2. `MethodEntry` に `excelIds` を追加し、`excel` を残したまま両方を許す状態にはしない。同じ PR で切り替える。
3. `content/excel/` に 4 本を新設する。
4. `content/methods/*.md` 4 本を `excelIds` へ書き換える。
5. `validate-content.mjs` の読み込み対象へ `content/excel/` と `content/toolpak/` を加える。
6. ゲート 6 件を追加し、既存 3 件（ゲート 2、3、8）を調整する。

2 で移行期間を作らない理由は、`excel` と `excelIds` が両方あると、どちらが正かを検査できないためである。
コンテンツは 4 本しかなく、同時に切り替える負担が小さい。

### 11.3 破壊的変更の範囲

`MethodEntry` から `excel` が消えるのは破壊的変更である。
影響を受けるのは次の 3 か所であり、いずれも同じ PR で直る。

- `packages/content-schema/src/schema.ts` の `methodEntrySchema`
- `packages/content-schema/src/validation.ts` の ID 収集（`excelIds` の集合を作っている箇所）と `CONTENT-EXCEL-001` の検査
- `content/methods/*.md` 4 本

`apps/web` は現時点で `MethodEntry.excel` を読んでいないため影響を受けない。

`schemaVersion` は `"0"` のままとする。
公開済みのワークスペースがまだ無く、移行が必要な保存データが存在しない。
S1-D2 が同じ理由で `"0"` を維持しており（`docs/design/s1-d2-lesson-template-spec.md` 10.3）、判断を揃える。

`DATA_CONTRACT_VERSION` は本書の変更では上げない。
`analysis-core` の公開型に破壊的変更がなく、追加するのは `excel-semantics` モジュールだけである。
S1-D1 が `"1"` へ上げる変更（`docs/design/s1-d1-descriptive-api-spec.md` 12.1）とは独立している。

---

## 12. 他文書への差分

本書を追加する PR で適用するのは 12.3 と 12.4 の参照追記だけである。
12.1、12.2、12.5 はコードとコンテンツの変更を伴うため、S1-I4 が同じ PR で適用する。

### 12.1 `content-schema` への差分

| 対象 | 差分 |
|---|---|
| `excelVersionSchema` | 名前と値を保つ。`DefinitionOptions` 専用であることをコメントで明記する（3.7） |
| 追加 | `excelReleaseSchema`、`excelCapabilityIdSchema`、`excelAvailabilitySchema`、`EXCEL_CAPABILITY_MATRIX`、`methodAvailability`、`supportedReleases` |
| 追加 | `excelGuideEntrySchema` とその補助型（`ExcelSupport`、`ExcelMethod`、`ExcelProcedure`、`ExcelStep`、`ExcelKeyStroke`、`ExcelUiPath`、`ExcelFormula`、`ExcelArgumentLabel`、`ExcelFallback`、`ExcelBehaviorCase`、`ExcelCellValue`、`ExcelEvidence`）と `methodAvailability` / `formatBehaviorFormula` |
| 変更 | `excelSupportSchema` を 5.1 の形へ差し替える |
| 変更 | `methodEntrySchema` の `excel` を `excelIds` へ |
| 変更 | `contentEntrySchema` の union へ `excelGuideEntrySchema` を追加 |
| 追加 | `qualityCodeSeverity` へ `CONTENT-EXCEL-002` から `CONTENT-EXCEL-007` の 6 件（すべて error） |

### 12.2 `analysis-core` への差分

| 対象 | 差分 |
|---|---|
| 追加 | `excel-semantics` モジュール。8.2 の 7 関数の評価器 |
| 保つ | `ExcelVersion` と `DefinitionOptions`。本書は触らない（3.7） |

`content-schema` から `analysis-core` への参照方向は変わらない。
`EXCEL_CAPABILITY_MATRIX` は `content-schema` に置く。
版と機能の対応はコンテンツの都合であり、統計コアが知る必要がない（data-contract 2 章、ADR-003）。

### 12.3 `data-contract.md` への差分

| 節 | 差分 |
|---|---|
| 4.2 `MethodEntry` | `excel: ExcelSupport[]` を `excelIds: ExcelGuideId[]` へ。本書 4.3 への参照を添える |
| 4.3 要件 8.1 の対応表 | 「Excel での方法」「対応 Excel バージョン」の 2 行を 4.3 の新しい対応へ差し替える |
| 4.5 補助型 | `ExcelSupport` の定義を本書 5.1 への参照に差し替える |
| 5.2 ゲート一覧 | ゲート 3 の合格条件を再定義し、追加 5 件を本書 10.1 への参照として記す |
| 11 章 未決事項 | OD-009 の行を消化済みへ。決定の正典を本書 3 章、`ExcelSupport.versions` の後継を本書 3.2 の `requires` として示す（2026年8月2日の承認後に反映済み） |

### 12.4 正典文書と `task-breakdown.md` への差分

| 文書 | 差分 |
|---|---|
| `requirements.md` | 17 章の OD-009 の行を決定済みへ。決定の正典を本書 3 章、承認記録を本書 3.9 として示す（2026年8月2日の承認後に反映済み）。要件本文は変えない |
| `technical-spec.md` | 6.3 Excel Bridge と 7.5 に本書への参照を追記する。技術判断そのものの変更はない |
| `task-breakdown.md` | 15 章の成果物一覧へ S1-D3 の行を追加し、16 章の OD-009 の行へ本書 3 章と承認欄 3.9 への参照を書く |

要件 FR-EXL-002 の受入条件（3 分類の切替）は S1 で満たす（3.8）。
要件表そのものは書き換えない。

### 12.5 `content/README.md` への差分

`excel/` と `toolpak/` の行の説明を、実体を置く場所であることが分かる文へ改める。
執筆ルールへ次の 2 行を加える。

- Excel 工房の項目は版を列挙せず、方法ごとに必要な機能（`ExcelMethod.requires`）を宣言する。代替にも必要機能を書く。
- `fallbacks` の並び順は、同じ状態の候補が複数あるときの表示順になる（6.2）。

---

## 13. 下流タスクの受入条件

### 13.1 S1-I4（Excel 工房 最小、DEV-702）

1. `content-schema` が 12.1 の型と 10.1 のゲート（追加 6 件、既存 3 件の調整）を持ち、`pnpm validate:content` が通る。
2. `content/excel/` に 6 本（既存 4 本の切り出し＋`excel:visible-cells-copy`＋`excel:count-family`）が置かれ、`content/methods/*.md` 4 本が `excelIds` へ移行している。
3. 版切替が 3.8 の条件で決まる版の集合に対して動き、6.2 の 4 段階の規則どおりに表示が変わる。`unverified` に落ちた場合の文言は 3.4 の表に従う。
4. 版の選択が IndexedDB の `settings` に残り、再読み込み後も保たれる（3.8）。
5. 可視セルコピーの項目が、ショートカットとリボンの 2 経路を表示する（FR-EXL-010）。
6. COUNT 系の事例表が 8.4 の 5 事例（1、2、3、4、6）を表示し、セル値の変更で結果が更新される（FR-EXL-006、FR-EXL-007）。
7. `analysis-core` の `excel-semantics` が 8.2 の 7 関数と `sum-of-cases` を実装し、8.4 の期待値がゴールデンテストで通る（`pnpm test:numerical`）。
8. 数式コピーが動き（FR-EXL-005）、その実装が CSV / TSV 書き出しのサニタイズと関数を共用していない（5.5）。
9. 引数のラベル表示が色とラベルの両方を出す（FR-EXL-004、5.4）。
10. `apps/web` が数式を構文解析しない。評価対象は `ExcelBehaviorCall` の列挙に限り、表示する数式は `formatBehaviorFormula` の生成結果に限る（8.2）。

### 13.2 S1-H1（DEV-697）と S1-H2（DEV-703）へ渡す項目

S1-H1 の Excel 実機採取（`docs/design/s1-d1-descriptive-api-spec.md` 11.2 の 8 項目）へ、次を追加する。

| # | 採取するもの | 用途 |
|---|---|---|
| 9 | 3.6 の対応表に残る `unverified` の 6 セル。2019 の `dynamic-array` / `let` / `lambda`、2021 の `lambda`、2016 と 2019 の `text-array` と `analysis-toolpak` | 版に依存する項目を収録したときに 3.8 の選択肢が狭まらないようにする |
| 10 | `=ISBLANK(A6)` の返り値（A6 は `=""` を返す数式） | 8.4 の事例 5 |
| 11 | `=AVERAGE(A1:A7)` の値と、分母に何件が入っているか | 8.4 の事例 7 |
| 12 | 8.4 の事例 1 から 4、6 の実機での値 | `ExcelEvidence.status` を `documented` から `verified` へ上げる |
| 13 | `text-join-ifs` の 6 関数（TEXTJOIN、CONCAT、IFS、SWITCH、MAXIFS、MINIFS）が Excel 2016 で使えるかを関数ごとに確認する | グループの分割要否の判定（3.9 の条件 1）。3.6 は TEXTJOIN 1 ページの本文だけを根拠に 6 関数すべての 2016 を `unavailable` にしている。割れていた場合、2016 利用者へ「使えない」と誤って伝わる |

S1-D1 11.2 が本書へ送った 2 項目の置き場は次のとおりとする。

| S1-D1 の項目 | 置き場 |
|---|---|
| 7. `AVEDEV` の値 | `excel:avedev` の `caveats` として、MAD との違いを書く。本ツールは `AVEDEV` を実装しないため `behaviors` の対象にしない |
| 8. 表示形式を変えたときの表示値と計算結果の差 | 診断教材（FR-EXL-009）の題材。S4 以降。8 章の事例表がそのまま器になる |

S1-H2 のレビュー（HG-2）では、トーン方針書 16 章のチェックリストのうち「Excel 対応バージョンと式が実際の Excel で再現できるか」が本書の成果物へ直接かかる。
確認の対象は、`content/excel/` の 6 本の `support.primary.formula.text` と `procedures`、および 8.4 の事例である。

---

## 14. 未決事項と人間ゲート

| 項目 | 扱い |
|---|---|
| 3.6 の対応表に残る `unverified` の 6 セル | S1-H1 の採取項目 9（13.2）。S1 のコンテンツは `requires` が空のため選択肢には影響しないが、版に依存する項目を入れる前に埋める必要がある（3.8） |
| 機能グループの粒度 | 代表関数 1 つのページでグループ全体を代表させている（3.6 末尾）。グループ内で提供時期が割れると取りこぼす。分割が要ると分かった時点で `ExcelCapabilityId` を分ける。OD-009 の条件付き承認（3.9 の条件 1）により、`text-join-ifs` は S1-H1 の採取項目 13 として明示的に確認する |
| `ExcelVersion` と `ExcelRelease` の型名 | `analysis-core` の `ExcelVersion`（期待値の出所）と本書の `ExcelRelease`（利用者の版）は別軸だが、Version / Release という近い語で紛らわしい（3.7）。改名は S1 では行わない。S1-H1 が版差を検出して両者の写像が必要になった時点、または `analysis-core` の型を触る次の機会に、`GoldenExcelVersion` などへの改名を検討する |
| 数式パーサの導入 | S1 は入れない（8.2）。診断教材（FR-EXL-009）が絶対参照や範囲不一致を扱う段階で再検討する |
| `toolpakPath` を `ExcelUiPath` へ寄せるか | S4-D1。要件 9.7 の対応表を作る時点で判断する（9.1） |
| 引数の色トークンの実際の色 | S6-D1。本書はトークン名までを決める（5.4） |
| `ExcelGuideEntry` の本文 Markdown の見出し規約 | S1-I4 の原稿執筆時。教材（S1-D2 4 章）ほどブロックが定まっていないため、本書では固定しない |
| 機能グループを跨ぐ関数 | `SORT` と `SORTBY`、`CONCAT` と `TEXTJOIN` のように、同じグループに入れた関数の提供時期が割れていないかの確認。S1-H1 の採取と同時に行う |

人間ゲート（`docs/HUMAN_GATES.md`）との関係は次のとおりである。

- OD-009 の決定は AI が決定案を作り、オーナーが承認する運用に従う（`docs/design/task-breakdown.md` 16 章、2026年7月26日に OD-008 で承認された運用）。承認欄は 3.9 に置いた。2026年8月2日に条件付き承認を受けて消化した。
- 本書は Excel の機能の有無を Microsoft の関数リファレンスから読み取る規約を先に定め（3.5）、その規約で決まらないセルを `unverified` に置いた（3.6）。「Applies To」欄をそのまま可否として読まないことを規約に含めている。
- 8.4 の事例の期待値のうち、出所を示せないもの（事例 5、7）は原稿へ載せない（8.5）。統計的・事実的な主張の確定は HG-2 の対象である。
- 要件とスコープを変更していない。FR-EXL-002 の 3 分類は要件のまま残し、5 値への細分は 3.9 の判断事項 1 としてオーナー判断に回した。2026年8月2日の承認は**実装粒度を 5 値にすること**に範囲を限っており、要件文言の書き換えは含まない。
- Codex への assign / delegate / mention は行っていない（HG-7、`docs/linear-conventions.md` §2.1）。S1-I4 は `agent:codex-impl` の候補ラベルを持つが、実行許可は人間が出す。

## 15. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月31日 | 初版。機能フラグによる版分岐と三値の対応表（OD-009 の決定案と承認欄）、`ExcelGuideEntry` の新設、`ExcelSupport` の再定義、バージョン別代替の選択規則、可視セルコピーの手順構造、COUNT 系の挙動事例と評価器の置き場、品質ゲート 5 件の追加と既存 3 件の調整、既存 4 本への適用差分、`content-schema` / `analysis-core` / 正典文書への差分を確定 |
| 0.2-draft | 2026年7月31日 | PR #31 のレビュー指摘 4 件を反映。版と機能の対応表を Microsoft の関数リファレンスから読み直し、「Applies To」欄を可否として読まない規約を 3.5 に新設して 3.6 の 35 セルを出典付きで確定（LTSC 2024 の集合関係だけで 365 列を `available` にしていた根拠不足を解消）。選択肢の条件を「収録済み項目の表示が `unverified` に触れずに決まる版」へ改め、S1 で 5 版すべてを出せるようにした（3.8）。`requires` を `ExcelSupport` から `ExcelMethod` へ移し、代替の選択を `whenMissing` ではなく方法自身の `requires` で決める形へ変更（5.1、6.1、6.2）。挙動事例の表示式を原稿から外し `formatBehaviorFormula` で生成する形にして、`formula` と `call` が食い違う経路を塞いだ（8.1、8.2）。品質ゲートへ `CONTENT-EXCEL-007` を追加 |
| 0.3-draft | 2026年8月2日 | OD-009 のオーナー条件付き承認（2026年8月2日）を 3.9 へ記入し、判断事項 3 点への回答と条件 1 件を記載。条件に従い `text-join-ifs` グループの分割要否を S1-H1 の採取項目 13 として追加（13.2）。14 章の機能グループ粒度の行を更新し、`ExcelVersion` / `ExcelRelease` の型名の紛らわしさを未決事項として記録した。決定 D3-01 から D3-04 の内容は変更していない |
