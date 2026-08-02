---
title: "データ契約 spec — コンテンツスキーマ v0 と AnalysisResult"
version: "0.4-draft"
date: "2026-08-02"
language: "ja-JP"
status: "living"
---

# データ契約 spec（コンテンツスキーマ v0 と AnalysisResult）

## 1. 本書の位置づけ

本書は S0-D1（Linear DEV-623）の成果物であり、S0 以降のすべての計算関数と教材原稿が依存するデータ契約を定める設計文書である。
確定する対象は次の 6 点である。

1. コンテンツスキーマ v0（`MethodEntry` と `InteractiveLesson`）
2. コンテンツ品質ゲート 13 件の検査述語
3. `AnalysisResult<T>` とその構成要素の型
4. エラーと警告のコード体系、および警告文の 4 要素形式
5. Excel 互換定義と一般統計定義を型で区別する方法
6. Web Worker 境界を越えるシリアライズ可能な型

要件の正典は `docs/project/requirements.md`、技術構成の正典は `docs/project/technical-spec.md` である。
本書はその二つを実装可能な型まで具体化したものであり、記述が食い違う場合は正典が優先し、本書を直す。
状態と進捗は Linear が正典であり、本書には書かない（`AGENTS.md` §6.1.2）。

本書を直接の入力とする下流タスクは、S0-D3 ゴールデンテスト基盤 spec（DEV-646）、S0-I2 `content-schema` 実装（DEV-648）、S0-I3 `analysis-core` 骨格（DEV-649）である。
各タスクの受入条件は 10 章にまとめた。

本書のコード例は TypeScript の型定義であり、実装の写経元として使ってよい。
Zod スキーマは型定義から素直に導けるため本書には並記せず、S0-I2 が型定義を正として実装する。

## 2. 型の置き場所と依存方向

契約の断片が複数パッケージに散ると、同じ概念の定義が二重化する。
そこで、型ごとに所有パッケージを一つだけ決め、他パッケージは `import type` で参照する。

| 型 | 所有 | 参照する側 |
|---|---|---|
| `AnalysisResult<T>` と構成要素、診断コード定義、`DefinitionOptions`、統計キー、列の型と役割 | `packages/analysis-core` | `apps/web`、`packages/content-schema` |
| `MethodEntry`、`InteractiveLesson`、補助型、品質ゲート | `packages/content-schema` | `apps/web` |
| Worker 封筒（`WorkerRequest` / `WorkerResponse`）、`AnalysisClient` | `apps/web` | なし |

依存は `apps/web` → `content-schema` → `analysis-core` の一方向とする。
`analysis-core` は他のどのパッケージにも依存しない（ADR-003、技術仕様書 6.2）。

`content-schema` が `analysis-core` を参照するのは、統計キー（`StatisticKey`）、仮定 ID（`AssumptionId`）、列の型と役割（`ColumnType`、`ColumnRole`）を計算側と共有するためである。
参照は型と定数のみに限り、計算関数を呼び出さない。
この向きを逆にすると、統計コアがコンテンツの都合を知ることになり、ADR-003 の分離が崩れる。

契約そのものの版は `analysis-core` が `DATA_CONTRACT_VERSION` として公開する。
本書 0.1-draft から 0.3-draft に対応する値はいずれも `"0"` である。
0.3-draft では `DescriptiveSummary` に IQR を追加したが、S0 内の追加であり、公開済みのワークスペースとの互換性はまだ発生していない。
S1-D1（`docs/design/s1-d1-descriptive-api-spec.md` 12.1）は `DefinitionOptions` と `DescriptiveSummary` の破壊的変更に伴い、この値を `"1"` へ上げることを決めている。
この値は計算結果のメタデータ、Worker のリクエスト封筒、将来のワークスペース JSON に記録し、契約の変更を検出できるようにする。

## 3. 共通の基礎型

### 3.1 ID の書式

コンテンツ ID は種別接頭辞つきの文字列とする。

```ts
export type ContentIdPrefix =
  | "method" | "lesson" | "recipe" | "case"
  | "dataset" | "excel" | "toolpak" | "glossary";

// 例: "method:mean", "lesson:mean-vs-median"
export type ContentId = string;   // /^(prefix):[a-z0-9]+(-[a-z0-9]+)*$/
export type MethodId = ContentId;
export type LessonId = ContentId;
export type RecipeId = ContentId;
export type CaseId = ContentId;
export type DatasetId = ContentId;
export type ReferenceId = string; // /^ref:[a-z0-9]+(-[a-z0-9]+)*$/
```

接頭辞は `content/` 配下のディレクトリ名と一致させる。
一致させることで、ID からファイルの所在が一意に決まり、参照切れの検査がファイル探索だけで済む。
TypeScript の branded type は S0 では導入しない。
Zod の `refine` で書式を検査し、型レベルの厳密さより検査の単純さを優先する。

### 3.2 三層タイトルとネタ濃度

```ts
export type HumorLevel = 0 | 1 | 2 | 3 | 4;

export type ContentCategory =
  | "intuition-lab"     // 直感ラボ
  | "pitfall-lab"       // 落とし穴ラボ
  | "excel-workshop"    // Excel 工房
  | "advanced-lab"      // 高度分析ラボ
  | "atlas"             // QC Atlas
  | "recipe"            // 合わせ技レシピ
  | "own-data"          // 自分のデータで試す
  | "safety";           // 重大品質、安全説明

export interface TitleTriad {
  name: string;         // 正式名。検索と学習の正
  funTitle?: string;    // ネタ名
  subtitle: string;     // 説明タイトル
}
```

`name` と `subtitle` は必須、`funTitle` は `humorLevel` が 1 以上のとき必須とする。
トーン方針書 14 章は三層タイトルを持たせると定め、技術仕様書 7.2 は `funTitle` を任意としている。
ネタ濃度 0 のコンテンツ（製品安全、重大不良、計算式の定義）にネタ名を強制するとトーン方針書 10 章と矛盾するため、`humorLevel` を条件にして両者を両立させる。

カテゴリ別のネタ濃度は次の範囲を正とする（トーン方針書 9 章）。

| カテゴリ | 下限 | 上限 |
|---|---:|---:|
| `intuition-lab` | 1 | 2 |
| `pitfall-lab` | 2 | 3 |
| `excel-workshop` | 2 | 3 |
| `advanced-lab` | 1 | 2 |
| `atlas` | 1 | 2 |
| `recipe` | 1 | 2 |
| `own-data` | 0 | 1 |
| `safety` | 0 | 0 |

上限超過はエラー、下限未満は警告とする。
上限は誤解と不真面目さを避けるための制約であり、下限は演出上の目安にすぎないため、両者を同じ強さで止めない。
レベル 4 は隠し要素と季節イベントに限るため、v0 のカテゴリ上限には現れない。

### 3.3 シリアライズ可能な値

契約に現れる値は、Worker 境界とワークスペース JSON の両方を通れる範囲に限る。

```ts
export type SerializableValue =
  | null | boolean | number | string
  | SerializableValue[]
  | { [key: string]: SerializableValue };
```

`undefined` を値として含めない。
`JSON.stringify` は値が `undefined` のプロパティを黙って削除するため、`undefined` を値に許すと保存と復元でオブジェクトの形が変わり、ワークスペースの往復（FR-SAV-001）をこの型だけでは保証できなくなる。
値が定まらないことを表すときは `null` を使う。

省略可能性は値ではなくプロパティの側で表す。

```ts
// 良い例：省略可能性はプロパティの ? で表す
interface Example { note?: string; ratio: number | null }

// 悪い例：値として undefined を許す
interface Bad { note: string | undefined }
```

省略されたプロパティと、JSON 復元後に存在しないプロパティを同じ意味として扱う。
`AnalysisResult.value` の省略（6.2）もこの規則に従い、`"value" in result` の成否に依存する実装を書かない。

この規則が守られていることは、次の往復テストで検査する。
対象は `AnalysisResult`、`CalculationMetadata`、Worker の封筒（9.3）、および将来のワークスペース JSON である。

1. 値を JSON 文字列へ書き出す。
2. 復元する。
3. もう一度書き出し、1 の文字列と一致することを確認する。

`Date`、`Map`、`Set`、`Error`、クラスインスタンス、関数を契約の型に含めない。
structured clone はこのうちいくつかを運べるが、同じ型を JSON ワークスペース（FR-SAV-001）へ書き出す際に表現できなくなるため、より狭い側に揃える。
日時は ISO 8601 の文字列で持つ。
`Float64Array` は Worker 境界に限って許可し、JSON へ書き出す際は `number[]` へ変換する（9.2）。

## 4. コンテンツスキーマ v0

### 4.1 ファイル形式

1 コンテンツ 1 ファイルとし、YAML front matter にメタデータ、本文に Markdown の解説を置く（技術仕様書 7.1）。
シミュレーションの記述も front matter の宣言的な構造に収め、TypeScript の関数を持たせない。
実行時に任意コードを評価しない方針（技術仕様書 4 章、19.2）を守りつつ、`validate:content` が静的解析だけで全項目を検査できるようにするためである。

front matter の先頭には `schemaVersion: "0"` を置く。
スキーマを破壊的に変更したときは値を上げ、移行手順を本書の改訂履歴に残す。

### 4.2 `MethodEntry`

```ts
export type MethodKind = "metric" | "chart" | "method" | "excel-function" | "toolpak";

export interface MethodEntry {
  schemaVersion: "0";
  id: MethodId;
  kind: MethodKind;
  category: ContentCategory;

  name: string;
  funTitle?: string;
  subtitle: string;
  humorLevel: HumorLevel;

  aliases: string[];          // 別名、正式な同義語
  searchTerms: string[];      // 現場語、質問例に現れる語
  summary: string;            // 一言説明

  problemIntents: string[];   // 何を知るためのものか
  dataRequirements: DataRequirement[];
  answers: string[];          // 何が見えるか
  cannotAnswer: string[];     // 何が見えないか
  assumptions: Assumption[];  // 前提条件
  risks: RiskNote[];          // 弱点、リスク
  avoidWhen: string[];        // 使わない方がよい場面

  companions: RelationRef[];  // 相棒となる手法
  alternatives: RelationRef[];// 代替手法
  excel: ExcelSupport[];
  formulas: FormulaDefinition[];

  caseIds: CaseId[];          // 関連相談ケース
  lessonIds: LessonId[];
  recipeIds: RecipeId[];
  references: ReferenceEntry[];

  difficulty: 1 | 2 | 3 | 4;
  estimatedMinutes: number;
  accessibilitySummary?: string;
  contentVersion: string;
}
// S1-D3 は `excel: ExcelSupport[]` を `excelIds: ExcelGuideId[]` へ置き換える
// （`docs/design/s1-d3-excel-workshop-spec.md` 4.3）。
// Excel 工房の項目は独立したコンテンツ種別 `ExcelGuideEntry` になり、
// `content/excel/` と `content/toolpak/` に実体を置く。
```

### 4.3 要件 8.1 の必須項目との対応

要件 8.1 の 17 項目は、v0 のフィールドへ次のように対応する。
この表は品質ゲート 1（必須項目欠落）の検査対象を定義する。

| 要件 8.1 の項目 | フィールド | 必須 |
|---|---|---|
| 名称 | `name` | 必須 |
| 別名、検索語 | `aliases`、`searchTerms` | `searchTerms` は 1 件以上 |
| 一言説明 | `summary` | 必須 |
| 何を知るためのものか | `problemIntents` | 1 件以上 |
| 必要なデータ | `dataRequirements` | 1 件以上 |
| 何が見えるか | `answers` | 1 件以上 |
| 何が見えないか | `cannotAnswer` | 1 件以上 |
| 前提条件 | `assumptions` | 1 件以上 |
| 弱点、リスク | `risks` | 1 件以上 |
| 使わない方がよい場面 | `avoidWhen` | 1 件以上 |
| 相棒となる手法 | `companions` | 1 件以上 |
| 代替手法 | `alternatives` | 1 件以上 |
| Excel での方法 | `excel[].steps` | Excel 対象時に 1 件以上 |
| 対応 Excel バージョン | `excel[].versions` | Excel 対象時に 1 件以上 |
| 関連相談ケース | `caseIds` | 1 件以上 |
| 関連レシピ | `recipeIds` | 0 件可（推奨） |
| 数式、定義 | `formulas` | 1 件以上 |
| 参考資料 | `references` | 1 件以上 |

`aliases` は 0 件を許す。
別名が存在しない指標があるためであり、検索の入口は `searchTerms` が担う。

S1-D3（`docs/design/s1-d3-excel-workshop-spec.md` 4.3）は「Excel での方法」と「対応 Excel バージョン」の 2 行を差し替える。
供給元は `excelIds` が指す `ExcelGuideEntry` の `support.primary` と、`support.requires` から導出した対応版になる。
要件 8.1 の必須項目そのものは変わらない。

### 4.4 `InteractiveLesson`

```ts
export interface InteractiveLesson {
  schemaVersion: "0";
  id: LessonId;
  category: ContentCategory;

  name: string;
  funTitle?: string;
  subtitle: string;
  humorLevel: HumorLevel;

  question: string;                 // 現場の問い
  prediction: PredictionStep;       // 予想
  simulation: SimulationDescriptor; // 操作方法
  metrics: MetricDescriptor[];      // リアルタイム表示する指標
  observations: ObservationRule[];  // 観察ポイント
  pitfalls: PitfallScenario[];      // 壊してみる操作
  comparison: ComparisonStep[];     // 相棒、代替との比較
  excelLinks: ExcelGuideRef[];      // Excel での再現
  conclusion: ConclusionBlock;      // まとめ

  methodIds: MethodId[];            // 弱点、リスクの参照先
  accessibilitySummary: string;
  estimatedMinutes: number;
  contentVersion: string;
}
// S1-D4 は図の宣言 `charts: ChartDescriptor[]` を追加する
// （`docs/design/s1-d4-distribution-chart-spec.md` 9 章）。
// 図の種類、ビン指定、ひげの定義、オーバーレイ、読み方の補足を原稿側に持たせる。
```

要件 8.2 の教材必須構成 10 項目との対応は次のとおりである。

| 要件 8.2 の項目 | フィールド |
|---|---|
| 現場の問い | `question` |
| 予想 | `prediction` |
| 操作方法 | `simulation.controls` |
| リアルタイム表示する指標 | `metrics` |
| 観察ポイント | `observations` |
| 壊してみる操作 | `pitfalls` |
| 弱点、リスク | `methodIds` が指す `MethodEntry.risks` |
| 相棒、代替 | `comparison`、および `MethodEntry.companions` / `alternatives` |
| Excel での再現 | `excelLinks` |
| まとめ | `conclusion` |

弱点と相棒を教材側に複製せず、指標カルテを参照する形にした。
同じ内容を二か所に書くと、片方だけ直した原稿が生まれ、品質ゲートでは検出できない。
教材固有の言い回しが必要な場合は、`conclusion.takeaways` に書く。

トーン方針書 5 章の 10 ブロック（ネタ見出し、現場の相談、まず予想する、触ってみる、数字の実況、事件を起こす、種明かし、指標カルテ、Excel で再現する、現場へ持ち帰る）は、上表のフィールドの上に構成される表示上の順序であり、v0 では型に固定しない。
表示テンプレートは S1-D2（`docs/design/s1-d2-lesson-template-spec.md` 3.1 と 8.1）が確定した。
各ブロックの供給元（front matter、本文 Markdown の規定見出し、カルテ参照）と表示順序は同 spec が正である。

### 4.5 補助型

`ColumnType` と `ColumnRole` は `analysis-core` が所有し、`content-schema` は型として読み込むだけである（2 章）。
計算結果のメタデータ（6.6）が列の役割を記録するため、定義を計算側に置く。

```ts
// analysis-core が所有する
export type ColumnType =
  | "number" | "integer" | "ratio" | "category" | "boolean"
  | "date" | "datetime" | "time" | "string" | "id";   // 要件 10.2

export type ColumnRole =
  | "measurement" | "group" | "time" | "count"
  | "denominator" | "id" | "spec";

export interface DataRequirement {
  role: ColumnRole;
  columnTypes: ColumnType[];
  required: boolean;
  minRows?: number;
  note: string;
}

export interface Assumption {
  id: AssumptionId;      // analysis-core のレジストリと共有
  statement: string;     // 何を仮定しているか
  checkHint: string;     // 満たされているかを確認する方法
  ifViolated: string;    // 満たされない場合に起きること
}

export interface RiskNote {
  id: string;
  statement: string;
  severity: "low" | "medium" | "high";
  mitigation: string;
}

export interface RelationRef {
  targetId: MethodId;
  reason: string;        // 検索の選定理由生成に使う（技術仕様書 8.3）
}

export type ExcelVersion = "excel-2016" | "microsoft-365";

export interface ExcelSupport {
  id: string;
  versions: ExcelVersion[];
  formula?: string;        // コピー用数式
  toolpakPath?: string[];  // Excel 分析ツールのメニュー経路
  steps: string[];
  fallback?: string;       // 動的配列関数が使えない場合の代替
  caveats: string[];       // 読み違えやすい項目
}
// S1-D3 は `ExcelSupport` を再定義する
// （`docs/design/s1-d3-excel-workshop-spec.md` 5.1）。
// 版の列挙 `versions` をやめ、手順・数式・代替を `ExcelMethod` /
// `ExcelProcedure` / `ExcelFormula` / `ExcelFallback` へ分ける。必要な機能は
// 項目ではなく方法ごとに `ExcelMethod.requires` として持ち、対応版はそこから導出する。

export interface ReferenceEntry {
  id: ReferenceId;
  title: string;
  publisher: string;
  year?: number;
  locator?: string;        // 章、節、ページ
  url?: string;
  accessedAt?: string;     // ISO 8601
}

export interface ExcelGuideRef {
  excelId: string;         // MethodEntry.excel[].id
  methodId: MethodId;
  note?: string;
}

export interface ComparisonStep {
  id: string;
  label: string;
  methodIds: MethodId[];
  point: string;
}

export interface ConclusionBlock {
  takeaways: string[];
  fieldCheckPrompt: string;  // 要件 8.3 の現場確認を促す一文
  relatedMethodIds: MethodId[];
}

export interface PredictionStep {
  question: string;
  options: PredictionOption[];
  revealAfter: "first-interaction" | "explicit";
}

export interface PredictionOption {
  id: string;
  label: string;
  isTypicalMisconception: boolean;
  feedback: string;
}
```

`ReferenceEntry.url` は表示専用であり、アプリから自動取得しない。
外部通信ゼロ（FR-COM-003）を守るため、リンクは利用者の明示操作でのみ開き、プリフェッチとサムネイル取得を行わない。

### 4.6 シミュレーションと指標の記述

```ts
export interface SimulationDescriptor {
  kind: "dataset-edit";           // v0 は 1 種類
  datasetId: DatasetId;
  controls: SimulationControl[];
  seed: number;                   // 技術仕様書 9.8
  generatorVersion: string;
}

export type SimulationControl =
  | { kind: "add-outlier"; id: string; label: string; valueRange: [number, number] }
  | { kind: "remove-point"; id: string; label: string }
  | { kind: "sample-size"; id: string; label: string; min: number; max: number; step: number }
  | { kind: "distribution"; id: string; label: string; options: DistributionKind[] }
  | { kind: "shuffle-time-order"; id: string; label: string };

export type DistributionKind = "normal" | "lognormal" | "bimodal" | "with-outlier" | "drift";

export interface MetricDescriptor {
  id: string;
  methodId: MethodId;
  label: string;
  statistic: StatisticKey;          // analysis-core が公開する計算キー
  definition?: DefinitionOptions;   // 定義差のある統計のみ
  decimals: number;                 // 表示桁
  emphasizeOnChange: boolean;       // FR-LAB の指標変化強調
}

export interface ObservationRule {
  id: string;
  when: ObservationCondition;
  message: string;
  humorLevel: HumorLevel;
}

export type ObservationCondition =
  | { kind: "always" }
  | { kind: "control-used"; controlId: string }
  | { kind: "metric-threshold"; metric: string; comparator: Comparator; threshold: number }
  | { kind: "metric-gap"; metricA: string; metricB: string; comparator: Comparator;
      threshold: number; scale: "absolute" | "relative" };
// S1-D2 は `message` を lead / why / checkNext の 3 要素（いずれも必須）へ分解し、
// 条件へ `metric-delta` と 1 段の `all` を追加する。
// `always` は外し、既定文を `InteractiveLesson.fallbackObservation` へ分ける
// （`docs/design/s1-d2-lesson-template-spec.md` 5.2、5.4、5.5、5.7）。

export type Comparator = ">" | ">=" | "<" | "<=";

export interface PitfallScenario {
  id: string;
  label: string;
  controlId: string;
  expectedEffect: string;
  warningLabel?: string;                 // トーン方針書 7.2 の警告ラベル
  organization?: FictionalOrganization;  // トーン方針書 7.1 の許可リスト
  conclusionFlipNotice?: string;         // 結論反転の通知（FR-PIT-008）
  // S1-D2 はこの項目を廃し、検出条件と通知文を組にした `conclusionFlip` へ置き換える
  // （`docs/design/s1-d2-lesson-template-spec.md` 6.2）。通知文だけでは出す条件が定まらないためである
}

export type FictionalOrganization =
  | "excel-police-qc"            // Excel 警察 QC 課
  | "denominator-preservation"   // 分母保全機構
  | "outlier-committee";         // 外れ値管理委員会
```

`MetricDescriptor.statistic` は `analysis-core` が公開する列挙であり、教材は計算式ではなく計算キーで指標を指す。
UI とコンテンツが統計式を持たない状態（技術仕様書 6.2）を、スキーマの側から強制するための設計である。

`ObservationCondition` を宣言的な判別可能ユニオンに限ったのは、観察メッセージの出し分けを式の評価ではなく構造の照合で行うためである。
表現力は落ちるが、実行時評価を持ち込まずに済み、条件の参照先（`metric`、`controlId`）を静的に検査できる。
その検査は S1-D2 の `CONTENT-REF-002` が実体を与える（5.2）。

S1-D4（`docs/design/s1-d4-distribution-chart-spec.md` 9 章）が追加する `ChartDescriptor` と `ChartOverlayRef` も同じ方針に従う。
図に引く線は `ChartOverlayRef` で宣言し、`metric` は `metrics[].id` を指す。
描画側は値を受け取るだけで、平均も標準偏差も計算しない（同 spec 4.2、ADR-003）。

MVP の架空組織を型で 3 つに閉じたため、front matter 側は型検査だけで品質ゲート 13 を満たす。
Markdown 本文に現れる組織名は、拡張候補 7 組織の語を含む正規表現で別途検査する（5.2 のゲート 13）。

`decimals` は教材ごとに指定する必須項目である。
表示桁と丸め規則の全体方針は OD-008 として決着済みで、正典は `docs/design/s1-d1-descriptive-api-spec.md` 8 章にある（2026年8月2日にオーナーが条件付き承認）。

同 8.3 が統計量の種類ごとの既定桁を定めたため、v0 で既定値を置けなかった理由（決定後に全教材を書き換えることになる）は解消している。
それでも `decimals` を必須のまま維持するのは、既定が固定小数桁でありデータのスケールに追従しないためである（同 8.6、D1-16）。
スケールへ追従する規則 B は S5-D1 の CSV プロファイルが入ってから実装し、同じ PR で `decimals` を任意項目へ緩める。

### 4.7 数式の持ち方と表示レベル

```ts
export type FormulaLevel = "none" | "diagram" | "practical" | "detailed";

export interface FormulaDefinition {
  id: string;
  label: string;
  notation: "plain" | "unicode-math";
  levels: {
    none: string;        // 数式を使わない説明。必須
    diagram?: string;    // 図解の説明文
    practical?: string;  // 実務式
    detailed?: string;   // 詳細な定義
  };
  variables: FormulaVariable[];
  sourceRefIds: ReferenceId[];
}

export interface FormulaVariable {
  symbol: string;
  meaning: string;
  unit?: string;         // アクセシビリティ要件 11.4 の読み上げに使う
}
```

数式表示レベルは 4 段階（FR-COM-007）だが、必須は `none` だけとする。
指定のないレベルは直近下位のレベルへフォールバックする。
`none` を必須にしたのは、数式なしで理解できる説明を先に置くという要件 8.3 を、スキーマの側で担保するためである。

数式のレンダリングライブラリは MVP で採用しない（技術仕様書 4 章のランタイム MDX 不採用と同じ理由による）。
`notation` が `unicode-math` の場合も、Unicode 文字による平文であり、実行時に評価しない。

Markdown 本文で数式を示すときは、次のフェンスだけを使う。

````text
```qc-formula
formula: <FormulaDefinition.id>
```
````

info string に `math` や `latex` を書かない。
許可外の info string と、存在しない `formula:` 参照は品質ゲート 7 で止める。

### 4.8 技術仕様書 7.2 と 7.3 からの差分

技術仕様書 7.2 と 7.3 は型の例であり、要件 8.1 の必須項目をすべて表現してはいない。
v0 では次を追加した。

| 追加フィールド | 追加した理由 |
|---|---|
| `searchTerms` | 要件 8.1 の「検索語」に対応するフィールドがなかった |
| `caseIds` | 要件 8.1 の「関連相談ケース」に対応するフィールドがなかった |
| `formulas` | 要件 8.1 の「数式、定義」に対応するフィールドがなかった |
| `category` | ネタ濃度の上限判定（トーン方針書 9 章）にカテゴリが必要 |
| `subtitle`（必須化） | 三層タイトル（要件 8.5、トーン方針書 14 章）の説明層 |
| `schemaVersion` | スキーマ移行の検出（技術仕様書 14.3 と同じ考え方） |
| `accessibilitySummary`（`MethodEntry`） | 図を含むカルテの読み上げ代替（要件 11.4） |

いずれも要件を満たすための具体化であり、要件そのものの追加や変更ではない。
技術仕様書 7 章には本書への参照を追記する。

### 4.9 値を段階的に埋めてよい項目

型として全項目を S0 で持たせ、値は段階的に埋める。
ただし「後から必須項目を足すと原稿の全面改稿になる」（`docs/design/task-breakdown.md` 14 章）という理由で S0 に前倒ししているため、空で通してよい範囲を限定する。

- 空配列を許すのは `aliases`、`recipeIds`、`lessonIds`、`caveats` に限る。
  `comparison` は S1-D2（同 spec 3.2）が 1 件以上の必須へ変えた。要件 8.2 の「相棒・代替」が必須項目であるためである。
- 省略可能なのは `funTitle`（`humorLevel` が 0 のとき）、`fallback`、`toolpakPath`、`locator`、`url`、`unit`、`levels` の `none` 以外である。
- それ以外の必須項目は、値が定まらない段階でも暫定文を入れて埋める。
  暫定であることは `contentVersion` に `-draft` 接尾辞を付けて示し、人間レビュー（HG-2）の対象とする。

## 5. コンテンツ品質ゲート

### 5.1 実行仕様

`pnpm validate:content` は `scripts/validate-content.mjs` を実行し、`content/` 配下の全ファイルを検査する。

- 入力：`content/**/*.md` の front matter と本文、および例外登録ファイル `content/gate-exceptions.yml`（5.5）。
- 出力：1 件 1 行のメッセージ。書式は `[<code>] <相対パス>#<フィールドパス>: <何が起きているか>。<どう直すか>` とする。
- 終了コード：`severity` が `error` の指摘が 1 件でもあれば 1、それ以外は 0。
- `--strict` を付けた場合は `warning` も終了コード 1 とする。CI では `--strict` を使う。
- `info` は `--strict` でも終了コードに影響しない。例外登録によって降格した指摘はここへ入る（5.5）。
- 検査は最初のエラーで止めず、全件を出力する。原稿の修正を 1 往復で終わらせるためである。

severity の 3 段階は次の意味を持つ。

- **error**：常に失敗する。例外登録で降格できない。
- **warning**：既定では失敗しないが、`--strict` では失敗する。正当な理由があるものは 5.5 の例外登録で `info` へ降格できる。
- **info**：一覧に出るだけで、終了コードに影響しない。

メッセージは開発者とコンテンツ制作者が読む。
トーン方針書 13.4 のエラーメッセージ方針（利用者を責めない、次の操作を示す）に倣い、原因の指摘と直し方をこの順で並べる。

### 5.2 ゲート一覧

技術仕様書 7.5 の 13 項目を、検査可能な述語として展開する。
「合格条件」が真のとき合格である。

| # | ゲート | 対象 | 合格条件 | severity | コード |
|---|---|---|---|---|---|
| 1 | 必須項目欠落 | Method、Lesson | 4.3 と 4.4 の必須フィールドが存在し、文字列が空白のみでなく、必須配列が 1 件以上である | error | `CONTENT-REQ-001` |
| 2 | 存在しない関連 ID | 全 ID 参照 | `companions`、`alternatives`、`caseIds`、`lessonIds`、`recipeIds`、`methodIds`、`datasetId`、`sourceRefIds`、`excelId` の参照先がコンテンツ集合に存在する | error | `CONTENT-REF-001` |
| 3 | Excel 対応バージョン未指定 | `excel[]` | `kind` が `excel-function` または `toolpak`、あるいは `excel` が 1 件以上のとき、各要素の `versions` が 1 件以上である | error | `CONTENT-EXCEL-001` |
| 4 | 弱点、リスク未記入 | `risks[]` | 1 件以上あり、各要素の `statement` と `mitigation` が空でない | error | `CONTENT-RISK-001` |
| 5 | 相棒手法未登録 | `companions[]` | 1 件以上あり、自己参照を含まず、各 `reason` が空でない | error | `CONTENT-PAIR-001` |
| 6 | 参考資料未登録 | `references[]`、`formulas[]` | `references` が 1 件以上あり、全 `sourceRefIds` が `references` の `id` 集合に含まれる | error | `CONTENT-SRC-001` |
| 7 | 数式コードブロックの不正 | 本文 | `qc-formula` フェンスが閉じており、`formula:` の参照先が `formulas[].id` に存在し、`math` や `latex` などの許可外 info string を使っていない | error | `CONTENT-MATH-001` |
| 8 | 同じ ID の重複 | 全ファイル | `id` がコンテンツ全体で一意であり、ファイル名の slug が `id` の接頭辞以降と一致する | error | `CONTENT-DUP-001` |
| 9 | 検索語の重複 | `aliases`、`searchTerms` | 正規化後の語が同一エントリ内で重複しない | error | `CONTENT-TERM-001` |
| 9b | 検索語の表記揺れ | `aliases`、`searchTerms` | 正規化後の語が別エントリと衝突しない。衝突は同義語辞書での明示を促す | warning | `CONTENT-TERM-002` |
| 10 | アクセシビリティ要約未記入 | Lesson、Method | Lesson は `accessibilitySummary` が空でない。Method は図やグラフを含む場合に空でない | error | `CONTENT-A11Y-001` |
| 11a | `humorLevel` 未指定 | Method、Lesson | `humorLevel` が 0 から 4 の整数である | error | `CONTENT-HUMOR-001` |
| 11b | ネタ濃度の上限超過 | Method、Lesson | `humorLevel` が 3.2 の表のカテゴリ上限以下である | error | `CONTENT-HUMOR-002` |
| 11c | ネタ濃度の下限未満 | Method、Lesson | `humorLevel` が 3.2 の表のカテゴリ下限以上である | warning | `CONTENT-HUMOR-003` |
| 12a | 正式名未設定 | `name` | `name` が空白のみでない | error | `CONTENT-TITLE-001` |
| 12b | ネタ名のみ | `funTitle` | `humorLevel` が 1 以上なら `funTitle` が空でなく、`name` と異なる | error | `CONTENT-TITLE-002` |
| 12c | 説明タイトル未設定 | `subtitle` | `subtitle` が空白のみでなく、`name` と異なる | error | `CONTENT-TITLE-003` |
| 13a | MVP 対象外の架空組織 | front matter、本文 | 出現する組織名がトーン方針書 7.1 の MVP 3 組織のみである | error | `CONTENT-ORG-001` |
| 13b | 組織の混在 | 1 教材 | 1 つの教材に登場する組織が 1 つ以下である | warning | `CONTENT-ORG-002` |

S1-D2（`docs/design/s1-d2-lesson-template-spec.md` 9.1）は教材テンプレートの検査として 6 件を追加する。
`CONTENT-LESSON-001`（本文の見出し構成）、`CONTENT-LESSON-002`（観察文の 3 要素が空白のみでない）、`CONTENT-REF-002`（教材内部の `metric` と `controlId` の解決）、`CONTENT-DUP-002`（教材内の識別子の一意性）、`CONTENT-HUMOR-004`（要素のネタ濃度）、`CONTENT-PIT-001`（参照カルテの `risks`）である。
ゲート 2 が扱うのはコンテンツ間の ID 参照までであり、教材内部の識別子の解決と一意性は `CONTENT-REF-002` と `CONTENT-DUP-002` が担う。

S1-D3（`docs/design/s1-d3-excel-workshop-spec.md` 10.1）はゲート 3 を再定義し、Excel 工房の検査として 5 件を追加する。
再定義後のゲート 3 は、版の列挙ではなく機能フラグ `support.requires` の存在と、そこから導出した対応版が空でないことを見る。
追加分は `CONTENT-EXCEL-002`（バージョン別代替の欠落）、`CONTENT-EXCEL-003`（引数ラベルと数式の不一致）、`CONTENT-EXCEL-004`（操作手順の経路欠落）、`CONTENT-EXCEL-005`（挙動事例の出所欠落）、`CONTENT-EXCEL-006`（種別と置き場の不一致）であり、いずれも error である。
あわせてゲート 2 の解決対象へ `MethodEntry.excelIds` を、ゲート 8 の対象へ `ExcelGuideEntry` を加える。

S1-D4（`docs/design/s1-d4-distribution-chart-spec.md` 9 章）は図の宣言の検査として 2 件を追加する。
`CONTENT-CHART-001`（`charts[]` の `title`、`valueAxisLabel`、`readingHint`、オーバーレイの `label` が空白のみでない）と、`CONTENT-CHART-002`（ひげの倍率が有限かつ正である。同 spec 6.2.1）である。
あわせて `CONTENT-REF-002` の解決対象へ `charts[].overlays[].metric` を、`CONTENT-DUP-002` の一意性検査へ `charts[].id` と `charts[].overlays[].id` を加える。

`caseIds`、`datasetId`、`recipeIds` の参照先は、Markdown コンテンツの ID と `content/known-ids.yml` に登録した ID の和集合から解決する。
`known-ids.yml` に登録できる接頭辞は `case:`、`dataset:`、`recipe:` に限り、Method と Lesson は必ず実体の Markdown から解決する。

ゲート 9 を重複と表記揺れに分けたのは、両者の正しさが異なるためである。
同一エントリ内の重複は書き間違いだが、別の手法が同じ現場語を持つことは正当であり、検索側の同義語辞書で解く問題になる。

ゲート 11c と 13b を警告にとどめたのは、いずれも表現上の目安であり、原稿を止める理由にならないからである。

ただし CI は `--strict` で走るため、警告のままでは正当なコンテンツも公開できない。
9b、11c、13b の 3 件は、次節の例外登録によって `info` へ降格できる warning とする。

### 5.3 例外の登録

`--strict` で失敗する warning のうち、原稿として正当なものを機械可読に登録する。
登録先は `content/gate-exceptions.yml` とし、次の構造を持つ。

```yaml
exceptions:
  - code: CONTENT-TERM-002
    target: "method:defect-rate"
    scope: "不良率"          # 任意。コード固有の絞り込み（衝突語、組織名など）
    reason: "件数比較の現場語として不良率と歩留まりの双方から引かれるため、衝突は意図したもの"
    approvedBy: "owner"
    approvedAt: "2026-07-27"
```

規則は次のとおりとする。

- 登録できるのは `severity` が `warning` のコードだけである。
  `error` のコードを登録した場合は、登録そのものを `CONTENT-EXC-001`（error）で失格させる。
  形式の不備（必須項目欠落、日付書式違反）も同じコードで扱う。
- 登録された指摘は `info` へ降格し、`--strict` でも終了コードに影響しない。
- どの指摘にも一致しない登録は `CONTENT-EXC-002`（warning）で報告する。
  原稿を直した後も例外が残り続けると、抑制の範囲が実態より広がるためである。
- `reason` は空にできない。
  抑制の判断はコンテンツ制作者の判断であり、人間レビュー（HG-2）の対象として理由を残す。

9b（検索語の衝突）については、例外登録のほかに同義語辞書へ登録する道もある。
`content/glossary/synonyms.yml` に衝突語と参照先を書いた場合、その語は衝突として報告しない。

```yaml
synonyms:
  - term: "不良率"
    methodIds: ["method:defect-rate", "method:yield"]
    note: "分母の取り方で指す指標が変わるため、検索では両方を候補に出す"
```

同義語辞書の完全な仕様（スコアリング重み、展開規則）は S3-D1 が持つ。
v0 で定めるのは、衝突を明示するために必要な上記 3 項目だけである。
検索側の仕様を先取りすると、S3-D1 との二重定義になる。

### 5.4 正規化の定義

ゲート 9 と 9b の正規化は、検索側（S3-D1）と同じ手順を使う。
v0 では次の 4 段階とし、S3-D1 が拡張する。

1. Unicode NFKC 正規化
2. 英字を小文字化
3. 前後の空白を除去し、連続する空白を 1 文字へ畳む
4. 全角と半角の記号を半角へ統一

かなとカタカナの相互変換、送り仮名の揺れ吸収は S3-D1 の範囲とする。
検索の正規化を検証側で先に固めてしまうと、後から検索仕様が変わったときに二重定義になる。

### 5.5 S0 での適用範囲

S0 のコンテンツは教材「平均と中央値」1 本と、それが参照する指標カルテだけである。
このとき次が成り立つことを S0-I2 の受入条件とする。

- 全 13 ゲートが実装され、正しい 1 本が `--strict` で終了コード 0 になる。
- 各ゲートについて、意図的に壊した入力が該当コードで検出される単体テストがある。
- 参照切れ、ID 重複、ネタ濃度上限超過の 3 件は、複数ファイルにまたがる検査であることをテストで示す。
- 例外登録（5.3）が実装され、9b、11c、13b を登録した入力が `--strict` で終了コード 0 になる。
  `error` コードの登録が `CONTENT-EXC-001` で失格し、一致しない登録が `CONTENT-EXC-002` で報告されることをテストで示す。

## 6. `AnalysisResult<T>`

### 6.1 型

```ts
export interface AnalysisResult<T> {
  value?: T;
  warnings: AnalysisWarning[];
  assumptions: AssumptionStatus[];
  diagnostics: DiagnosticValue[];
  metadata: CalculationMetadata;
}
```

技術仕様書 9.1 の形をそのまま採る。
`warnings`、`assumptions`、`diagnostics` は空配列を許すが、省略は許さない。
呼び出し側が `undefined` 判定を書かずに済ませるためである。

### 6.2 不変条件

実装とゴールデンテストが共通で守る条件を、契約として明示する。

- `value` が省略されるのは、計算が定義されない場合に限る。
  そのとき `warnings` に `severity` が `error` の要素が 1 件以上含まれる。
  逆に `severity` が `error` の警告があるとき、`value` は省略される。
- `value` の内部に `NaN` と `Infinity` を含めない。
  個別の統計量が定義されないときは `null` を入れ、理由を `warnings` に載せる。
  不正条件を `NaN` だけで返さないという原則（技術仕様書 9.1）を、値の側から検査可能にしたものである。
- 入力配列を変更しない。
  並べ替えが必要な計算は複製してから行う。
- 同じ入力と同じオプションからは同じ出力が得られる。
  乱数を使う計算は `metadata.randomSeed` に種を記録する。
- 欠損処理を暗黙に行わない。
  欠損を含む入力に対する挙動は、呼び出し側が `MissingPolicy` で明示する。

### 6.3 `AnalysisWarning` と 4 要素

```ts
export type Severity = "error" | "warning" | "info";

export interface AnalysisWarning {
  code: DiagnosticCode;
  severity: Severity;
  what: string;                        // 何が起きているか
  impact: string;                      // 結果へどんな影響があるか
  checkPoints: string[];               // 何を確認すべきか
  alternatives: AlternativeSuggestion[]; // 代わりに使える方法
  detail?: Record<string, SerializableValue>;
}

export interface AlternativeSuggestion {
  label: string;
  reason: string;
  methodId?: MethodId;
}
```

要件 13.3 の 4 要素を、そのままフィールドに割り当てた。
`what` と `impact` は空文字を許さず、`checkPoints` は 1 件以上とする。

`alternatives` は空配列を許す。
ただし診断コードのレジストリが `requiresAlternative` を真としているコードでは、空配列を単体テストで失格とする。
要件 13.2 の統計警告（サンプル数が少ない、正規性を仮定している、外挿範囲など）はすべて真とする。
代替手法が実在しない状況で空欄を埋めさせると、意味のない案内文が量産されるため、一律必須にはしない。

警告文は `analysis-core` 内のレジストリで組み立て、完成した文字列として返す。
UI は文字列を表示するだけで、統計的な判断を持たない（技術仕様書 6.2）。
数値を含む文（「n = 8 は目安の 30 を下回っています」など）は、レジストリ側の関数がテンプレートと `detail` から生成する。
関数は Worker 境界を越えないため、シリアライズ可能性の制約（3.3）に反しない。

警告文はコンテンツではなくコードに置くため、`validate:content` の検査対象にならない。
トーン方針への適合は人間レビュー（HG-2）で確認する。
警告文を `content/` へ移すかどうかは、警告の本数が増える S1 で判断する（11 章）。

### 6.4 `AssumptionStatus`

```ts
export type AssumptionId = string;   // "assume:normality" など

export type AssumptionState =
  | "satisfied" | "violated" | "unverified" | "not-applicable";

export interface AssumptionStatus {
  id: AssumptionId;
  label: string;
  state: AssumptionState;
  basis: string;              // 判定の根拠、または未判定の理由
  code?: DiagnosticCode;
}
```

既定は `unverified` とする。
正規性のように自動判定しない仮定を `satisfied` として返すと、断定を避けるという要件 8.3 と 9.6 に反する。
`unverified` のときも `basis` を必須にし、「本ツールは正規性検定を行わないため未判定」のように理由を書く。

`AssumptionId` のレジストリは `analysis-core` が持ち、コンテンツの `Assumption.id`（4.5）はここから選ぶ。
S0 で定義するのは `assume:no-missing`、`assume:numeric-scale`、`assume:independent-observations`、`assume:normality` の 4 件とする。

### 6.5 `DiagnosticValue`

```ts
export interface DiagnosticValue {
  id: string;                  // "diag:sample-size" など
  label: string;
  value: number | string | boolean | null;
  unit?: string;
  interpretation?: string;
  code?: DiagnosticCode;
}
```

`diagnostics` は判断の材料であり、警告のように必ず表示されるとは限らない。
サンプル数、欠損数、除外件数、条件数のような値を入れ、UI は詳細表示で使う。

### 6.6 `CalculationMetadata` と監査項目の分担

```ts
export interface CalculationMetadata {
  contractVersion: string;      // DATA_CONTRACT_VERSION
  engineVersion: string;        // analysis-core の版
  calculatedAt: string;         // ISO 8601
  statistic: StatisticKey;
  definitionMode: DefinitionModeTag;
  excelVersion?: ExcelVersion;
  missingPolicy: MissingPolicy;
  input: InputSummary;
  parameters: Record<string, SerializableValue>;
  randomSeed?: number;
  durationMs?: number;
}

export interface InputSummary {
  rowCount: number;
  usedCount: number;
  missingCount: number;
  excludedCount: number;
  columnRoles: Record<string, ColumnRole>;   // 列名から役割へ
}

export type MissingPolicy = "reject" | "omit" | "pairwise" | "listwise";
```

`InputSummary` に元データのセル値を入れない（技術仕様書 22.1）。
`parameters` には規格値や分位数の指定など、利用者が入力した計算条件を入れる。
これはセル値ではなく計算条件であり、再現性のために記録する必要がある。

要件 11.8 の監査項目 10 件は、計算単位とワークスペース単位に分かれる。
どちらが持つかを決めておかないと、同じ情報が二か所に書かれる。

| 要件 11.8 の項目 | 保持する層 |
|---|---|
| 分析日時 | `CalculationMetadata.calculatedAt` |
| 計算エンジン版 | `CalculationMetadata.engineVersion` |
| 使用した手法 | `CalculationMetadata.statistic` |
| 列割り当て | `CalculationMetadata.input.columnRoles` |
| 規格値 | `CalculationMetadata.parameters` |
| 欠損処理 | `CalculationMetadata.missingPolicy` |
| サンプリング、集約の有無 | `CalculationMetadata.parameters` |
| アプリ版 | ワークスペース（S5-D2） |
| フィルタ条件 | ワークスペース（S5-D2） |
| 除外条件 | ワークスペース（S5-D2。件数のみ `input.excludedCount` に写す） |

`MissingPolicy` に既定値を置かない。
呼び出し側が必ず指定する型にすることで、欠損処理を暗黙に行わないという原則を型で強制する。
S0 で使うのは `reject` と `omit` の 2 値であり、`pairwise` と `listwise` は多変量を扱う S2 以降で用いる。

### 6.7 S0 の `DescriptiveSummary`

```ts
export type StatisticKey =
  | "count" | "missing-count" | "mean" | "median"
  | "sample-variance" | "population-variance"
  | "sample-stddev" | "population-stddev"
  | "min" | "max" | "range" | "interquartile-range" | "sum"
  | "descriptive-summary";

export interface DescriptiveSummary {
  count: number;
  missingCount: number;
  sum: number | null;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  range: number | null;
  interquartileRange: number | null;
  sampleVariance: number | null;
  populationVariance: number | null;
  sampleStdDev: number | null;
  populationStdDev: number | null;
}
```

要件 9.1 の基本統計のうち、S0 で実装するのは上記のみとする。
DEV-651 の教材で表示する IQR は S0 へ前倒しし、Hyndman–Fan type 7（Excel の `PERCENTILE.INC` と同じ補間）で Q3−Q1 を計算する。
最頻値、Q1 と Q3 の個別値、任意パーセンタイル、MAD、変動係数、歪度、尖度は S1-I1 で型ごと追加する。

未実装の項目を型に置いて `null` を返す方式は採らない。
`null` の意味を「データ上定義されない」に一本化しないと、教材の表示側が未実装と未定義を区別できなくなる。
型の追加は破壊的変更になるが、S0 時点の消費側は `apps/web` の 1 画面だけであり、S1-I1 と同じ PR で追随できる。

標本と母集団の式は別フィールドに分ける（技術仕様書 9.1）。
分散と標準偏差は Welford 法で計算する（技術仕様書 9.3）。
アルゴリズムの選択と期待値の出所は S0-D3 のゴールデンテスト基盤 spec が扱う。

## 7. エラーと警告のコード体系

### 7.1 書式

```text
<DOMAIN>-<SUBJECT>-<NNN>
```

- `DOMAIN`：3 文字から 8 文字の英大文字。発生する領域を示す。
- `SUBJECT`：2 文字から 8 文字の英大文字と数字。領域内の主題を示す。
- `NNN`：3 桁の連番。同一 `DOMAIN-SUBJECT` 内で 001 から採番する。

正規表現は `^[A-Z]{3,8}-[A-Z0-9]{2,8}-[0-9]{3}$` とする。
技術仕様書 22.3 の既存 8 コードはこの書式に適合しており、そのまま引き継ぐ。

```ts
export type DiagnosticCode = string;   // 上記の正規表現に適合する文字列

export interface DiagnosticDefinition {
  code: DiagnosticCode;
  severity: Severity;
  requiresAlternative: boolean;
  summary: string;                     // 一覧表示と診断書き出し用の短い説明
}
```

コードは一度公開したら意味を変えない。
不要になったコードは削除せず、レジストリに `deprecated` 印を付けて残す。
利用者が控えたコードや、書き出した診断情報（技術仕様書 22.2）が過去の意味で読まれるためである。

### 7.2 ドメインの割り当て

| ドメイン | 対象 | 所有 | 決めるタスク |
|---|---|---|---|
| `LOC` | ローカル起動、固定ポート | `scripts/` | S0-D2 |
| `DATA` | 入力データの形式と型 | `apps/web` | S5-D1 |
| `STAT` | 統計計算一般 | `analysis-core` | 本書、S1-D1 |
| `REG` | 回帰分析 | `analysis-core` | S4-D1 |
| `CAP` | 工程能力 | `analysis-core` | S2-D2 |
| `CHART` | グラフ、管理図 | `apps/web` | S1-D4 |
| `SEARCH` | 検索、索引生成 | `apps/web` | S3-D1 |
| `CONTENT` | コンテンツ品質ゲート | `content-schema` | 本書 |
| `STORE` | IndexedDB、保存 | `apps/web` | S5-D2 |
| `EXPORT` | 書き出し | `apps/web` | S5-D3 |
| `PORTABLE` | 携帯版 | `apps/web` | S7-D1 |
| `APP` | アプリ全般 | `apps/web` | 本書（`APP-CONTRACT-001`）以降は各実装 Issue |
| `GOLD` | ゴールデンテストのランナーと期待値データ | `tests/golden` | S0-D3 |

コードの実体は所有パッケージのレジストリファイルに置く。
本書は書式とドメインの割り当てだけを定め、各コードの定義は所有側の spec と実装が持つ。
全レジストリを結合して重複と書式違反を検査するテストを `analysis-core` に置き、コードの一意性を CI で保つ。

### 7.3 S0 で定義するコード

`analysis-core`（`STAT`）は次の 6 件を定義する。

| コード | severity | 内容 | 代替提示 |
|---|---|---|---|
| `STAT-INPUT-001` | error | 入力が空、または有効な値が 0 件 | 不要 |
| `STAT-MISS-001` | error | 欠損を含むが `MissingPolicy` が `reject` である | 不要 |
| `STAT-NUM-001` | error | 入力に非有限値（`NaN`、`Infinity`）が含まれる | 不要 |
| `STAT-DF-001` | error | 自由度不足（標本分散に必要な 2 件を下回る）。単独の呼び出しで結果を返せない | 不要 |
| `STAT-DF-002` | warning | 自由度不足のため、複合結果の標本分散と標本標準偏差が `null`。ほかの統計量は算出した | 必要 |
| `STAT-SIZE-001` | warning | サンプル数が少ない（S0 の閾値は 30 未満） | 必要 |
| `STAT-CONST-001` | warning | 全要素が同一で、ばらつきが 0 である | 必要 |

`STAT-DF-001` は技術仕様書 22.3 の既存コードであり、意味を変えずに S0 の適用範囲を与えた。

`STAT-DF-002` は S0-D3（`docs/design/s0-d3-golden-test-spec.md` 8.1）で追加した。
6.2 は「`severity` が `error` の警告があるとき `value` は省略される」を双条件として定めているため、
標本が 1 点のときに `STAT-DF-001` を出すと、返せるはずの平均や中央値まで失われる。
複合結果（6.7 の `DescriptiveSummary`）の一部だけが定義されない場合は本コードを使い、
当該フィールドを `null` にする。

`STAT-SIZE-001` は S0-D3（同 8.2）による改称である。
旧称 `STAT-N-001` は `SUBJECT` が 1 文字であり、7.1 の書式に適合していなかった。
閾値 30 は要件 13.2 の目安に基づく S0 の暫定値であり、S1-D1 が再検討する。

`CHART` ドメインの最初の 5 件は S1-D4（`docs/design/s1-d4-distribution-chart-spec.md` 10.2）が定義する。
描画基盤の導入が S2-I3 から S1-I5 へ前倒しされたため、決めるタスクを S2-D1 から移した。

`content-schema`（`CONTENT`）は 5.2 の表に挙げた 19 件と、例外登録の `CONTENT-EXC-001` / `CONTENT-EXC-002`（5.3）の計 21 件を定義する。

ゴールデンテストのランナー（`GOLD`）が定義する 8 件は
`docs/design/s0-d3-golden-test-spec.md` 6.6 にある。

### 7.4 診断情報の書き出し

診断情報（技術仕様書 22.2）にはコードとスタックトレースを含める。
元データのセル値と、利用者が入力した規格値を含めない。
スタックトレースに値が混入しないよう、例外メッセージへ入力値を埋め込まない。

## 8. Excel 互換モードの表現

### 8.1 定義の選択を型で持つ

```ts
export type DefinitionOptions =
  | { mode: "general" }
  | { mode: "excel"; excelVersion: ExcelVersion };

export type DefinitionModeTag = "general" | "excel" | "not-applicable";
```

判別可能ユニオンにしたのは、Excel 互換モードのときバージョンの指定を省けなくするためである。
`PERCENTILE.INC` のような関数はバージョンによって推奨式が変わるため、モードだけを指定して値が定まったつもりになる状態を型で塞ぐ。

### 8.2 定義差のある関数だけが受け取る

一般定義と Excel 互換定義で値が変わる関数だけが `DefinitionOptions` を必須引数に取る。
値が一致する関数は引数を取らず、`metadata.definitionMode` に `not-applicable` を記録する。

```ts
// 定義差がある例（S1-I1 で実装する）
export function quantile(
  values: readonly number[],
  p: number,
  missing: MissingPolicy,
  definition: DefinitionOptions,
): AnalysisResult<number>;

// 定義差がない例（S0-I3 で実装する）
export function mean(
  values: readonly number[],
  missing: MissingPolicy,
): AnalysisResult<number>;
```

引数の既定値を置かない。
既定値を置くと、呼び出し側がどちらの定義で計算したかを読み取れなくなり、ADR-006 の「Excel 互換定義を明示する」が形骸化する。

定義差のある統計の一覧は `analysis-core` の `definitionSensitive` レジストリで管理し、教材の `MetricDescriptor.definition`（4.6）の要否をこのレジストリから検査する。

### 8.3 S0 の 3 関数の判定

| 統計量 | Excel 関数 | 定義差 | v0 の扱い |
|---|---|---|---|
| 平均 | `AVERAGE` | なし | `not-applicable` |
| 中央値 | `MEDIAN` | なし | `not-applicable` |
| 標本標準偏差 | `STDEV.S` | なし | `not-applicable` |
| 母標準偏差 | `STDEV.P` | なし | `not-applicable` |
| IQR | `QUARTILE.INC` | あり | `general` または `excel` を必須指定。S0 は両モードとも Hyndman–Fan type 7 |

IQR を含む `descriptive` は `DefinitionOptions` を必須引数として受け取り、選択したモードを `CalculationMetadata` に記録する。
S0 では `general` と `excel` のどちらも Hyndman–Fan type 7 を使うが、呼び出し側はモードを省略できない。
Q1 と Q3 の個別値や、ほかの補間方式は S1-D1 で扱う。

### 8.4 ゴールデンテストへの引き渡し

定義差のある統計は、`general` と `excel` の両方の期待値を持つ。
期待値 JSON の構造、出所の記録規則、許容誤差の書式は S0-D3 が定める。
本書が渡す前提は次の 2 点である。

- 期待値は `definitionMode` と `excelVersion` の組ごとに独立して持つ。
- Excel 互換定義の期待値は実機の Excel でしか採れないため、人間タスク（S1-H1）の入力になる。

## 9. Web Worker 境界

### 9.1 呼び出し側の非同期 API を S0 で固定する

`analysis-core` の計算関数は同期の純関数とする。
`apps/web` の UI は、行数にかかわらず `AnalysisClient` を通じて非同期に呼び出す。

```ts
export interface AnalysisHandle<T> {
  jobId: string;
  result: Promise<AnalysisResult<T>>;
}

export interface AnalysisClient {
  descriptive(req: DescriptiveRequest): AnalysisHandle<DescriptiveSummary>;
  cancel(jobId: string): void;
}
```

`Promise` を直接返さず、`jobId` を添えたハンドルを返す。
裸の `Promise` では呼び出し側が自分の開始した処理の ID を知れず、9.4 の「再計算時に古い `jobId` をキャンセルする」と「遅延応答を `jobId` で破棄する」を実装できない。
開始、取消、最新判定の 3 つが同じ ID を共有する形にする。

`jobId` は `AnalysisClient` が採番する。
呼び出し側が採番すると、重複した ID が渡されたときの扱いを契約に足すことになる。

キャンセルされた処理の `result` は `AnalysisCanceledError` で reject する。

```ts
export class AnalysisCanceledError extends Error {
  readonly jobId: string;
}
```

`result` は必ず決着する（解決するか reject する）。
キャンセルを `AnalysisResult` の一状態にせず例外側へ置いたのは、キャンセルが統計の結果ではなく制御の結果だからである。
統計的に計算できない入力は 6.2 のとおり `warnings` に載せて解決する。

S0 の時点で UI 側を非同期にしておく理由は、後から Web Worker を挟むと同期前提で書いた呼び出し側をすべて非同期化することになるためである（`docs/design/task-breakdown.md` 14 章）。
実際に Worker を使うかどうかは行数の閾値で切り替えるが、呼び出し側の型は切り替えの影響を受けない。

閾値は 10,000 行とする（技術仕様書 10.1）。

```ts
export const WORKER_ROW_THRESHOLD = 10_000;
```

閾値未満では主スレッドで同期計算し、結果を解決済みの `Promise` で返す。
S0-I5 の教材画面はこの経路だけを使う。

### 9.2 境界を越える型の制約

Worker 境界を越える値は 3.3 の `SerializableValue` に従う。
加えて次を許可する。

- `Float64Array`：数値列の受け渡しに使う。
- `Int32Array` と `Uint8Array`：行 ID とフラグ列に使う。

TypedArray は Worker 境界に限って使い、ワークスペース JSON へ書き出す際は `number[]` へ変換する。
転送（transfer）を使うと元の `ArrayBuffer` が切り離されるため、v0 では転送を使わず複製で渡す。
入力配列を変更しないという不変条件（6.2）を、境界の側でも崩さないためである。
転送の導入は、性能試験（PoC-3）で複製が予算を超えると分かった時点で検討する。

`Error` をそのまま渡さない。
例外は 9.3 の `SerializedError` へ変換する。

### 9.3 リクエストとレスポンスの封筒

```ts
export type AnalysisJobKind = "descriptive" | "profile" | "regress" | "capability" | "correlate";

export interface WorkerRequest<K extends AnalysisJobKind, P> {
  jobId: string;
  kind: K;
  payload: P;
  requestedAt: string;        // ISO 8601
  contractVersion: string;    // DATA_CONTRACT_VERSION
}

export type WorkerResponse<T> =
  | { jobId: string; status: "ok"; result: AnalysisResult<T> }
  | { jobId: string; status: "canceled" }
  | { jobId: string; status: "failed"; error: SerializedError };

export interface SerializedError {
  code: DiagnosticCode;
  message: string;
  stack?: string;
}

export interface DescriptiveRequest {
  values: Float64Array | number[];
  missing: MissingPolicy;
  columnLabel?: string;
  definition?: DefinitionOptions;
}
// S1-D1 は `definition` を必須へ変え、`AnalysisJobKind` へ `"histogram"` と
// `HistogramRequest` を追加する（`docs/design/s1-d1-descriptive-api-spec.md` 9.4）。
// S1-D4 はさらに `"box-plot"` と `BoxPlotRequest` を追加する
// （`docs/design/s1-d4-distribution-chart-spec.md` 12.1）。
```

`kind` は技術仕様書 10.2 の `AnalysisWorkerApi` のメソッド名に対応する。
S0 で実装するのは `descriptive` だけであり、残りは列挙にだけ現れる。

`DescriptiveRequest.definition` は S0 では常に省略する。
S1-D1 が分位数を記述統計へ加える時点で必須化し、そのとき 8.2 の「既定値を置かない」規則を適用する。

`contractVersion` を封筒に入れるのは、ビルド更新の途中で古い Worker が残った場合に検出するためである。
値が一致しないときは `failed` を返し、`APP-CONTRACT-001`（error）で通知する。
このコードは Worker 境界に固有であるため本書で定義し、実体は `apps/web` のレジストリへ置く。

`status` が `failed` になるのは、計算の前提が崩れた場合ではなく、Worker 自体が処理を完了できなかった場合に限る。
統計的に計算できない入力は `ok` で返し、`AnalysisResult` の `warnings` に `error` を載せる（6.2）。
この区別を曖昧にすると、UI が「計算できない」と「壊れた」を同じ扱いで表示することになる。

### 9.4 キャンセルと最新リクエスト

- 長時間処理には `jobId` を付ける（技術仕様書 10.3）。
  UI は `AnalysisHandle.jobId`（9.1）を保持し、これを取消と最新判定の両方に使う。
- 画面移動と再計算のとき、保持していた古い `jobId` を `cancel` へ渡す。
- 最新のリクエスト以外の結果を UI へ反映しない。
  `jobId` の比較は UI 側で行い、Worker からの遅延応答を破棄する。
- キャンセルできない処理が残った場合は Worker を再生成する。
  このとき未決着のハンドルは `AnalysisCanceledError` で reject する。

`jobId` は単調増加する整数の文字列表現とする。
乱数を使わないのは、比較で新旧を判定できるようにするためである。

Worker からの `canceled` 応答（9.3）は、対応するハンドルの `result` を `AnalysisCanceledError` で reject する形へ写す。
封筒は 3 状態を運び、呼び出し側は解決と reject の 2 経路で受ける。

### 9.5 携帯版への影響

フェーズ 2 の携帯版は `file://` から外部 Worker ファイルを読めないため、Worker コードを文字列として内包し `Blob URL` から起動する（技術仕様書 10.4）。
封筒の型は同じものを使い、起動方法だけを差し替える。
起動できない場合は主スレッドで実行し、処理上限を下げる。
この分岐は `AnalysisClient` の内部に閉じ、UI からは見えない。

## 10. 下流タスクの受入条件

### 10.1 S0-I2（`content-schema` と `validate-content.mjs`、DEV-648）

- 4 章の型を TypeScript の型と Zod スキーマで実装し、両者が一致することを型テストで示す。
- 5.2 の全 13 ゲート（コード 19 件）と、5.3 の例外登録のコード 2 件を実装する。
- 各コードについて、失格する入力と合格する入力の単体テストを持つ。
- `pnpm validate:content --strict` が、教材「平均と中央値」とその指標カルテに対して終了コード 0 を返す。
- メッセージが 5.1 の書式に従い、severity の 3 段階が 5.1 の意味どおりに終了コードへ反映される。
- 5.3 の例外登録と同義語登録を実装し、5.5 のテストを持つ。
- 3.1 の ID 書式、3.2 のネタ濃度上限表、4.6 の架空組織 3 件を、この spec の値どおりに実装する。

### 10.2 S0-I3（`analysis-core` 骨格、DEV-649）

- 6.1 の `AnalysisResult<T>` と 6.3 から 6.6 の構成要素を実装する。
- 6.2 の不変条件を、平均、中央値、標準偏差の全関数に対する単体テストで検査する。
  とくに `value` の省略と `error` 警告の同値関係、`NaN` を返さないことを検査する。
- 6.7 の `DescriptiveSummary` を返す `descriptive` と、個別の統計関数を実装する。
- 7.3 の `STAT` コード 6 件と、6.4 の仮定 ID 4 件をレジストリに定義する。
- 3.3 の往復テストを `AnalysisResult` と `CalculationMetadata` に対して持ち、契約の値に `undefined` が現れないことを検査する。
- 8.1 の `DefinitionOptions` を型として公開し、S0 の関数はこれを受け取らない。
- `MissingPolicy` を必須引数とし、既定値を持たせない。
- 期待値の一致は S0-D3 が定めるゴールデンテストで検査する。

### 10.3 S0-D3（ゴールデンテスト基盤 spec、DEV-646）

本書から渡す前提は次の 4 点である。

- 検査対象の関数は 6.7 の統計量であり、戻り値は `AnalysisResult<T>` である。
- 期待値の比較対象は `value` であり、`warnings` と `metadata` は別に検査する。
- 定義差のある統計は `definitionMode` と `excelVersion` の組ごとに期待値を持つ（8.4）。
- 6.2 の不変条件は、期待値の一致とは別の検査項目として扱う。

S0-D3 は完了し、成果物は `docs/design/s0-d3-golden-test-spec.md` と
`tests/golden/descriptive/` の 16 ケースである。
本書に対する差分 3 件（`STAT-DF-002` の追加、`STAT-N-001` の改称、`GOLD` ドメインの追加）は
同 spec 8 章に記録し、本書 7.2 と 7.3 へ反映済みである。

### 10.4 S0-I5（UI シェルと教材画面、DEV-651）

- 統計計算の呼び出しは 9.1 の `AnalysisClient` を経由し、同期呼び出しを書かない。
- `AnalysisHandle.jobId` を保持し、再計算時の取消と遅延応答の破棄に同じ ID を使う（9.4）。
- 指標の表示は `MetricDescriptor.statistic` を通じて行い、UI 側に統計式を実装しない。
- 警告の表示は `AnalysisWarning` の 4 要素をそのまま並べ、UI 側で文面を組み立てない。

## 11. 未決事項と人間ゲート

| 項目 | 扱い |
|---|---|
| 警告文の置き場所 | v0 はコード側のレジストリに置く（6.3）。`content/` へ移すかどうかは、警告の本数が増える S1 で判断する |
| 表示桁と丸め規則（OD-008） | **消化済み**。決定の正典は `docs/design/s1-d1-descriptive-api-spec.md` 8 章（2026年8月2日にオーナー条件付き承認）。`decimals` は規則 B が入るまで必須項目のまま維持する（4.6、同 spec 8.6） |
| Excel 永続版の分類方法（OD-009） | **消化済み**。決定の正典は `docs/design/s1-d3-excel-workshop-spec.md` 3 章（2026年8月2日にオーナー条件付き承認）。`ExcelSupport.versions` の列挙は同 spec 3.2 の機能フラグ（`requires`）へ置き換わる（4.5） |
| 分位数の定義切替 | S1-D1（同 3 章）が確定済み。`DefinitionOptions` へ補間方式を必須項目として足す。v0 は器だけを用意している（8.3） |
| 検索語の正規化の完全な定義 | S3-D1。v0 は 5.4 の 4 段階に限定する |
| 同義語辞書の完全な仕様 | S3-D1。v0 は衝突の明示に必要な 3 項目だけを定める（5.3） |
| 転送（transfer）の採用 | 性能試験（PoC-3）の結果で判断する（9.2） |
| ワークスペース側の監査項目 | S5-D2。分担は 6.6 の表で確定済み |

人間ゲート（`docs/HUMAN_GATES.md`）との関係は次のとおりである。

- HG-2（コンテンツの統計的正しさとトーン適合の最終レビュー）は、本書が定めるスキーマの外側にある。
  品質ゲート 13 件は形式の検査であり、統計的な正しさを判定しない。
  警告文（6.3）と、例外登録の `reason`（5.3）もレビュー対象に含まれる。
- 本書には他の人間ゲートに該当する判断を含まない。

本書は要件とスコープを変更していない。
要件 8.1 の必須項目をフィールドへ写す際に生じた技術仕様書 7 章との差分は 4.8 に記録した。

## 12. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月27日 | 初版。コンテンツスキーマ v0、品質ゲート 13 件の検査述語、`AnalysisResult<T>`、コード体系、Excel 互換モードの表現、Web Worker 境界の型を定義 |
| 0.2-draft | 2026年7月27日 | S0-D3（DEV-646）の指摘 3 件を反映。7.3 へ `STAT-DF-002`（複合結果の一部だけが `null` になる場合の診断）を追加し、書式に適合していなかった `STAT-N-001` を `STAT-SIZE-001` へ改称して閾値 30 を暫定で明記。7.2 へ `GOLD` ドメインを追加 |
| 0.3-draft | 2026年7月30日 | DEV-651 の受入条件に合わせ、IQR を S0 の `DescriptiveSummary` へ追加。Hyndman–Fan type 7 の定義指定、`content/known-ids.yml` による未実装コンテンツ ID の参照解決を追加 |
| 0.4-draft | 2026年8月2日 | OD-008 と OD-009 の消化（2026年8月2日、オーナー条件付き承認）を反映。4.6 の `decimals` の説明を「規則 B が入るまで必須維持」へ改め、11 章の 2 行を消化済みとして各 spec への参照に差し替えた。型そのものの変更はない |
