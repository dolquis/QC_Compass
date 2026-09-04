# QC Compass 技術仕様提案書

| 項目 | 内容 |
|---|---|
| 文書名 | QC Compass 技術仕様提案書 |
| 版 | 1.8（改訂版） |
| 作成日 | 2026年7月23日 |
| 改訂日 | 2026年8月9日 |
| 対象 | ローカル動作するインタラクティブQC・Excel分析Webアプリ |
| 対象環境（フェーズ1） | Windows版Google Chrome / Microsoft Edge（最新版） |
| 対象環境（フェーズ2） | iOS版Safari / Edge（検証実機：iPhone SE 第3世代、iPhone 16 Pro） |
| 配布方針 | 静的サイトファースト。フェーズ1はlocalhost起動、フェーズ2はiOS対応、将来は静的ホスティング公開 |
| 開発体制 | AIエージェント主導（Claude＝設計、Codex＝実装）によるソロ開発 |
| 基礎資料 | ユーザー提供「QC手法・Excel分析手段まとめ」 |

---

## 1. 本書の目的

本書は、QC Compassの企画および要件を実現するための技術構成、アーキテクチャ、データモデル、数値計算方針、ブラウザ対応、ローカル配布、性能、セキュリティ、テスト、ビルド・更新方法を提案するものである。

技術選定では次を重視する。

1. WindowsのChromeおよびEdge（最新版）で安定して完全ローカル動作すること
2. ビルド成果物が静的ファイルのみで完結し、将来そのまま静的ホスティングへ配置できること
3. iOS（Safari/Edge）でも検索・学習・主要シミュレーションを利用できること（フェーズ2）
4. インタラクションが軽快であること
5. 統計計算の正確性と再現性を検証できること
6. QC百科事典としてコンテンツを継続追加できること
7. 外部通信、外部CDN、外部APIを必要としないこと
8. AIエージェントによる実装を機械的に検証できるテスト基盤を持つこと

---

## 2. 技術方針の要約

### 2.1 推奨アーキテクチャ

**クライアントサイドSPA＋独立した統計計算コア＋ローカルコンテンツデータ＋静的ビルド成果物**を採用する。サーバー処理を一切持たないため、同一の成果物をローカル起動、社内配布、静的ホスティングで使い回せる。

```text
                         ┌─────────────────────┐
                         │  コンテンツ原稿      │
                         │ Markdown / JSON      │
                         └──────────┬──────────┘
                                    │ build-time validation
                                    ▼
┌────────────────────────────────────────────────────────────┐
│                    QC Compass Web App                      │
│                                                            │
│  UI Shell  ─  Search  ─  Labs  ─  Excel Guides  ─ Atlas   │
│      │             │            │                          │
│      └─────────────┴────────────┴───────────────┐          │
│                                                 ▼          │
│                                      Analysis Worker       │
│                                      Statistics Core       │
│                                                 │          │
│                              IndexedDB / File Import/Export│
└────────────────────────────────────────────────────────────┘
              │                     │                     │
              ▼                     ▼                     ▼
    Local Static Build     Portable Single HTML     Static Hosting
    localhost（フェーズ1）   iOS向け（フェーズ2）      公開（将来構想）
```

### 2.2 配布形態

#### A. ローカル静的配信版（フェーズ1）

- 固定ポート`127.0.0.1:4280`のローカル静的サーバーを簡易起動（バッチファイル等。15章）
- ChromeまたはEdgeで開く
- 複数ファイル、遅延読み込み、Web Worker、IndexedDBを利用
- 全教材、全分析、履歴保存、大容量データを担当

#### B. iOS向け（フェーズ2）

二経路を実機検証のうえ使い分ける。

- **単一HTML携帯版**：HTML、CSS、JavaScript、主要コンテンツを一つのHTMLへ内包し、`file://`で外部モジュールやJSONを読み込まない。Service Workerを前提としない。検索、主要教材、簡易分析を優先し、永続保存、大容量処理、書き出しは能力検出と実機検証により保証範囲を決める
- **ホスティング経由**：Cの成果物へiOSブラウザ（Safari優先、Edgeでも確認）から通常アクセスする

#### C. 静的ホスティング版（将来構想）

- Aと同一のビルド成果物を無料静的ホスティングサービスへ配置する
- サーバー処理を持たないため、追加開発なしで移行できる
- CSV分析はブラウザ内で完結し、業務データは外部送信されない

### 2.3 中央サーバーを使わない理由への対応

本提案の「localhost」は社内サーバーではない。利用者のPC内だけで動く小さなHTTP配信機能であり、外部端末から接続できない。ブラウザのセキュリティモデル上、`file://`で複数JavaScriptモジュールやJSONを直接読み込むとCORS・オリジン制約を受けるため、PC完全版ではlocalhostを使用する。

---

## 3. 技術スタック

### 3.1 推奨構成

| 領域 | 推奨技術 | 採用理由 |
|---|---|---|
| UIフレームワーク | React 19.2系の最新修正版 | 部品再利用、保守人材、エコシステム、複雑な教材状態管理 |
| 言語 | TypeScript現行安定版 | 型安全、コンテンツスキーマ、数値APIの誤用防止 |
| ビルド | Vite 8.1系 | 高速開発、Rolldownベースの高速ビルド、モダンブラウザ対応 |
| CSS | Tailwind CSS 4系＋CSS Variables | 一貫したデザイン、レスポンシブ、テーマ管理 |
| UIプリミティブ | Radix UI系または同等のアクセシブル部品 | キーボード、フォーカス、ダイアログ等の基盤 |
| ルーティング | 軽量なクライアントルーター | 教材ID、検索条件、戻る操作の維持 |
| 状態管理 | Zustand | 小さく分離しやすいグローバル状態 |
| スキーマ検証 | Zod | コンテンツ、ワークスペース、入力データの検証 |
| グラフ | Apache ECharts 6系（Canvasレンダラのみ） | 散布図、箱ひげ、時系列、レスポンシブ。SVGレンダラは外部通信ゼロのビルド検査を通らないため登録しない（`docs/design/s1-d4-distribution-chart-spec.md` 3.3） |
| 独自図解 | D3の必要モジュール＋SVG/Canvas | 軸、スケール、ドラッグ、教育用独自表現 |
| 表 | TanStack Table系＋仮想スクロール | 大量行、列設定、ソート、アクセシビリティ |
| ストレージ | IndexedDB＋Dexie | 構造化データ、履歴、ワークスペース |
| バックグラウンド計算 | Web Worker＋Comlink | UIを止めずに統計計算 |
| 基本統計 | simple-statisticsを候補 | 読みやすくテストされた基本統計 |
| 確率分布・特殊関数 | @stdlibの必要パッケージを候補 | t、F、正規分布等のCDF・分位点 |
| 線形代数 | ml-matrixを候補 | QR、SVD等を用いた回帰計算 |
| ローカル検索 | MiniSearch等の軽量全文検索 | オフライン、前方一致、曖昧検索、重み付け |
| 単体テスト | Vitest | Viteとの統合、TypeScript対応 |
| E2E | Playwright | Edge相当Chromium、Chrome、画面操作テスト |
| アクセシビリティ | axe-core＋手動試験 | 自動検査と実利用確認 |
| ローカル起動 | Node製の小型静的サーバースクリプト＋起動バッチ | 開発環境と同居し追加ビルド不要。Go製EXEランチャーはフェーズ3候補（15.3） |
| パッケージ管理 | pnpm workspace | モノレポ、重複削減、ロックファイル |

### 3.2 バージョン方針

- 上表のメジャー系統を基準とし、実装開始時に最新の安定・修正版へ固定する
- `package.json`とロックファイルをリポジトリへ含める
- バージョン範囲を広くしすぎず、再現可能なビルドを優先する
- セキュリティ更新は回帰テスト後に取り込む
- ランタイムでCDNからライブラリを取得しない

### 3.3 React Compiler

React Compilerは採用候補とするが、初期実装の必須条件にはしない。

採用手順：

1. 通常ビルドで性能基準を測定する
2. 再レンダリングがボトルネックであることを確認する
3. Compiler有効版でE2E、数値、iOS携帯版を再検証する
4. 改善が明確な場合に正式採用する

数値計算と大量描画の主な負荷はReact外へ分離するため、Compilerなしでも十分な性能を目指せる。

---

## 4. 採用しない、または初期必須にしない技術

| 技術 | 判断 | 理由 |
|---|---|---|
| Next.js等のサーバーフレームワーク | 不採用 | サーバー機能が不要で、ローカル静的配布を複雑にする |
| Electron | 不採用 | 配布サイズが大きく、iOSブラウザとコード経路が分かれる |
| Tauri本体 | 初期不採用 | PC専用アプリになり、ブラウザ利用要件とずれる |
| Pyodide | 初期不採用 | 初期読み込みとメモリが重く、iOS携帯版に不利 |
| WebAssembly全面採用 | 初期不採用 | TypeScriptで十分な範囲が多く、デバッグと単一HTML化を複雑にする |
| Service Worker必須化 | 不採用 | Windowsはlocalhost自体がローカルであり、iOSの`file://`では利用できない |
| CDN | 不採用 | 完全オフライン要件に反する |
| 外部AI API | 不採用 | データ外部送信とオフライン要件に反する |
| ランタイムMDX評価 | 不採用 | セキュリティと単一HTML化を複雑にする |

WebAssemblyは、将来ブートストラップや大規模線形代数でTypeScript実装が性能目標を満たさない場合に、機能単位で遅延導入する。

---

## 5. リポジトリ構成

AIエージェントによるソロ開発では、細かすぎるパッケージ境界の維持が負担になるため、**3パッケージ構成で開始し、肥大したモジュールを後から分離する**方針とする（ADR-009）。

```text
qc-compass/
├─ apps/
│  └─ web/                       Reactアプリ（UI、Worker、検索、Excelガイド、保存形式を内包）
├─ packages/
│  ├─ analysis-core/             統計・QC計算（React/DOM非依存）
│  └─ content-schema/            Zodスキーマ、型、コンテンツ検証
├─ content/
│  ├─ methods/                   指標カルテ
│  ├─ cases/                     相談ケース
│  ├─ lessons/                   直感・落とし穴教材
│  ├─ recipes/                   合わせ技
│  ├─ excel/                     関数・操作
│  ├─ toolpak/                   高度分析ガイド
│  ├─ datasets/                  サンプルデータ
│  └─ glossary/                  用語・同義語
├─ tests/
│  ├─ golden/                    Excel・R等との基準値
│  ├─ browser/                   E2E
│  ├─ visual/                    画面差分
│  └─ performance/               性能試験
├─ scripts/
│  ├─ serve-local.mjs            固定ポートのローカル静的サーバー（15.1）
│  ├─ build-desktop.mjs
│  ├─ build-portable.mjs         フェーズ2
│  ├─ validate-content.mjs
│  ├─ generate-search-index.mjs
│  └─ package-release.mjs
├─ CLAUDE.md                     設計エージェント向け規約（ADR、依存方向、テスト方針）
├─ AGENTS.md                     実装エージェント向け規約（同内容をCodex向けに整理）
├─ pnpm-workspace.yaml
├─ package.json
└─ pnpm-lock.yaml
```

### 5.1 パッケージ分離の基準

次のいずれかを満たしたモジュールは、`apps/web`内から独立パッケージへ分離する。

- 単体テストの実行単位として切り離したい（例：検索エンジン、Excelガイド生成）
- 複数の配布形態から異なる形で参照される（例：携帯版ビルド用のコンテンツコンパイラ）
- AIエージェントへの指示で境界を明示したい規模に達した

分離候補：analysis-worker、simulation-core、chart-components、ui-components、content-compiler、search-engine、excel-guide、workspace-schema

---

## 6. アプリケーションアーキテクチャ

### 6.1 レイヤー

```text
Presentation Layer
  React components / responsive layout / accessibility
        │
Application Layer
  lesson state / navigation / recipe engine / data mapping
        │
Domain Layer
  statistics / QC methods / Excel compatibility / warnings
        │
Infrastructure Layer
  IndexedDB / file import-export / local search / worker bridge
```

### 6.2 依存方向

- UIは統計式を直接実装しない
- 統計コアはReact、DOM、EChartsへ依存しない
- コンテンツはUI実装詳細へ依存しない
- Excel互換定義は統計コアのオプションとして明示する
- Worker境界はシリアライズ可能な型だけを使用する

### 6.3 主要モジュール

#### App Shell

- グローバルナビゲーション
- 検索
- 最近見た項目
- Excelバージョン選択
- 数式レベル選択
- 設定、情報、保存データ削除

#### Lesson Runtime

- 予想
- 操作状態
- 指標計算
- 観察メッセージ
- 落とし穴注入
- ステップ進行
- 初期化、取り消し

#### Recipe Engine

- 手順表示
- 条件分岐
- チェックリスト
- 関連教材への遷移
- 自分のデータ分析への引き継ぎ

#### Analysis Workspace

- データ読み込み
- プロファイリング
- 列割り当て
- 分析選択
- 結果表示
- 警告
- 保存・書き出し

#### Excel Bridge

- 関数式
- バージョン互換
- 分析ツール手順
- Excel出力表との対応
- コピー用数式

バージョン互換の表現（版名ではなく機能フラグで分岐させる方法とExcel永続版の分類）、手順・数式・代替のデータ構造、およびExcel工房の項目を独立したコンテンツ種別として置く判断は`docs/design/s1-d3-excel-workshop-spec.md`（S1-D3 Excel工房データモデルspec）で確定している。

---

## 7. コンテンツアーキテクチャ

### 7.1 基本方針

教材本文をReactコンポーネントへ直書きしない。構造化データと表示部品を分離する。

- 解説文：Markdown
- メタデータ：JSONまたはYAML Front Matter
- シミュレーション：型付きTypeScript設定
- サンプルデータ：CSVまたはJSON
- ビルド時にZodで検証
- ビルド時に検索索引を生成
- 実行時に任意コードを評価しない

本章7.2〜7.5の型は例であり、要件8.1の必須項目を実装可能な形まで具体化した確定版は`docs/design/data-contract.md`（データ契約spec）にある。実装時は同文書を参照する。

### 7.2 Method型の例

```ts
export type HumorLevel = 0 | 1 | 2 | 3 | 4;

export interface MethodEntry {
  id: string;
  kind: "metric" | "chart" | "method" | "excel-function" | "toolpak";
  name: string;              // 正式名（検索・学習の正）
  funTitle?: string;         // ネタ名（トーン方針書14章の三層タイトル）
  subtitle?: string;         // 説明タイトル
  humorLevel: HumorLevel;    // ネタ濃度（トーン方針書9章）
  aliases: string[];
  summary: string;
  problemIntents: string[];
  dataRequirements: DataRequirement[];
  answers: string[];
  cannotAnswer: string[];
  assumptions: Assumption[];
  risks: RiskNote[];
  avoidWhen: string[];
  companions: RelationRef[];
  alternatives: RelationRef[];
  excelIds: ExcelGuideId[];
  lessonIds: string[];
  recipeIds: string[];
  references: ReferenceEntry[];
  difficulty: 1 | 2 | 3 | 4;
  estimatedMinutes: number;
  contentVersion: string;
}
```

### 7.3 Lesson型の例

```ts
export interface InteractiveLesson {
  id: string;
  title: string;             // 正式名
  funTitle?: string;         // ネタ名
  humorLevel: HumorLevel;    // ネタ濃度
  question: string;
  prediction: PredictionStep;
  simulation: SimulationDescriptor;
  metrics: MetricDescriptor[];
  observations: ObservationRule[];
  pitfalls: PitfallScenario[];
  comparison: ComparisonStep[];
  excelLinks: ExcelGuideRef[];
  conclusion: ConclusionBlock;
  accessibilitySummary: string;
}
```

### 7.4 Recipe型の例

```ts
export interface AnalysisRecipe {
  id: string;
  title: string;             // 正式名
  funTitle?: string;         // 作戦名（ネタ名）
  humorLevel: HumorLevel;
  intent: string;
  requiredInputs: InputRequirement[];
  steps: RecipeStep[];
  branches: RecipeBranch[];
  stopConditions: StopCondition[];
  reportChecklist: string[];
}
```

### 7.5 コンテンツ品質ゲート

公開前に自動検査する。

- 必須項目欠落
- 存在しない関連ID
- Excel対応バージョン未指定
- 弱点・リスク未記入
- 相棒手法未登録
- 参考資料未登録
- 数式コードブロックの不正
- 同じIDの重複
- 検索語の重複・表記揺れ
- アクセシビリティ要約未記入
- `humorLevel`未指定、またはカテゴリ別基本レベル（トーン方針書9章）の超過
- ネタ名（`funTitle`）のみで正式名が未設定
- MVP対象外の架空組織名の使用（トーン方針書7.1の許可リストと照合）

「Excel対応バージョン未指定」の検査は、S1-D3（`docs/design/s1-d3-excel-workshop-spec.md` 10.1）で再定義した。版の列挙ではなく、必要な機能の宣言と、そこから導出した対応版が空でないことを見る。同specはExcel工房向けの検査を6件追加し、`CONTENT-EXCEL-001`から`007`までを定義している。

検索索引には正式名、別名、説明を使用し、ネタ名は索引の主キーにしない。

---

## 8. 検索・ナビゲーション設計

### 8.1 検索方式

生成AIを必須にせず、説明可能なローカル検索を行う。

```text
入力文
  ↓
正規化
  ・全半角統一
  ・ひらがな/カタカナ補助
  ・表記揺れ展開
  ・同義語展開
  ↓
全文検索スコア
  ＋目的タグ
  ＋データ型適合
  ＋前提条件適合
  ＋人気相談ケース重み
  ↓
候補ランキング
  ↓
選定理由を生成
```

### 8.2 索引項目

- 名称
- 別名
- 現場語
- 質問例
- 分析目的
- データ型
- 群数
- 時系列の有無
- 分母の要否
- 規格値の要否
- 前提条件
- Excelバージョン
- 難易度

### 8.3 理由表示

検索結果の理由はルールから生成し、ブラックボックス化しない。

例：

```text
設備ごとの不良数を比較したい
  → 生産数が設備ごとに異なる可能性がある
  → 件数より不良率を第一候補にする
  → 時間変化を見るためランチャートを相棒にする
```

### 8.4 検索性能

- 索引はビルド時に生成する
- 初期ロード後は完全ローカル検索
- 1,000項目規模で100ms以内を目標
- iOS携帯版では索引を圧縮または簡略化する

---

## 9. 数値計算エンジン

### 9.1 基本原則

- 純粋関数を中心にする
- 入力配列を勝手に変更しない
- 欠損処理を暗黙に行わない
- 標本と母集団の式を明示的に分ける
- Excel互換定義と一般統計定義を区別する
- 不正条件を`NaN`だけで返さず、構造化エラーを返す
- 計算結果と警告を同時に返す

```ts
export interface AnalysisResult<T> {
  value?: T;
  warnings: AnalysisWarning[];
  assumptions: AssumptionStatus[];
  diagnostics: DiagnosticValue[];
  metadata: CalculationMetadata;
}
```

各構成要素の型、`value`を省略する条件、警告の4要素形式、エラーコード体系、Excel互換モードの表現、Worker境界を越える型は`docs/design/data-contract.md`（データ契約spec）で確定する。

### 9.2 数値表現

- 基本はIEEE 754倍精度の`number`
- 大量数値列は`Float64Array`
- 行IDやカテゴリは別配列に保持する
- 表示時に丸め、内部値は保持する
- Excelの表示丸めと実値の違いを教材でも示す

### 9.3 安定した基本統計

- 合計はKahanまたはNeumaier補償和を検討する
- 分散・標準偏差はWelford法を基本候補とする
- オンライン更新可能な集計器を用意する
- 四分位数・パーセンタイルは定義を明示する
- Excel互換モードでは`PERCENTILE.INC`、`QUARTILE.INC`相当を実装・検証する
- 中央値・分位点は必要に応じてQuickselectを用いる

分位数の補間方式（Hyndman-Fan type 2 / 6 / 7）の指定方法、最頻値・MAD・変動係数・歪度・尖度の定義、ヒストグラムのビン算法、表示桁と丸め規則は`docs/design/s1-d1-descriptive-api-spec.md`（S1-D1 記述統計API拡張spec）で確定する。

### 9.4 回帰分析

#### 推奨アルゴリズム

通常方程式`(X'X)⁻¹X'y`を直接使わず、数値安定性のため次を採用する。

1. フルランク時：QR分解
2. ランク不足または条件数が悪い場合：SVDへフォールバック
3. 列の定数、完全共線性、自由度不足を事前検出

#### 出力

- 係数
- 切片
- 標準誤差
- t値
- P値
- 95%信頼区間
- R²
- 補正R²
- 回帰標準誤差
- F値
- 有意F相当
- 回帰平方和
- 残差平方和
- 自由度
- 予測値
- 残差
- 標準化残差
- レバレッジ
- Cookの距離
- VIF
- 信頼区間
- 予測区間

#### 診断

- 外挿判定
- 説明変数範囲
- 多重共線性
- 残差の扇形
- 曲線パターン
- 時系列順の残差傾向
- 影響点
- 小標本

#### Excel対応

- Excel分析ツールの回帰出力項目と名称を対応付ける
- `LINEST`で返る値との対応表を持つ
- 表示桁差と丸め差を許容し、内部計算値で比較する

### 9.5 検定・ANOVA

- t分布、F分布、正規分布のCDFと分位点をテスト済み実装から利用する
- 対応あり・なしをAPI上で別型にする
- 等分散版とWelch版を分ける
- P値だけでなく差、信頼区間、効果量を返す
- ANOVAは群数、自由度、欠損、定数群を検査する
- 二元配置では主効果と交互作用を分ける

### 9.6 工程能力

- Cp、Cpk、Cpu、Cplを実装する
- 工程安定性は別診断として必ず表示する
- 正規分布仮定の推定歩留まりは仮定を明示する
- 実測歩留まりと推定歩留まりを同じ結果型で比較する
- 非正規工程能力は初期版で自動断定せず、代替手法候補を案内する

### 9.7 管理図

- 中心線、管理限界、規格限界を別モデルとする
- ルール判定は設定可能にする
- I-MRを初期候補とする
- 属性管理図は分母と不良品・欠点の区別を型で表す
- 時系列順序を保持し、シャッフル時は警告する

### 9.8 シミュレーション用乱数

- 再現可能なseed付き疑似乱数を用いる
- 教材URLまたは状態保存にseedを含める
- 正規、対数正規、二峰性、外れ値、ドリフト等を生成できる
- 乱数生成器の版を保存する

---

## 10. Web Worker設計

### 10.1 Workerへ移す処理

- 10,000行超の基本統計
- 回帰、ANOVA、ブートストラップ
- ヒストグラムの大量ビン計算
- 相関行列
- シミュレーション大量生成
- CSV解析の一部
- 検索索引の大規模再構築が必要な場合

### 10.2 メッセージAPI

```ts
export interface AnalysisWorkerApi {
  profileDataset(input: DatasetPayload): Promise<ProfileResult>;
  descriptive(input: DescriptiveRequest): Promise<DescriptiveResult>;
  regress(input: RegressionRequest): Promise<RegressionResult>;
  capability(input: CapabilityRequest): Promise<CapabilityResult>;
  correlate(input: CorrelationRequest): Promise<CorrelationResult>;
  cancel(jobId: string): Promise<void>;
}
```

### 10.3 キャンセル

- 各長時間処理に`jobId`を付ける
- 画面移動・再計算時に古い処理をキャンセルする
- キャンセル不能処理はWorkerを再生成する
- 最新リクエスト以外の結果をUIへ反映しない

### 10.4 携帯版Worker（フェーズ2）

`file://`で外部Workerファイルを読み込まないため、Workerコードを文字列として内包し、`Blob URL`から起動する方式を検証する。利用不可の場合は、携帯版だけ処理上限を下げ、分割実行する。

---

## 11. グラフ・インタラクション設計

### 11.1 描画方式の使い分け

| 用途 | 方式 |
|---|---|
| 一般的な散布図、折れ線、箱ひげ、ヒストグラム | ECharts Canvas |
| 印刷・少数要素・アクセシブルな独自図 | SVG |
| 大量点・ドラッグ中 | Canvas |
| 平均、中央値、規格線の教材 | 1次元の点プロット等は独自SVG。EChartsで描く図の上に引く線と帯は`markLine`／`markArea`で描き、同じ図を二重実装しない |
| 表形式の代替 | HTML Table |

ECharts の同梱方針（バレルimportの禁止、Canvasレンダラのみ、`chart-engine`チャンクの分離）と、ヒストグラム・箱ひげ図・オーバーレイの描画契約は`docs/design/s1-d4-distribution-chart-spec.md`（S1-D4 分布可視化spec）3章・5章から7章で確定する。

### 11.2 操作イベント

- Pointer Eventsを基本とし、マウス・タッチを統一する
- ドラッグ中は`requestAnimationFrame`で描画頻度を制御する
- 計算が重い場合は操作中に近似または部分更新し、操作終了後に厳密計算する
- ドラッグ対象の見た目より広いヒット領域を持たせる
- ピンチズームとページスクロールの競合を避ける

### 11.3 数値の変化表示

- 変化した値を短時間ハイライト
- 増減矢印を併記
- 変更前との差を表示可能
- 色だけに依存しない
- 変化理由をルールベースで文章化

変化理由のルール表現（観察条件6種と、実況文の3要素）と教材の表示テンプレートは`docs/design/s1-d2-lesson-template-spec.md`（S1-D2 教材テンプレートspec）5章・8章で確定する。

### 11.4 大量データ

- 5,000点程度までは原則そのまま描画
- 超過時はLTTB、グリッド集約、ランダムサンプル等を用途別に使用
- 集約した場合は件数と方法を表示する
- 統計計算は全データ、表示だけ集約するモードを区別する

### 11.5 グラフアクセシビリティ

- グラフタイトル、軸名、単位
- 要約文
- 主要値の表
- キーボードで選べる代表点またはデータ一覧
- パターン、線種、記号の併用
- `prefers-reduced-motion`対応

S1時点で必ず満たす最低ラインの6項目と、S6-D1へ送る項目の切り分けは`docs/design/s1-d4-distribution-chart-spec.md` 8章で確定する。

---

## 12. UI設計

### 12.1 デザインシステム

CSS Variablesで次のトークンを管理する。

- 色
- 文字サイズ
- 行間
- 余白
- 角丸
- 影
- 動作時間
- フォーカスリング
- グラフ用記号

配色はテーマとして分離し、色覚多様性と高コントラストを確認する。

### 12.2 PCレイアウト

```text
Header
├─ Global Search
├─ Excel Version
└─ Settings

Main
├─ Left: Controls / Navigation
├─ Center: Interactive Visualization
└─ Right: Metrics / Interpretation / Warnings

Footer or Bottom Drawer
└─ Excel Formula / Advanced Detail / References
```

### 12.3 iOSレイアウト

- 上部：問い、戻る、検索
- 中央：グラフ
- 下部：指標カード
- ボトムタブ：操作、解釈、Excel
- 詳細設定：Bottom Sheet
- 表：カード表示または横スクロール
- 操作中はブラウザのスクロールを必要最小限だけ抑制する

### 12.4 状態管理

状態を次に分ける。

- URLで共有可能な状態：教材ID、シナリオID、タブ
- 一時UI状態：開閉、フォーカス、ホバー
- 教材状態：スライダー、データ点、予想
- ワークスペース状態：入力データ、分析設定
- 永続設定：Excel版、数式レベル、アクセシビリティ

巨大なデータ配列をReact stateへ直接入れず、Workerまたは専用ストアで保持する。

---

## 13. ファイル読み込み・書き出し

### 13.1 読み込み経路

1. クリップボード貼り付け
2. `<input type="file">`によるCSV・TSV選択
3. ドラッグ＆ドロップはPC補助機能
4. JSONワークスペース復元

File System Access APIは便利だが、iOS互換性と安全なコンテキスト要件の差があるため必須にしない。

### 13.2 文字コード

- UTF-8
- UTF-8 BOM
- Shift_JIS
- 自動判定結果を利用者が変更可能
- 文字化けプレビューを表示

### 13.3 CSV解析

- 引用符
- セル内改行
- 区切り文字推定
- 空行
- 末尾区切り
- 大容量はストリームまたはWorker処理を検討
- 最大ファイルサイズを設定可能にする

### 13.4 データ型推定

各列について、先頭だけでなく複数位置を標本し、次を推定する。

- 数値率
- 日時率
- 空欄率
- ユニーク率
- 小数桁
- 単位らしき接尾辞
- カテゴリ候補

推定は確定ではなく、利用者が修正できる。

### 13.5 書き出し

- JSONワークスペース
- CSV UTF-8 BOM
- TSV
- PNG
- SVG
- クリップボード用テキスト

CSV書き出し時、文字列セルが`=`, `+`, `-`, `@`等で始まり、Excel数式として解釈される危険がある場合は、エスケープまたは警告を行う。負の数値は数値型として区別する。

---

## 14. IndexedDB・保存設計

### 14.1 データベース例

```text
qc-compass-db
├─ settings
├─ recentItems
├─ favorites
├─ learningProgress
├─ workspaces
├─ importedDatasets
└─ migrations
```

### 14.2 保存方針

- インポートデータの永続保存は利用者が選択する
- 既定では学習設定と履歴だけを保存し、業務データは一時扱いとする案を推奨する
- 大容量データ保存前に容量を表示する
- 保存失敗時にJSON書き出しを案内する
- 端末ストレージを唯一の正本にしない

### 14.3 スキーマ移行

```ts
export interface WorkspaceEnvelope {
  format: "qc-compass-workspace";
  schemaVersion: number;
  appVersion: string;
  createdAt: string;
  updatedAt: string;
  payload: WorkspacePayload;
}
```

- 読み込み時に版を検査する
- 旧版は段階的に移行する
- 新しすぎる版は読み込まず、明示的に通知する
- 移行前の原文JSONを保持できるようにする

### 14.4 iOS携帯版

`file://`起点のストレージはブラウザ実装差があるため、次の能力検出を行う。

- IndexedDBを開けるか
- 再起動後に残るか
- Blobダウンロードが可能か
- 共有シートへ渡せるか

保存が保証できない場合、画面上に「この版では履歴を保持しない可能性があります」と表示し、JSON書き出しを優先する。

---

## 15. ローカル起動仕様

### 15.1 フェーズ1：簡易起動

フェーズ1の利用者は開発者本人に限られ、Node.js環境が既にあるため、専用EXEは作らず次の構成とする。

```text
start-qc-compass.bat（または.ps1）
  ↓
node scripts/serve-local.mjs
  ・127.0.0.1のみにbind、固定ポート4280
  ・dist/desktop の静的ファイルを配信
  ・ディレクトリ一覧禁止、パストラバーサル防止
  ・MIME Type、CSP等のヘッダー設定
  ↓
既定ブラウザ（またはバッチ内で指定したChrome/Edge）で
http://127.0.0.1:4280 を開く
```

- 管理者権限不要
- ポート使用中は原因と終了手順を表示し、無言で別ポートへ変更しない
- 終了はコンソールウィンドウを閉じるか`Ctrl+C`とし、手順をREADMEに明記する

### 15.2 固定ポートの理由

IndexedDBはオリジン単位で分離される。ポートが変わると別オリジンになり、保存データが見えなくなるため、空いているランダムポートへ自動変更しない。使用中の場合は明確なエラーと終了手順を表示する。

### 15.3 フェーズ3検討：Go製ランチャーEXE

社内展開時に、Node環境のない職場PCへ配布する場合の候補として、Go標準`net/http`中心の小型EXEランチャー案を保持する。

起動フロー案：

```text
QC-Compass.exe起動
  ↓ 二重起動ロック確認
  ↓ appフォルダ・manifest検証
  ↓ 127.0.0.1:4280の空き確認
  ↓ 静的HTTPサーバー起動、/health応答確認
  ↓ ブラウザ起動（Edge→Chrome→既定の順。--appフラグがポリシーで制限される場合は通常タブ）
  ↓ ブラウザ終了またはトレイ操作でランチャー終了
```

必須仕様案：`127.0.0.1`のみにbind、固定ポート、ディレクトリ一覧禁止、`..`によるパストラバーサル防止、MIME Type・CSP等のヘッダー設定、管理者権限不要、最小限のローカルログ、appフォルダ外を配信しない。終了APIを設ける場合はランダムな起動トークンと同一オリジン制約を使用する。

採否は、職場PCでの未署名EXE起動可否（OD-002、PoC-6）の実機検証後に判断する。検証が不合格の場合は、社内で許可された配布手段への静的ファイル配置、または単一HTML版を代替とする。

---

## 16. iOS向けビルド仕様（フェーズ2）

iOS対応は、単一HTML携帯版とホスティング経由（2.2のC）の二経路を実機検証のうえ使い分ける。ホスティング経由は通常のHTTPS配信であり追加ビルドを要しないため、本章では主に単一HTML携帯版を扱う。対象ブラウザはSafariを優先し、Edgeでも確認する。検証実機はiPhone SE（第3世代）を基準とし、iPhone 16 Proでも確認する。

### 16.1 背景

`file://`で開いたHTMLから外部JavaScriptモジュールやJSONを読み込むと、CORSや不透明オリジンの制約を受ける場合がある。したがって携帯版は、外部依存ファイルを持たない一枚岩のHTMLへ変換する。

### 16.2 ビルド方式

- JavaScriptをIIFEまたは同等のクラシックスクリプトへbundle
- CSSを`<style>`へinline
- アイコンをSVGまたはdata URIでinline
- 教材データと検索索引をscript内データとして埋め込む
- WorkerをBlob URLとして生成
- 外部フォント不使用
- dynamic import不使用
- runtime fetch不使用
- Service Worker不使用

### 16.3 携帯版の内容分割

単一HTMLが過大にならないよう、初期版では次を内包する。

- 知りたいことナビ
- QC Atlas主要項目
- ユーザー提供資料由来の主要相談ケース
- 基本統計、相関、Cpk、単回帰の教材
- Excel 2016主要ガイド
- 小規模CSV分析

大容量サンプルデータ、動画、巨大な全百科索引は含めない。

### 16.4 目標サイズ

- MVP携帯版HTML：15MB以下を目標
- 重要画面の操作可能化：対象実機で4秒程度以内を目標
- 画像は原則SVG、WebP、必要最小限
- 解説画像よりインタラクティブ図を優先する

### 16.5 制約検出

起動時に次を確認し、機能バッジへ反映する。

```ts
interface PortableCapabilities {
  indexedDb: boolean;
  workerFromBlob: boolean;
  fileInput: boolean;
  blobDownload: boolean;
  clipboardWrite: boolean;
  persistentStorage: boolean;
}
```

### 16.6 フォールバック

- Worker不可：行数上限を下げ、メインスレッドで分割計算
- IndexedDB不可：セッション内のみ保持
- ダウンロード不可：画面表示とクリップボードを優先
- CSV読込不可：表貼り付けを案内
- 高度分析が重い：PC完全版を案内

### 16.7 実機PoCを必須とする理由

iOSブラウザのローカルHTMLでは、一部のWindow APIが通常配信時と異なる挙動を示した報告がある。仕様だけで判断せず、対象端末と実際の配布手順で受入可否を決める。単一HTML版が不合格の場合は、ホスティング経由を主経路とする。

---

## 17. HTTPヘッダー・CSP

### 17.1 PC完全版

例：

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Cross-Origin-Resource-Policy: same-origin
Cache-Control: no-cache
```

`style-src 'unsafe-inline'`は実装を確認し、可能ならnonceまたは静的CSSへ寄せて縮小する。

### 17.2 iOS携帯版

HTTPヘッダーを設定できないため、`<meta http-equiv="Content-Security-Policy">`を利用する。ただし、Blob Workerやinline bundleに必要な許可だけを限定的に含める。なお、`frame-ancestors`、`report-uri`、`sandbox`等の一部ディレクティブはmeta要素では無効であるため、meta CSPで担保できない項目は設計側（外部参照を持たない構成）で確保する。

### 17.3 通信遮断

- コード上で外部URLを禁止するlintまたはビルド検査を行う
- リリース試験でネットワークログを確認する
- `fetch`ラッパーを設け、許可オリジンを`self`に限定する案を検討する

---

## 18. 性能設計

### 18.1 バンドル予算

#### PC完全版

| 対象 | 目標 |
|---|---:|
| 初期アプリシェルJavaScript | gzip換算700KB以下を目標 |
| 初期CSS | gzip換算100KB以下を目標 |
| 描画基盤チャンク（`chart-engine`） | gzip換算200KB以下を目標 |
| 教材別チャンク | 1チャンクgzip換算350KB以下を目標 |
| 初期検索索引 | 2MB以下を目標 |

JavaScriptとCSSの予算はいずれもgzip換算で読む。`chart-engine`の200KBはECharts 6.1系の実測（gzip 179.52KB）に基づく（`docs/design/s1-d4-distribution-chart-spec.md` 3.5、3.7）。予算の超過はビルド時に検査する。

#### iOS携帯版

| 対象 | 目標 |
|---|---:|
| 単一HTML | 15MB以下 |
| 初回解析・起動 | 4秒程度以内 |
| メモリ | 実機でクラッシュしないことを優先 |

### 18.2 コード分割

PC版では次を遅延読み込みする。

- 回帰・ANOVA
- 管理図
- Gage R&R
- 大規模検索索引
- 描画基盤（ECharts本体と登録モジュールをまとめた`chart-engine`チャンク。`docs/design/s1-d4-distribution-chart-spec.md` 3.6）
- Excel高度分析ガイド

携帯版ではdynamic importを使わず、機能を選別して同梱する。

### 18.3 再計算制御

- スライダー入力はrequestAnimationFrameでまとめる
- 重い計算はdebounceし、操作終了時に確定する
- 同じ入力への計算結果をmemoizeする
- 途中結果を再利用できる集計器を用いる
- グラフの再生成ではなくseries差分更新を優先する

### 18.4 表示行数

- データ表は仮想スクロール
- 初期表示は100行程度
- フィルタ・ソートはWorkerまたは効率的なインデックスを使用
- すべて表示する操作には負荷警告を出す

---

## 19. セキュリティ設計

### 19.1 脅威モデルの主対象

- 読み込んだCSVに含まれる悪意ある文字列
- HTML・スクリプトの注入
- CSV数式インジェクション
- パストラバーサル
- ローカルサーバーの外部公開
- 依存ライブラリの脆弱性
- 巨大ファイルによるメモリ枯渇
- 破損ワークスペース
- 保存データへの意図しない機密保持

### 19.2 対策

- Reactの通常エスケープを使用し、`dangerouslySetInnerHTML`を原則禁止
- Markdownはビルド時に安全化
- 任意JavaScriptを教材から実行しない
- ファイルサイズ、行数、列数に上限
- ZIP形式を扱う将来機能では展開サイズ上限
- Goサーバーは埋め込みまたは許可ディレクトリだけを配信
- LAN向けbind禁止
- 依存監査、SBOM、ライセンス検査
- ワークスペースはZodで厳格検証
- エラーログにセル内容を含めない

### 19.3 外部通信ゼロの検証

- 開発時にブラウザDevToolsで確認
- E2E試験で外部リクエストを失敗扱いにする
- ソース内の`http://`、`https://`参照をビルド時検査する
- 参考リンクはテキストとして表示するか、明示操作でのみ開く設計とし、完全オフライン版ではリンク切れを許容する

---

## 20. テスト戦略

### 20.1 テストピラミッド

```text
                Manual UX / iOS Device
                     Visual E2E
                  Browser Integration
                Domain / Numerical Tests
              Content Schema / Static Checks
```

### 20.2 単体テスト

- 平均、中央値、標準偏差
- 四分位、パーセンタイル
- IQR、MAD
- 相関
- Cp、Cpk
- 歩留まり
- 回帰
- 検定
- 警告ルール
- Excel互換式生成
- 検索ランキング

### 20.3 ゴールデンテスト

基準データを次と比較する。

- Excel 2016または対象職場Excel
- Microsoft 365 Excel
- RまたはPythonの信頼できる実装
- NISTの統計参照データセットを利用可能な範囲で使用

保存するもの：

- 入力CSV
- 期待値JSON
- 計算条件
- 使用ソフトと版
- 許容誤差

### 20.4 回帰分析の必須テスト

- 完全な直線
- ノイズあり
- 切片あり・なし
- 負の傾き
- 定数説明変数
- 完全共線性
- ほぼ共線
- 外れ値
- 高レバレッジ点
- 小標本
- 大きな桁と小さな差
- 欠損
- 外挿判定

### 20.5 ブラウザE2E

- Windows Edge
- Windows Chrome
- 画面幅320、390、768、1280、1920相当
- キーボード操作
- タッチエミュレーション
- CSV読込
- JSON保存・復元
- オフライン起動
- 外部通信なし

### 20.6 iOS実機試験（フェーズ2）

エミュレーションだけで合格にしない。実機はiPhone SE（第3世代）を基準とし、iPhone 16 Proでも確認する。SafariとEdgeの両方で主要項目を確認する。

- ファイルアプリからHTMLを開く
- 縦横回転
- タッチドラッグ
- 文字拡大
- CSVファイル選択
- 書き出し・共有
- 再起動後の保存
- 低電力・メモリ圧迫時
- 5,000点描画

### 20.7 アクセシビリティ

- axe-core
- キーボードのみ
- VoiceOverまたは同等の読み上げ確認
- 色覚シミュレーション
- 200%ズーム
- 動きを減らす設定

### 20.8 性能試験

- 開発PCを基準端末として固定（社内展開時に標準職場PCで再測定）
- iPhone SE（第3世代）を基準実機として固定（フェーズ2）
- 10回以上測定し中央値と上位値を見る
- 初回起動、再起動、教材切替、CSV解析、回帰を測定
- Chrome DevToolsのPerformanceとMemoryを利用

---

## 21. ビルド・リリース

### 21.1 開発コマンド例

```bash
pnpm install --frozen-lockfile
pnpm validate:content
pnpm test
pnpm test:numerical
pnpm build:desktop
pnpm serve:local        # 固定ポートでのローカル起動確認
pnpm build:portable     # フェーズ2
pnpm test:e2e
pnpm package:release
```

### 21.2 PC版ビルド

```text
dist/desktop/
├─ start-qc-compass.bat
├─ server/
│  └─ serve-local.mjs
├─ app/
├─ sample-data/
├─ LICENSES.html
├─ VERSION.json
└─ README.html
```

`app/`以下は静的ファイルのみで完結し、**静的ホスティングへ配置する単位は`app/`の中身だけ**とする。ローカル起動スクリプトは`app/`の外の`server/`へ同梱し、ZIP差し替えによる更新（FR-LOC-006）だけで起動手段がそろう状態にする。フェーズ3でEXEランチャーを採用する場合は、`QC-Compass.exe`を同梱物へ追加する。

配布物のレイアウト、`build:desktop`の手順、ビルド後の検査項目は`docs/design/s0-d2-runtime-foundation-spec.md`（S0-D2 実行基盤spec）7章で確定している。

### 21.3 携帯版ビルド（フェーズ2）

```text
dist/portable/
├─ QC-Compass-Mobile.html
├─ README-iOS.html
└─ VERSION.json
```

可能ならREADMEも単一HTML内に含める。

### 21.4 リリースパッケージ

- `QC-Compass-Windows-vX.Y.Z.zip`
- `QC-Compass-iOS-Portable-vX.Y.Z.zip`（フェーズ2）
- SHA-256チェックサム
- 更新履歴
- ライセンス一覧
- SBOM
- 既知の制約

### 21.5 バージョニング

- アプリ：Semantic Versioning
- コンテンツ：独立バージョン
- ワークスペース：整数スキーマ版
- 統計エンジン：独立バージョン

```json
{
  "appVersion": "1.0.0",
  "contentVersion": "2026.07.1",
  "analysisEngineVersion": "1.0.0",
  "workspaceSchemaVersion": 1
}
```

### 21.6 更新方法

1. 利用者がワークスペースをJSONへ書き出す
2. 旧フォルダをバックアップする
3. 新ZIPを展開する
4. 起動バッチから再起動する
5. 必要に応じてワークスペースを復元する

IndexedDBを継続利用する場合は、同じURLとポートを維持する。

---

## 22. ロギング・診断

### 22.1 原則

- ログは端末内だけ
- 元データのセル値を原則記録しない
- 個人識別情報を収集しない
- 利用者が明示操作で診断情報を書き出す

### 22.2 診断情報

- アプリ版
- ブラウザUser Agent
- `isSecureContext`
- Worker可否
- IndexedDB可否
- メモリ警告
- エラーコード
- スタックトレース
- 直前の画面ID

### 22.3 エラーコード例

| コード | 内容 |
|---|---|
| LOC-PORT-001 | 固定ポート使用中 |
| DATA-ENC-001 | 文字コード判定失敗 |
| DATA-TYPE-002 | 数値列に文字列混入 |
| STAT-DF-001 | 自由度不足 |
| REG-RANK-001 | 説明変数行列がランク不足 |
| REG-EXT-001 | 外挿範囲 |
| STORE-IDB-001 | IndexedDB利用不可 |
| PORTABLE-WORKER-001 | Blob Worker起動不可 |

---

## 23. 技術PoC計画

### PoC-1：ローカル起動と縦切り実装（フェーズ0）

#### 確認内容

- Node製静的サーバー（serve-local.mjs）の固定ポート起動とバッチからの起動
- ChromeとEdgeでの表示
- IndexedDB継続（再起動後に設定が残る）
- 外部通信なし
- 教材「平均と中央値」1本のエンドツーエンド動作（コンテンツスキーマ→ビルド→起動→ゴールデンテスト）

#### 合格条件

- 管理者権限なしで起動
- 10回連続起動成功
- 再起動後に設定が残る
- LAN側から接続不能
- 縦切り教材の数値テストが基準値と一致

### PoC-2：数値計算精度（フェーズ0）

#### 対象

- 標準偏差
- 四分位
- 相関
- Cp・Cpk
- 単回帰
- 重回帰
- t検定
- ANOVA

#### 合格条件

Excelおよび基準系と所定誤差内で一致し、差がある定義は文書化される。

### PoC-3：性能（フェーズ0〜1）

#### データ量

- 1,000行
- 10,000行
- 50,000行
- 散布図5,000点、20,000点

#### 合格条件

- UIが固まらない
- Workerキャンセルが機能する
- 目標時間を大きく超えない
- 集約時に表示上の説明が出る

### PoC-4：コンテンツ量産（フェーズ1）

- 指標カルテ3件
- 直感ラボ2件
- 落とし穴ラボ2件
- レシピ1件
- Excelガイド3件

上記を「AI原稿→人間レビュー（チェックリスト）→自動検査」のパイプラインで追加し、コード変更を最小限にして量産できるかを確認する。1件あたりの制作・レビュー時間を計測し、MVP収録数の妥当性を判断する。

### PoC-5：iOS実機（フェーズ2開始時）

#### 確認内容

- SafariおよびEdgeでのローカルHTML起動
- React
- ECharts
- Blob Worker
- CSV選択
- JSON/CSV書き出し
- IndexedDB
- 縦横レイアウト
- ホスティング経由との動作・体験比較

#### 合格条件

要件定義書のiOS技術検証項目（12.2）を満たす。満たさない項目は携帯版制約として確定し、ホスティング経由またはPC版へ誘導する。実機はiPhone SE（第3世代）を基準とし、iPhone 16 Proでも確認する。

### PoC-6：社内配布方式（フェーズ3着手前）

#### 確認内容

- 職場PCでの未署名EXE起動可否（SmartScreen、AppLocker等の制限）
- 職場ブラウザポリシー（起動フラグ、保存領域、拡張制限）
- 社内で許可されたファイル共有手段への静的ファイル配置

#### 合格条件

いずれかの配布経路が職場環境で成立することを確認し、採用経路をADRとして記録する。EXEが不可の場合は静的ファイル配置または単一HTML版を採用する。

---

## 24. 開発プロセスと実装順序

### 24.1 AIエージェント主導の開発体制

開発はClaude（設計・レビュー担当）とCodex（実装担当）によるバイブコーディングで進める。人間はコードを直接書かず、判断とレビューに集中するため、正しさの検証を機械化する。

- **テストファースト必須**：統計計算はExcel/R/NISTの期待値JSON（ゴールデンテスト）を先に用意し、実装エージェントには「このテストを通すこと」を受入条件として渡す。数値コードの目視レビューは行わない前提で、テストを唯一の防衛線とする
- **CLAUDE.md / AGENTS.md**：ADR-001〜009、レイヤー依存方向（6.2）、禁止事項（外部通信、`dangerouslySetInnerHTML`等）、テスト・ビルドコマンド一覧を記載し、両エージェントが毎回参照する。コンテンツ原稿の生成時は「コンテンツトーン＆ユーモア方針書」（三層タイトル、ネタ濃度基準、架空組織の許可リスト）を必須参照とする。ADRを更新した場合は同一コミットで両ファイルへ反映する
- **CIゲート**：`pnpm validate:content`、`pnpm test`、`pnpm test:numerical`を必須ゲートとし、エージェントの成果物を機械的に検証する
- **小さな単位で依頼する**：1教材、1計算関数、1画面など、テスト可能な単位でタスクを切り、都度検証してから次へ進む

### 24.2 縦切りマイルストーン

スプリント0の完了条件は基盤の網羅ではなく、**教材「平均と中央値」1本がエンドツーエンドで動くこと**とする。コンテンツスキーマ→ビルド→ローカル起動→ゴールデンテストの全パイプラインを最初に貫通させ、構造上の問題を早期に発見する。

### 24.3 スプリント計画

#### スプリント0：基盤＋縦切り1本

- 3パッケージモノレポとCLAUDE.md / AGENTS.md
- ローカル起動スクリプト（serve-local.mjs＋バッチ）
- コンテンツスキーマ
- 分析コア骨格とWorker
- 最小UIシェル
- 教材「平均と中央値」のエンドツーエンド動作（PoC-1）

#### スプリント1：添付資料の基本ケース

- 可視セルコピー
- 平均・中央値
- 標準偏差・IQR
- ±nσ
- パーセンタイル

#### スプリント2：関係性と工程能力

- 散布図
- CORREL
- R²
- Cp・Cpk
- 実測・推定歩留まり

#### スプリント3：検索と百科

- QC Atlas
- 同義語検索
- 指標カルテ
- 合わせ技レシピ

#### スプリント4：回帰分析

- 単回帰
- Excel出力表
- 残差
- 外挿
- 外れ値
- 重回帰導入

#### スプリント5：自分のデータ

- 貼り付け
- CSV
- データ品質検査
- 分析ワークスペース
- JSON保存・復元

#### スプリント6：品質仕上げ（フェーズ1の締め）

- アクセシビリティ
- 性能
- 数値ゴールデン
- セキュリティ
- 配布手順

#### フェーズ2以降

- iOS実機PoC（PoC-5）と単一HTML版／ホスティング経由の実装
- 高度分析の拡充（重回帰本格化、t検定、ANOVA、管理図等）

---

## 25. 技術判断記録

### ADR-001：PC版でlocalhostを使う

**決定**：採用する。

**理由**：`file://`のCORS、JavaScriptモジュール、オリジン、Worker制約を避け、安定した保存領域を確保するため。

### ADR-002：iOS対応は単一HTMLとホスティング経由の二経路とする

**決定**：フェーズ2でPoC前提で採用する。

**理由**：中央サーバーなしでも開ける単一HTML案を保持しつつ、静的ホスティングが利用できる場合は通常HTTPS配信の安定性を優先するため。実機検証の結果で主経路を決める。

### ADR-003：統計計算をUIから分離する

**決定**：採用する。

**理由**：正確性の試験、再利用、Worker化、将来のWASM化を容易にするため。

### ADR-004：Pythonランタイムを初期同梱しない

**決定**：採用しない。

**理由**：初期ロード、メモリ、iOS携帯版サイズを抑えるため。

### ADR-005：検索はルールベースで始める

**決定**：採用する。

**理由**：完全オフライン、選定理由の説明、結果の再現性を優先するため。

### ADR-006：Excel互換定義を明示する

**決定**：採用する。

**理由**：四分位、丸め、回帰出力等で一般実装との差が生じ得るため。

### ADR-007：静的サイトファーストで設計する

**決定**：採用する。

**理由**：「自分専用→会社提案→公開」の段階展開において、同一ビルド成果物をローカル起動、社内配布、静的ホスティングで使い回すため。サーバー処理を持たないことで、展開段階の移行コストをなくす。

### ADR-008：EXEランチャーをフェーズ3へ後送する

**決定**：採用する。

**理由**：フェーズ1の利用者は開発者本人のみでNode.js環境が既にあり、職場PCでの未署名EXE起動可否（OD-002）が未確認のため。検証（PoC-6）前に実装工数を投じない。

### ADR-009：3パッケージ構成で開始する

**決定**：採用する。

**理由**：AIエージェントによるソロ開発では、細かいパッケージ境界の維持コストが高いため。テスト境界や配布形態上の必要が生じた時点で分離する（5.1）。

---

## 26. 既知の制約

1. iOSブラウザでのローカルHTMLは、PCのlocalhost版よりAPI制約が多い可能性がある（フェーズ2で検証）
2. iOS単一HTML携帯版では永続保存を完全保証できない可能性がある
3. 大容量データは端末メモリに依存する
4. Excelと統計ソフトで分位点、丸め、欠損処理等の定義差が生じる場合がある
5. 回帰や検定結果は因果関係や工程原因を自動確定しない
6. xlsx読み込みは初期対象外であり、貼り付け・CSVを中心とする
7. 社内ポリシーでEXE起動が禁止される可能性に備え、EXEランチャーの採否はフェーズ3着手前の検証（PoC-6）で判断し、静的ファイル配置・単一HTML版を代替として保持する

---

## 27. 推奨する最終構成

```text
Windows PC（フェーズ1）
  start-qc-compass.bat → node scripts/serve-local.mjs
    └─ 127.0.0.1:4280
        └─ React + TypeScript SPA
            ├─ ECharts / SVG / Canvas
            ├─ Search Index
            ├─ Content Data
            ├─ Analysis Worker
            └─ IndexedDB

iPhone（フェーズ2）
  経路A: QC-Compass-Mobile.html（単一HTML携帯版）
    └─ Inline React Bundle
        ├─ Core Content
        ├─ Inline Search Index
        ├─ Inline/Blob Worker
        ├─ File API
        └─ Capability-based Storage
  経路B: 静的ホスティングへ通常アクセス（Safari / Edge）

静的ホスティング（将来構想）
  PC版と同一のビルド成果物をそのまま配置
    └─ 分析はすべてブラウザ内で完結し、業務データは外部送信されない
```

すべての系統を同じソースコードと共通コンテンツから生成する。PC版を完全機能の本館、iOS版を現場へ持ち出すポケット図鑑、将来のホスティング版を公開分館として位置づける。建物が増えても、設計図と百科事典の棚は一つである。

---

## 28. 公式参照資料

- [React Versions](https://react.dev/versions)
- [React Compiler v1.0](https://react.dev/blog/2025/10/07/react-compiler-1)
- [Vite 8.1 Announcement](https://vite.dev/blog/announcing-vite8-1)
- [Vite Building for Production](https://vite.dev/guide/build)
- [Apache ECharts](https://echarts.apache.org/)
- [Microsoft Support: Use the Analysis ToolPak to perform complex data analysis](https://support.microsoft.com/en-us/office/use-the-analysis-toolpak-to-perform-complex-data-analysis-6c67ccf0-f4a9-487c-8dec-bdb5a2cefab6)
- [MDN: JavaScript modules](https://developer.mozilla.org/ja/docs/Web/JavaScript/Guide/Modules)
- [MDN: CORS request not HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS/Errors/CORSRequestNotHttp)
- [MDN: Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts)
- [MDN: File API](https://developer.mozilla.org/ja/docs/Web/API/File_API)
- [MDN: IndexedDB API](https://developer.mozilla.org/ja/docs/Web/API/IndexedDB_API)
- [Simple Statistics](https://simple-statistics.github.io/)
- [ml-matrix](https://mljs.github.io/matrix/)
- [stdlib](https://stdlib.io/)
- [Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)

---

## 29. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.9 | 2026年7月23日 | 初版（技術提案版） |
| 1.0 | 2026年7月23日 | レビュー反映。配布形態を静的サイトファースト（ローカル/携帯版/ホスティングの三系統）へ再構成。リポジトリを3パッケージ構成へ簡略化し分離基準を追加。15章をNode製簡易起動＋フェーズ3のEXE検討案へ改訂。iOS対応をフェーズ2の二経路方針へ変更（Safari優先、実機SE第3世代/16 Pro）。PoC計画を再編（PoC-6社内配布検証を新設）。24章にAIエージェント開発プロセスと縦切りマイルストーンを新設。ADR-007〜009を追加。meta CSPの制約注記を追加 |
| 1.1 | 2026年7月24日 | コンテンツトーン＆ユーモア方針書（版1.1）と整合。コンテンツスキーマへ`funTitle`（ネタ名）、`subtitle`、`humorLevel`（ネタ濃度0〜4）を追加。品質ゲートにネタ濃度超過・正式名未設定・許可外組織名の検査を追加。CLAUDE.md / AGENTS.mdの必須参照にトーン方針書を追加 |
| 1.2 | 2026年7月27日 | S0-D2 実行基盤spec（Linear DEV-645）の確定内容を反映。21.2のPC版ビルドレイアウトへ`server/serve-local.mjs`を追加し、静的ホスティングへ配置する単位を`app/`の中身だけと明記。詳細仕様は`docs/design/s0-d2-runtime-foundation-spec.md`を参照 |
| 1.3 | 2026年7月27日 | データ契約spec（`docs/design/data-contract.md`）の新設に伴い、7章と9.1に同文書への参照を追記。型定義そのものの変更はない |
| 1.4 | 2026年7月30日 | 記述統計API拡張spec（`docs/design/s1-d1-descriptive-api-spec.md`）の新設に伴い、9.3に同文書への参照を追記。技術判断そのものの変更はない |
| 1.5 | 2026年7月30日 | 教材テンプレートspec（`docs/design/s1-d2-lesson-template-spec.md`）の新設に伴い、11.3に同文書への参照を追記。技術判断そのものの変更はない |
| 1.6 | 2026年7月31日 | 分布可視化spec（`docs/design/s1-d4-distribution-chart-spec.md`）の新設を反映。3.1のグラフをCanvasレンダラのみへ限定（SVGレンダラは外部通信ゼロのビルド検査を通らない）。11.1のオーバーレイ方式を明記。11.5に同文書8章への参照を追記。18.1へ描画基盤チャンクの予算（gzip換算200KB）を追加し予算表の単位をgzip換算に統一。18.2の遅延読み込み対象を`chart-engine`チャンクへ具体化 |
| 1.7 | 2026年7月31日 | Excel工房データモデルspec（`docs/design/s1-d3-excel-workshop-spec.md`）の新設に伴い、6.3 Excel Bridgeと7.5に同文書への参照を追記。技術判断そのものの変更はない |
| 1.8 | 2026年8月9日 | DEV-702 の実装に合わせ、7.2 の参照を`excelIds`へ移行し、Excel工房データモデルと品質ゲートの記述を現行スキーマへ同期 |
