---
title: "タスク分解と依存関係 — QC Compass"
version: "0.7-draft"
date: "2026-08-02"
language: "ja-JP"
status: "living"
---

# タスク分解と依存関係（S0 から S8）

## 1. 本書の位置づけ

本書は、技術仕様書 24.3 のスプリント計画を、Linear Issue へ落とせる粒度まで分解し、着手順と依存関係を示す設計文書である。
分解の単位は「1 Issue = 1 ブランチ = 1 Draft PR」で回せる大きさに揃えた（`AGENTS.md`「Linear・ブランチ・PR」）。

各タスクを次の 4 種別に区別する。

- **設計**：仕様を確定させるタスク。型、アルゴリズム、境界、検査項目を先に固定する（`agent:claude-design`）。
- **実装**：確定した仕様に従ってコードを書くタスク（`agent:codex-impl`）。
- **人間**：AI セッションでは確定できない判断、または実機を要する検証（`gate:human-required`）。
- **レビュー**：成果物の独立チェックと監査（`agent:claude-review`）。

本書には状態、進捗、優先度、担当の割り当てを書かない。
それらの正典は Linear（project **QC Compass / Interactive QC Analysis MVP**）であり、本書は順序と依存だけを扱う（`AGENTS.md`「Linear・ブランチ・PR」）。
要件そのものの正典は `docs/project/requirements.md`、技術構成の正典は `docs/project/technical-spec.md` であり、本書はその二つを参照するだけで再定義しない。

## 2. 起点

本書は、S0 のうちガバナンス文書、リポジトリ骨組み、CI（dormant guard 付き）の導入が済んだ地点を起点とする（Linear DEV-620 配下）。
`apps/web` と `packages/*` は README のみで、scaffold は未着手である。
したがって最初の実装タスクは monorepo の scaffold であり、それより前に固めるべき仕様が S0 の設計タスクにあたる。

## 3. 読み方

タスク ID は `S<ステージ>-<種別記号><連番>` で表す。
種別記号は設計が `D`、実装が `I`、人間が `H` である。
ステージに属さない継続タスクは `X<連番>` とする。

各表の「依存」列には、先に完了していなければ着手できないタスクの ID を挙げる。
「ラベル」列には Linear の `area:qc-*` と `agent:*` の推奨値のみを書く。
`repo:QC_Compass`、`kind:*`、`type:*` は起票時に `docs/linear-conventions.md` §4 と §13 に従って付ける。

## 4. ステージ間の依存

```mermaid
graph LR
  S0[S0 基盤と縦切り 1 本] --> S1[S1 基本ケース]
  S1 --> S2[S2 関係性と工程能力]
  S2 --> S3[S3 検索と百科]
  S2 --> S4[S4 回帰分析]
  S3 --> S5[S5 自分のデータ]
  S4 --> S5
  S5 --> S6[S6 品質仕上げ]
  S6 --> S7[S7 iOS 対応]
  S6 --> S8[S8 社内提案]
```

S3 と S4 は S2 完了後に並行できる。
ただし S5 の「推奨分析」表示は S3 で作る理由生成ルールを再利用するため、S3 を先に通したほうが手戻りが少ない。

## 5. S0 基盤と縦切り 1 本

S0 の完了条件は基盤の網羅ではなく、教材「平均と中央値」1 本がエンドツーエンドで動くことである（技術仕様書 24.2）。

```mermaid
graph TD
  D1[S0-D1 データ契約 spec] --> D3[S0-D3 ゴールデンテスト基盤 spec]
  D1 --> I2[S0-I2 content-schema 実装]
  D1 --> I3[S0-I3 analysis-core 骨格]
  D2[S0-D2 実行基盤 spec] --> I1[S0-I1 monorepo scaffold]
  D2 --> I4[S0-I4 serve-local と build]
  D2 --> I5[S0-I5 UI シェルと教材画面]
  D3 --> I3
  I1 --> I2
  I1 --> I3
  I1 --> I4
  I2 --> I5
  I3 --> I5
  I4 --> I6[S0-I6 縦切り E2E と外部通信検査]
  I5 --> I6
  I6 --> H2[S0-H2 PoC-1 実機判定]
```

| ID | 種別 | タスク | 依存 | 根拠 | ラベル |
|---|---|---|---|---|---|
| S0-H1 | 人間 | Linear GitHub 連携の遷移先確認、推奨ビュー作成、ブランチ保護設定 | なし | Linear DEV-626、`linear-conventions.md` §7.1.3 / §10 | qc-base |
| S0-D1 | 設計 | データ契約 spec：コンテンツスキーマ v0（Method / Lesson）と `analysis-core` の `AnalysisResult<T>`、警告とエラーコード体系、Excel 互換モードの表現、Web Worker 境界のシリアライズ可能な型 | なし | 技術仕様書 7.2〜7.5 / 9.1 / 10.2 / 22.3、要件 8.1 | qc-analysis, qc-content, claude-design |
| S0-D2 | 設計 | 実行基盤 spec：`serve-local.mjs`（固定ポート、ヘッダーと CSP、パストラバーサル防止、ポート使用中の挙動）、`dist/desktop` レイアウト、`VERSION.json`、UI シェル最小構成と状態分割 | なし | 技術仕様書 15.1〜15.2 / 17.1 / 21.2 / 21.5 / 12.4、FR-LOC-001〜003 | qc-dist, qc-app, claude-design |
| S0-D3 | 設計 | ゴールデンテスト基盤 spec：`tests/golden/` の構成、入力 CSV と期待値 JSON のスキーマ、許容誤差の書式、出所（NIST StRD / R / Excel）の記録規則、`test:numerical` ランナー仕様 | S0-D1 | `AGENTS.md`「実装上の不変条件」、技術仕様書 20.3 | qc-eval, claude-design |
| S0-I1 | 実装 | monorepo scaffold：3 パッケージの `package.json` と `tsconfig`、Vite、Vitest、ルートスクリプト（`validate:content` / `test` / `test:numerical` / `build:desktop` / `serve:local`）定義、CI の dormant guard 解除、依存バージョン固定 | S0-D2 | 技術仕様書 5章 / 21.1 / 3.2、ADR-009 | qc-base, codex-impl |
| S0-I2 | 実装 | `content-schema` の Zod スキーマと `validate-content.mjs`：品質ゲート 13 項目の検査 | S0-D1, S0-I1 | 技術仕様書 7.5、トーン方針書 9 章 / 14 章 | qc-content, codex-impl |
| S0-I3 | 実装 | `analysis-core` 骨格と平均、中央値、標準偏差（Welford 法）、対応するゴールデンテスト | S0-D1, S0-D3, S0-I1 | 技術仕様書 9.1 / 9.3、要件 9.1 | qc-analysis, codex-impl |
| S0-I4 | 実装 | `serve-local.mjs`、起動バッチ、`build:desktop` | S0-D2, S0-I1 | 技術仕様書 15.1 / 21.2、FR-LOC-001〜006 | qc-dist, codex-impl |
| S0-I5 | 実装 | UI シェル最小と教材「平均と中央値」画面：Lesson Runtime、数式表示レベル 4 段階、指標の変化強調 | S0-I2, S0-I3 | 技術仕様書 6.3 / 11.3、FR-COM-007、FR-LAB-001〜004 | qc-app, codex-impl |
| S0-I6 | 実装 | 縦切りの E2E（Playwright）と外部通信ゼロのビルド時検査 | S0-I4, S0-I5 | 技術仕様書 17.3 / 19.3 / 20.5、FR-COM-003 | qc-eval, codex-impl |
| S0-H2 | 人間 | PoC-1 実機判定：Windows の Chrome と Edge で 10 回連続起動、再起動後の IndexedDB 継続、LAN 側から接続不能、DevTools で外部通信 0 件 | S0-I6 | 技術仕様書 23章 PoC-1 の合格条件 | qc-dist |

S0-D1 は下流のほぼ全実装が依存する最上流の契約である。
`AnalysisResult<T>` の形と Web Worker 越しに渡す型を S0 で決めておかないと、S1 以降で API を非同期化する改修が全計算関数へ波及する。
コンテンツスキーマも同様で、要件 8.1 の必須項目は S0 の時点で型として全て持たせる。
後から必須項目を足すと、既に書いた原稿の全面改稿になる。

## 6. S1 基本ケース

```mermaid
graph TD
  D1[S1-D1 記述統計 API 拡張 spec] --> D4[S1-D4 分布可視化 spec]
  D1 --> H1[S1-H1 Excel 実機での期待値採取]
  D1 --> I1[S1-I1 記述統計コアの拡張]
  H1 --> I1
  D2[S1-D2 教材テンプレート spec] --> I2[S1-I2 落とし穴ラボ共通機構]
  D2 --> I3[S1-I3 教材 4 本]
  D3[S1-D3 Excel 工房データモデル spec] --> I4[S1-I4 Excel 工房 最小]
  D4 --> I5[S1-I5 分布可視化基盤]
  I1 --> I5
  I1 --> I3
  I2 --> I3
  I5 --> I3
  I3 --> H2[S1-H2 教材レビュー]
  I4 --> H2
```

| ID | 種別 | タスク | 依存 | 根拠 | ラベル |
|---|---|---|---|---|---|
| S1-D1 | 設計 | 記述統計 API の拡張 spec：分位数の定義切替（`PERCENTILE.INC` 相当と一般定義）、IQR、MAD、変動係数、歪度、尖度、最頻値（連続値でのビン依存と多峰時の扱い）、ヒストグラムのビン算法、および表示桁と丸め規則（OD-008 の決定案） | S0-D1 | 技術仕様書 9.3、ADR-006、要件 9.1 / OD-008 | qc-analysis, claude-design |
| S1-D2 | 設計 | 教材テンプレート spec：トーン方針書 5 章の 10 ブロック構成を `InteractiveLesson` 型へ写し、`observations` と `pitfalls` のルール表現を確定する | S0-D1 | トーン方針書 5章、要件 8.2、FR-LAB-001 | qc-content, claude-design |
| S1-D3 | 設計 | Excel 工房のデータモデル spec：`ExcelSupport`、バージョン別代替、可視セルコピー手順、Excel 永続版の分類方法（OD-009 の決定案） | S0-D1 | 要件 7.7、技術仕様書 7.2、OD-009 | qc-excel, claude-design |
| S1-D4 | 設計 | 分布可視化 spec：ECharts のバンドル同梱方針、ヒストグラムと箱ひげ図の描画契約、規格線と ±nσ 帯のオーバーレイ、グラフの要約文と表形式代替、S2-I3 との責務境界 | S1-D1 | 技術仕様書 11.1〜11.5 / 18.1、要件 9.2 / 14.6、FR-COM-003 | qc-app, claude-design |
| S1-H1 | 人間 | Excel 実機での期待値採取：分位数、パーセンタイル、標準偏差の Excel 出力を記録し、定義差を文書化する | S1-D1 | `AGENTS.md`「実装上の不変条件」、要件 14.2、ADR-006 | qc-eval |
| S1-I1 | 実装 | 記述統計コア（分位数、IQR、MAD、変動係数、歪度、尖度、最頻値、ヒストグラムのビン境界）とゴールデンテスト | S1-D1, S1-H1 | 要件 9.1、技術仕様書 20.2 | qc-analysis, codex-impl |
| S1-I2 | 実装 | 落とし穴ラボの共通機構：外れ値の追加と削除、標本数変更、分布切替、時系列シャッフル、結論反転の通知 | S1-D2, S0-I5 | FR-PIT-001〜009 | qc-app, codex-impl |
| S1-I3 | 実装 | 教材 4 本：標準偏差と IQR、±nσ の理論包含率と実測包含率、パーセンタイルと一定割合除外、平均と中央値の拡張 | S1-D2, S1-I1, S1-I2, S1-I5 | 要件 8.4、企画書 14章 フェーズ1 | qc-content, codex-impl |
| S1-I4 | 実装 | Excel 工房 最小：可視セルコピー、COUNT 系の空欄と空文字の区別、バージョン切替、数式コピー | S1-D3 | FR-EXL-001〜007 / FR-EXL-010 | qc-excel, codex-impl |
| S1-I5 | 実装 | 分布可視化基盤：ECharts の同梱、ヒストグラム、箱ひげ図、平均線と規格線のオーバーレイ、グラフの要約文と表形式代替 | S1-D4, S1-I1 | 技術仕様書 11.1〜11.5、要件 9.2 / 14.6 | qc-app, codex-impl |
| S1-H2 | 人間 | 教材原稿の統計的正しさとトーン適合のレビュー（HG-2） | S1-I3, S1-I4 | `docs/HUMAN_GATES.md` HG-2、トーン方針書 16章 | qc-content |

S1-D1 は S1 以降のゴールデンテストの書式を左右する。
表示桁と丸め規則（OD-008）を先に決めないと、期待値 JSON と教材の表示を後から書き直すことになる。

S1-D1 の範囲には最頻値とヒストグラムのビン算法を含める。
要件 9.1 は最頻値を基本統計の必須項目に挙げているが、S0 の `DESCRIPTIVE_STATISTIC_KEYS` には定義がない。
連続値の最頻値はビンの取り方に依存するため、ビン算法と同じ spec で決めないと、後から片方だけ変えたときに値が動く。
ビン境界の算出は統計計算であり `packages/analysis-core` に置く（ADR-003）。
`apps/web` は境界と度数を受け取って描画するだけにする。

S1-D4 と S1-I5 は 0.5-draft で追加した。
理由は 14 章の「分布可視化がないと S1 の教材が成立しない」に記す。

## 7. S2 関係性と工程能力

| ID | 種別 | タスク | 依存 | 根拠 | ラベル |
|---|---|---|---|---|---|
| S2-D1 | 設計 | 相関と決定係数の spec、および散布図の大量点方針（5,000 点まで直接描画、超過時の集約手法と集約表示） | S1-D1, S1-D4 | 要件 9.3、NFR-PER-006、技術仕様書 11.4 | qc-analysis, qc-app, claude-design |
| S2-D2 | 設計 | 工程能力 spec：Cp、Cpk、Cpu、Cpl、実測歩留まりと推定歩留まり、工程安定性を別診断として扱う構造、非正規時に断定しない出力、警告文の 4 要素形式 | S1-D1 | 要件 9.4 / 13.2 / 13.3、技術仕様書 9.6 | qc-analysis, claude-design |
| S2-I1 | 実装 | 相関と決定係数のコアとゴールデンテスト | S2-D1, S1-I1 | 要件 9.3、技術仕様書 20.2 | qc-analysis, codex-impl |
| S2-I2 | 実装 | 工程能力コア（Cp、Cpk、Cpu、Cpl、歩留まり）とゴールデンテスト | S2-D2, S1-I1 | 要件 9.4 | qc-analysis, codex-impl |
| S2-I3 | 実装 | 散布図固有の実装：大量点の集約（LTTB 等）と集約時の件数と方法の表示、Pointer Events によるドラッグ操作。描画基盤そのものは S1-I5 で導入済みとする | S2-D1, S1-I5 | 技術仕様書 11.1〜11.4、FR-DAT-013 | qc-app, codex-impl |
| S2-I4 | 実装 | 教材：散布図と相関の落とし穴（外れ値、設備混在、時間トレンド、曲線関係）、Cp と Cpk と歩留まり | S2-I1, S2-I2, S2-I3 | UC-03、要件 8.4 | qc-content, codex-impl |
| S2-H1 | 人間 | 教材原稿レビューと Excel 実機での相関、決定係数、Cpk の一致確認（HG-2） | S2-I4 | HG-2、要件 14.2 | qc-content |

S2-I3 の範囲は 0.5-draft で縮小した。
ECharts の導入と共通の描画ラッパーは S1-I5 へ移し、S2-I3 には散布図に固有の大量点集約とドラッグ操作だけを残す。
両者の境界は S1-D4（`docs/design/s1-d4-distribution-chart-spec.md` 4.3、13.2）が確定した。

## 8. S3 検索と百科

| ID | 種別 | タスク | 依存 | 根拠 | ラベル |
|---|---|---|---|---|---|
| S3-D1 | 設計 | 検索 spec：正規化（全半角、かなカナ、表記揺れ）、同義語辞書のデータ形式、スコアリング重み、選定理由の生成ルール、索引生成の入出力 | S0-D1 | 技術仕様書 8.1〜8.4、ADR-005、FR-NAV-001〜010 | qc-search, claude-design |
| S3-D2 | 設計 | QC Atlas の情報設計と指標カルテの充足設計：項目間の比較、相棒と代替の関連付け、難易度と所要時間 | S0-D1 | FR-ATL-001〜009、要件 8.1 | qc-content, claude-design |
| S3-D3 | 設計 | 合わせ技レシピのエンジン spec：ステップ、条件分岐、停止条件、チェックリスト、データ分析への引き継ぎ | S3-D2 | FR-REC-001〜006、技術仕様書 6.3 | qc-content, claude-design |
| S3-I1 | 実装 | 索引生成（`generate-search-index.mjs`）と検索エンジン、質問形式の絞り込み UI、選定理由表示 | S3-D1 | FR-NAV-001〜009、技術仕様書 8.4 | qc-search, codex-impl |
| S3-I2 | 実装 | QC Atlas 画面：横断検索結果、指標カルテ詳細、項目比較 | S3-D2, S3-I1 | FR-ATL-001〜009 | qc-app, codex-impl |
| S3-I3 | 実装 | レシピエンジンとレシピ 8 本 | S3-D3 | FR-REC-001 | qc-content, codex-impl |
| S3-I4 | 実装 | 相談ケース 20 件以上と指標カルテの量産 | S3-I1, S3-I2 | 要件 14.1、企画書 11章 | qc-content, codex-impl |
| S3-H1 | 人間 | PoC-4 の判定：1 件あたりの制作とレビュー時間を計測し、MVP 収録数の妥当性を判断する（HG-2 を含む） | S3-I3, S3-I4 | 技術仕様書 23章 PoC-4、要件 8.5 | qc-content |

## 9. S4 回帰分析

| ID | 種別 | タスク | 依存 | 根拠 | ラベル |
|---|---|---|---|---|---|
| S4-D1 | 設計 | 回帰エンジン spec：QR 分解を基本とし条件数悪化時に SVD へフォールバックする判定、定数列と完全共線性と自由度不足の事前検出、出力 22 項目、診断 8 項目 | S1-D1 | 技術仕様書 9.4、要件 9.3 | qc-analysis, claude-design |
| S4-D2 | 設計 | Excel 分析ツール の回帰出力表との対応 spec：項目名の対応表、`LINEST` の戻り値との対応、表示桁差の扱い | S4-D1 | 技術仕様書 9.4、FR-ADV-003 / FR-ADV-015、要件 9.7 | qc-excel, claude-design |
| S4-D3 | 設計 | Web Worker 化 spec：メッセージ API、`jobId` によるキャンセル、最新リクエスト以外を反映しない規則 | S4-D1 | 技術仕様書 10.1〜10.3、NFR-PER-008 | qc-analysis, claude-design |
| S4-H1 | 人間 | Excel 分析ツール 実機での回帰出力採取：係数、標準誤差、t 値、P 値、信頼区間、分散分析表を期待値として記録する | S4-D2 | `AGENTS.md`「実装上の不変条件」、要件 14.2 | qc-eval |
| S4-I1 | 実装 | 回帰コアと必須テスト 13 ケースのゴールデンテスト | S4-D1, S4-H1 | 技術仕様書 20.4 | qc-analysis, codex-impl |
| S4-I2 | 実装 | Web Worker 化（Comlink）とキャンセル | S4-D3, S4-I1 | 技術仕様書 10章 | qc-analysis, codex-impl |
| S4-I3 | 実装 | 回帰教材と Excel 出力表の連動 UI：出力セル選択に対応するグラフ上の意味を表示する | S4-D2, S4-I1 | UC-04、FR-ADV-002〜003 / FR-ADV-006 | qc-app, codex-impl |
| S4-I4 | 実装 | 重回帰の導入：補正決定係数、VIF、残差診断 | S4-I1 | FR-ADV-004〜005 | qc-analysis, codex-impl |
| S4-H2 | 人間 | 回帰教材の統計的正しさレビューと断定表現の確認（HG-2） | S4-I3, S4-I4 | HG-2、要件 8.3 / 13.2 | qc-content |

## 10. S5 自分のデータ

| ID | 種別 | タスク | 依存 | 根拠 | ラベル |
|---|---|---|---|---|---|
| S5-D1 | 設計 | データ取り込み spec：CSV 解析（引用符、セル内改行、区切り推定）、文字コード判定と変更、列型推定、品質検査 11 項目、ファイルと行と列の上限（OD-005 の決定案） | S0-D1 | 技術仕様書 13.1〜13.4、要件 10.1〜10.3、FR-DAT-001〜006 | qc-workspace, claude-design |
| S5-D2 | 設計 | ワークスペース spec：`WorkspaceEnvelope`、`schemaVersion` と移行、IndexedDB のストア構成、保存範囲の既定値、削除操作 | S0-D1 | 技術仕様書 14.1〜14.3、FR-SAV-001〜003 / FR-SAV-007、要件 11.8 | qc-workspace, claude-design |
| S5-D3 | 設計 | 書き出しと安全化 spec：CSV 数式インジェクション対策、BOM 付き UTF-8、PNG と SVG、要約文生成 | S5-D2 | 技術仕様書 13.5 / 19.2、FR-SAV-004〜006、要件 11.7 | qc-workspace, claude-design |
| S5-I1 | 実装 | 取り込み（貼り付け、CSV、TSV、Shift_JIS）とプロファイリングの Web Worker 処理 | S5-D1, S4-I2 | FR-DAT-001〜006 | qc-workspace, codex-impl |
| S5-I2 | 実装 | 列割り当て UI と推奨分析表示 | S5-I1, S3-I1 | FR-DAT-007〜010、UC-05 | qc-app, codex-impl |
| S5-I3 | 実装 | ワークスペースの保存と復元、IndexedDB、保存データ削除 | S5-D2, S5-I2 | FR-SAV-001〜003 / FR-SAV-007 | qc-workspace, codex-impl |
| S5-I4 | 実装 | 書き出し（JSON、CSV、TSV、PNG、SVG）とインジェクション対策 | S5-D3, S5-I3 | FR-SAV-004〜006 | qc-workspace, codex-impl |
| S5-I5 | 実装 | 除外データと理由の記録、除外前後の比較 | S5-I2 | FR-DAT-011〜012、要件 11.8 | qc-workspace, codex-impl |
| S5-H1 | 人間 | 実データ相当での受入確認と CSV 最大推奨行数の確定（OD-005） | S5-I4, S5-I5 | 要件 OD-005、技術仕様書 23章 PoC-3 | qc-eval |

## 11. S6 品質仕上げ

| ID | 種別 | タスク | 依存 | 根拠 | ラベル |
|---|---|---|---|---|---|
| S6-D1 | 設計 | アクセシビリティ受入設計：キーボード操作経路、グラフの要約文と表形式の代替、タッチ領域、200% 拡大、動きを減らす設定への対応 | S5-I2 | 要件 11.4 / 14.6、技術仕様書 11.5 / 20.7 | qc-app, claude-design |
| S6-D2 | 設計 | リリースと配布の設計：`package-release.mjs`、SBOM、ライセンス一覧、チェックサム、更新手順、既知の制約 | S0-D2 | 技術仕様書 21.4 / 21.6、要件 11.6、FR-LOC-006〜007 | qc-dist, claude-design |
| S6-I1 | 実装 | アクセシビリティ修正と axe-core の CI 組み込み | S6-D1 | 要件 14.6、技術仕様書 20.7 | qc-app, codex-impl |
| S6-I2 | 実装 | 性能試験（PoC-3）と予算超過対策のコード分割 | S5-I1 | 技術仕様書 18.1〜18.2 / 23章 PoC-3、NFR-PER-001〜008 | qc-eval, codex-impl |
| S6-I3 | 実装 | セキュリティ仕上げ：CSP の `unsafe-inline` 縮小、外部 URL のビルド時検査、依存監査 | S0-I6 | 技術仕様書 17.1 / 17.3 / 19.2〜19.3 | qc-dist, codex-impl |
| S6-I4 | 実装 | ゴールデンテストの欠落補完と E2E 拡充（画面幅 5 種、キーボード、タッチエミュレーション、オフライン起動） | S4-I1, S5-I4 | 技術仕様書 20.5、要件 14.2〜14.4 | qc-eval, codex-impl |
| S6-I5 | 実装 | リリースパッケージ生成と更新手順書 | S6-D2, S6-I3 | 技術仕様書 21.3〜21.6 | qc-dist, codex-impl |
| S6-H1 | 人間 | OSS ライセンスの正式決定（HG-1） | S6-D2 | HG-1、`LICENSE` が PLACEHOLDER | qc-base |
| S6-H2 | 人間 | Windows 実機での性能実測と受入判定 | S6-I2 | 要件 14.5、技術仕様書 20.8 | qc-eval |
| S6-H3 | 人間 | コンテンツ全体の公開承認（HG-2） | S6-I4 | HG-2、要件 8.5 | qc-content |
| S6-R1 | レビュー | フェーズ1 完了判定：Must 要件の網羅、受入試験 14.1〜14.6 の充足、要件定義書の正式版移行条件（18章）の点検 | S6-H1, S6-H2, S6-H3 | 要件 14章 / 18章 | qc-base, claude-review |

## 12. S7 と S8 の概略

S7 と S8 は S6 完了後に着手するため、本書では境界と人間ゲートの位置だけを示す。
詳細な分解は S6 完了時に本書へ追記する。

| ID | 種別 | タスク | 依存 | 根拠 |
|---|---|---|---|---|
| S7-D1 | 設計 | iOS 二経路の設計：単一 HTML 携帯版のビルド方式、能力検出、フォールバック、meta CSP で担保できない項目の設計側での確保 | S6-R1 | 技術仕様書 16章、ADR-002 |
| S7-H1 | 人間 | PoC-5 実機検証（iPhone SE 第 3 世代を基準、iPhone 16 Pro でも確認。Safari 優先、Edge も確認）と主経路の決定（HG-4） | S7-D1 | HG-4、要件 12.2、OD-003 / OD-004 |
| S7-I1 | 実装 | `build-portable.mjs` と携帯版レイアウト、Blob URL による Web Worker 起動 | S7-H1 | 技術仕様書 16.2 / 10.4 |
| S7-I2 | 実装 | 高度分析の拡充：t 検定、一元配置分散分析、移動平均、指数平滑、I-MR 管理図 | S6-R1 | 要件 9.5〜9.6、FR-ADV-007〜011 |
| S8-H1 | 人間 | PoC-6 検証：職場 PC での未署名 EXE 起動可否、ブラウザポリシー、許可された配布手段（HG-5） | S6-R1 | HG-5、OD-002、ADR-008 |
| S8-D1 | 設計 | 採用する配布経路の ADR 起草とレビュー体制（OD-011）の設計案 | S8-H1 | 技術仕様書 23章 PoC-6、要件 OD-011 |

## 13. 横断して続くタスク

| ID | 種別 | タスク | 根拠 |
|---|---|---|---|
| X1 | レビュー | 週次の Linear 管制塔監査 | Linear DEV-621、`linear-conventions.md` §11 |
| X2 | 設計 | 新しい技術判断の ADR 化（`docs/decisions/`）と正典 4 文書への反映 | `AGENTS.md`「実装上の不変条件」、技術仕様書 25章 |
| X3 | レビュー | 各 PR でのセルフレビューと、スコープ外で見つけた問題の Linear 起票 | `AGENTS.md`「検証とセルフレビュー」「Linear・ブランチ・PR」 |

## 14. 依存の急所

ここに挙げた 7 点は、順序を誤ると後戻りが大きい。

**S0-D1 の契約を後から変えると全実装へ波及する。**
`AnalysisResult<T>` の形、Web Worker 越しに渡す型、コンテンツスキーマの必須項目は、S1 以降のすべての計算関数と原稿が依存する。
とくに Web Worker 境界を S0 で作らずに後から挟むと、同期 API として書いた計算関数の呼び出し側を全て非同期化する改修が必要になる。

この波及は S0-I5 の実装で回避済みである。
`apps/web/src/analysis-client.ts` が `jobId` と `cancel` を持つ Promise ベースの API として実装され、中身だけが同期実行になっている。
S4-I2 で実 Worker へ差し替えるとき、呼び出し側の改修は要らない。
S1 以降の UI 実装は、この非同期クライアントを経由して計算を呼ぶ形を保つ。

**分布可視化がないと S1 の教材が成立しない。**
0.4-draft までは描画基盤の導入を S2-I3（散布図）にのみ置いていた。
しかし S1-I2 の分布切替と外れ値操作、S1-I3 の「±nσ の理論包含率と実測包含率」「パーセンタイルと一定割合除外」は、ヒストグラムまたは箱ひげ図なしでは伝わらない。
要件 8.4 の「基本」にもヒストグラムが含まれる。
現状の `apps/web` には描画ライブラリが入っておらず、教材はテキストの指標表示だけである。
そこで描画基盤の導入を S1-D4 と S1-I5 として S1 へ前倒しし、S2-I3 は散布図固有の大量点集約に絞った（2026年7月30日のオーナー判断）。
教材を先に書いてから可視化を足すと、観察ポイントと壊してみる操作の記述を全面的に書き直すことになる。

**ゴールデンテストの期待値は実装より先に必要である。**
`AGENTS.md`「実装上の不変条件」 は、実装 Issue の受入条件を「このテストを通すこと」で渡すと定めている。
したがって期待値 JSON の作成タスク（S0-D3、S1-H1、S4-H1）は、対応する実装タスクの直前ではなく上流に置く。

**Excel 互換定義の期待値は AI セッションでは採取できない。**
S0 で扱う平均、中央値、標準偏差は NIST StRD と R の定義から期待値を起こせる。
一方で分位数（`PERCENTILE.INC`、`QUARTILE.INC`）や Excel 分析ツール の回帰出力は、実際の Excel で値を採る必要がある。
S1-H1 と S4-H1 は critical path 上の人間タスクであり、着手前に依頼しておかないと S1-I1 と S4-I1 が止まる。

ただし実機が要る範囲は S0-I5 の実績で狭められる。
Excel 互換の IQR は実機ではなく有理数の厳密計算で期待値を起こし、certified として登録した（`tests/golden/descriptive/desc-excel-percentile-inc-iqr/`）。
同じ手法で解析的に導出できる項目と、実機でしか確認できない項目は S1-D1 で分離する。
S1-H1 が採取するのは後者だけとし、人間の作業量とリードタイムを圧縮する。

**PoC-1 の合格条件は人間ゲート一覧に対応する項目を持たない。**
10 回連続起動、再起動後の IndexedDB 継続、LAN 側から接続不能、外部通信 0 件のうち、後三者は Windows 実機での確認を要する（技術仕様書 23章）。
`docs/HUMAN_GATES.md` の HG-1 から HG-7 にはこれに対応するゲートがない。
オーナー判断により**ゲート一覧へは追加しない**（2026年7月26日）。
S0-H2 に `gate:human-required` を付ける運用で扱う。

**CI 必須ゲートは scaffold と同じ PR で有効化する。**
`.github/workflows/ci.yml` は、`apps/web/package.json` が存在するのにルートの `validate:content` と `test:numerical` が未定義なら失敗するよう書かれている。
S0-I1 の受入条件に両スクリプトの定義を含めないと、scaffold PR が CI で落ちる。

**設計 Issue を Done にする前に実装へ実行許可を出さない。**
`linear-conventions.md` §11 は、依存する設計 Issue が未完了のまま下流の実装 Issue へ Codex 実行許可を出していないかを監査項目にしている。
本書の依存列は、この点検をそのまま機械的に行えるように設計 ID を明示している。

## 15. Linear Issue との対応

S0 は 5 章の分解どおり 10 Issue へ起票済み（2026年7月26日）。
S1 は 6 章の分解どおり tracking 1 件と子 11 件へ起票済み（2026年7月30日）。
S2 以降は各ステージの着手時に同じ粒度で起票する。

| Linear | 本書の対応 | 種別 |
|---|---|---|
| DEV-620 | S0 Bootstrap | tracking |
| DEV-629 | S0 縦切り全体 | tracking |
| DEV-623 | S0-D1 データ契約 spec | 設計 |
| DEV-645 | S0-D2 実行基盤 spec | 設計 |
| DEV-646 | S0-D3 ゴールデンテスト基盤 spec | 設計 |
| DEV-624 | S0-I1 monorepo scaffold と CI 必須ゲート有効化 | 実装 |
| DEV-648 | S0-I2 content-schema と `validate-content.mjs` | 実装 |
| DEV-649 | S0-I3 analysis-core 骨格と基本統計 | 実装 |
| DEV-650 | S0-I4 `serve-local.mjs` と `build:desktop` | 実装 |
| DEV-651 | S0-I5 UI シェルと教材画面 | 実装 |
| DEV-652 | S0-I6 縦切り E2E と外部通信ゼロ検査 | 実装 |
| DEV-647 | S0-H2 PoC-1 実機判定 | 人間 |
| DEV-626 | S0-H1 Linear 連携とブランチ保護 | 人間 |
| DEV-625 | 起点の前提 | 人間（基礎資料 1 件目は同梱済み。以後の追加は都度確認） |
| DEV-621 | X1 週次監査 | レビュー |
| DEV-672 | X3（セルフレビューで発見した `docs/project/*` の whitespace 整形債務） | レビュー起点の実装 |

S1 の対応は次のとおり。

| Linear | 本書の対応 | 種別 |
|---|---|---|
| DEV-692 | S1 全体 | tracking |
| DEV-693 | S1-D1 記述統計 API 拡張 spec | 設計 |
| DEV-694 | S1-D2 教材テンプレート spec | 設計 |
| DEV-695 | S1-D3 Excel 工房のデータモデル spec | 設計 |
| DEV-696 | S1-D4 分布可視化 spec | 設計 |
| DEV-697 | S1-H1 Excel 実機での期待値採取 | 人間 |
| DEV-698 | S1-I1 記述統計コアの拡張 | 実装 |
| DEV-699 | S1-I2 落とし穴ラボの共通機構 | 実装 |
| DEV-700 | S1-I5 分布可視化基盤 | 実装 |
| DEV-701 | S1-I3 教材 4 本 | 実装 |
| DEV-702 | S1-I4 Excel 工房 最小 | 実装 |
| DEV-703 | S1-H2 教材レビュー（HG-2） | 人間 |

依存関係は各 Issue の blocked by と 5 章および 6 章の依存グラフが一致している。
着手可能な Issue の判定は、該当ステージの章の依存列と Linear の状態を突き合わせて行う（状態の正典は Linear。1 章）。

設計タスクが確定させた仕様は、次の文書として `docs/design/` に置いた。
下流の実装タスクはこれらを直接の入力とする。

| 本書の ID | 成果物 |
|---|---|
| S0-D1 | `docs/design/data-contract.md` |
| S0-D2 | `docs/design/s0-d2-runtime-foundation-spec.md`、`docs/decisions/2026-07-27-adr-hash-url-state.md`（ADR-010） |
| S0-D3 | `docs/design/s0-d3-golden-test-spec.md`、`tests/golden/`（期待値 16 ケース） |
| S1-D1 | `docs/design/s1-d1-descriptive-api-spec.md` |
| S1-D2 | `docs/design/s1-d2-lesson-template-spec.md` |
| S1-D3 | `docs/design/s1-d3-excel-workshop-spec.md` |
| S1-D4 | `docs/design/s1-d4-distribution-chart-spec.md` |

## 16. 未決事項の消化予定

| ID | 項目 | 消化するタスク |
|---|---|---|
| OD-005 | CSV 最大推奨行数 | S5-D1 で案を出し、S5-H1 で確定 |
| OD-006 | xlsx 読み込みのフェーズ | S6-R1 の MVP 評価時に判断 |
| OD-008 | 回帰と検定の表示桁と丸め規則 | **消化済み**（2026年8月2日、オーナー条件付き承認）。決定の正典は `docs/design/s1-d1-descriptive-api-spec.md` 8 章、承認記録は同 8.8。条件 2 件は同 8.6（D1-16）と 8.5（D1-17）へ反映済み |
| OD-009 | Excel 永続版の分類方法 | **消化済み**（2026年8月2日、オーナー条件付き承認）。決定の正典は `docs/design/s1-d3-excel-workshop-spec.md` 3 章、承認記録は同 **3.9**。条件 1 件（`text-join-ifs` の分割要否）は同 13.2 の採取項目 13 へ反映済み |
| OD-011 | コンテンツレビュー体制 | S8-D1（当面は開発者本人が担う） |
| OD-012 | 静的ホスティングサービス選定 | HG-6 として将来構想時に判断 |
| OD-002 | 職場 PC での未署名 EXE 可否 | S8-H1 |
| OD-003, OD-004 | iOS のローカル HTML 手順と IndexedDB 安定性 | S7-H1 |

## 17. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月25日 | 初版。S0 から S8 のタスク分解、依存関係、既存 Linear Issue との対応、未決事項の消化予定を記載 |
| 0.2-draft | 2026年7月26日 | オーナー判断 3 件を反映。PoC-1 検証を人間ゲート一覧へ追加しないことを確定（14章）、OD-008 の決定運用を確定（16章）、Linear 起票の実施結果と issue 上限による分割保留を記載（15章） |
| 0.3-draft | 2026年7月26日 | Linear の枠確保により S0 の 10 分割を完了。15章を起票済みの Issue 対応表へ差し替え、分割保留の記述を削除 |
| 0.4-draft | 2026年7月29日 | 15章の壊れた表ヘッダーを除去し、着手可否を Linear と突き合わせて判定する記述へ改めた。S0 設計 3 件の成果物一覧と DEV-672 の行を追加 |
| 0.5-draft | 2026年7月30日 | S1 を起票粒度へ更新。分布可視化を S1 へ前倒しして S1-D4 と S1-I5 を追加し、S2-I3 を散布図固有へ縮小（6章・7章・14章）。最頻値とヒストグラムのビン算法を S1-D1 の範囲へ追加（6章）。6章に依存グラフを追加。Web Worker 境界が S0-I5 で回避済みであること、および Excel 実機採取の範囲を解析的導出で狭められることを 14章へ追記。15章へ S1 の Linear 対応表を追加 |
| 0.6-draft | 2026年7月30日 | 15章の成果物一覧へ S1-D1 / S1-D2 / S1-D4 の spec を追加。7章の S2-I3 の縮小理由に S1-D4 の責務境界（同 spec 4.3、13.2）への参照を追記 |
| 0.7-draft | 2026年8月2日 | 16章の OD-008 と OD-009 を消化済みへ更新（2026年8月2日、オーナー条件付き承認）。決定の正典と承認記録の参照先、および各条件の反映先を記載。OD-009 の承認欄の参照を 3.8 から 3.9 へ訂正した |
