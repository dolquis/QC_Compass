---
title: "分布可視化 spec（S1-D4） — QC Compass"
version: "0.2-draft"
date: "2026-07-31"
language: "ja-JP"
status: "living"
---

# 分布可視化 spec（S1-D4）

## 1. 本書の位置づけ

本書は S1 の教材が必要とする分布可視化（ヒストグラムと箱ひげ図）の描画基盤を確定する設計文書である（Linear DEV-696、`docs/design/task-breakdown.md` 6 章の S1-D4）。

読者は下流の 3 タスクである。
S1-I5（分布可視化基盤、DEV-700）は本書の描画契約とアクセシビリティ要件を実装する。
S1-I3（教材 4 本、DEV-701）は 9 章の宣言で図を教材へ載せる。
S2-D1 と S2-I3（散布図）は 4.3 が残した範囲を引き継ぐ。

要件の正典は `docs/project/requirements.md`（8.4、9.2、11.4、14.6、FR-COM-003）、技術構成の正典は `docs/project/technical-spec.md`（11.1 から 11.5、17.3、18.1、18.2）、データ契約の正典は `docs/design/data-contract.md`、統計量の定義の正典は `docs/design/s1-d1-descriptive-api-spec.md`（S1-D1）である。
記述が食い違う場合は正典が優先し、本書を直す。
進捗と状態は書かない（正典は Linear。`AGENTS.md`「Linear・ブランチ・PR」）。

現在の `apps/web` に描画ライブラリは入っておらず、教材はテキストの指標表示と 1 次元の点プロット（`App.tsx` の `PointPlot`）だけである。
0.4-draft までの計画では描画基盤の導入を S2-I3 に置いていたが、S1-I2 の分布切替と外れ値操作、S1-I3 の「±nσ の理論包含率と実測包含率」「パーセンタイルと一定割合除外」は図なしでは伝わらない。
そこで描画基盤を S1 へ前倒しした（`docs/design/task-breakdown.md` 14 章、2026年7月30日のオーナー判断）。

本書の 3 章の数値は見積もりではなく、このリポジトリの `apps/web` へ ECharts 6.1.0 を一時的に追加して実測した値である。
測定手順は 3.5 に記す。

## 2. スコープ

### 2.1 本書で確定する範囲

1. ECharts の同梱方針、取り込むモジュール、実測したバンドルサイズと予算判定（3 章）
2. 描画ラッパーの層構成と、`apps/web` が統計を計算しない境界（4 章）
3. ヒストグラムの描画契約と、階級境界どおりに矩形を描く方式の選定（5 章）
4. 箱ひげ図の描画契約と、`analysis-core` へ追加する `boxPlot`（6 章）
5. 規格線・平均線・±nσ 帯のオーバーレイ（7 章）
6. グラフアクセシビリティの S1 時点の必須項目と、S6-D1 へ送る項目（8 章）
7. 教材からの図の宣言（`content-schema` 差分。9 章）
8. `CHART` ドメインの診断コード（10 章）
9. 再描画と性能の規約（11 章）
10. S2-I3 と S2-D1 に残す範囲（4.3、13.2）

### 2.2 本書で確定しない範囲

| 対象 | 扱い |
|---|---|
| ビンの算法、境界の丸め、区間の開閉 | S1-D1（同 spec 7 章）。本書は出力型を受け取る側だけを定める |
| 分位数の補間方式 | S1-D1（同 spec 3 章）。本書は箱ひげ図がどの方式に従うかだけを決める（6.5） |
| 表示桁と丸め規則 | S1-D1（同 spec 8 章、OD-008）。図の軸ラベルと表形式代替も同じ規則に従う |
| 散布図の大量点集約（LTTB、グリッド集約、サンプリング）と閾値 | S2-D1。本書は境界だけを引く（4.3） |
| 管理図、ECDF、残差プロット | S3 以降。`CHART` ドメインのコード体系だけを本書が開く |
| 全画面のアクセシビリティ設計、自動検査の CI 組み込み、スクリーンリーダー実機確認 | S6-D1（8.7） |
| 色パレットとデザイントークンの全面設計 | S6-D1。本書は「色だけに依存しない」の実装規則だけを定める（8.5） |
| 教材原稿の統計的正しさと図の読み方の妥当性 | HG-2（人間レビュー） |
| 依存ライブラリのライセンス一覧と SBOM の正式版 | HG-1（3.4） |

### 2.3 決定一覧

| ID | 決定 | 根拠 |
|---|---|---|
| D4-01 | ECharts はバレル import を禁止し、`echarts/core` の `use()` へ必要モジュールだけを登録する | 3.2 |
| D4-02 | レンダラは Canvas のみとし、SVG レンダラを登録しない | 3.3 |
| D4-03 | 描画基盤を `chart-engine` チャンクへ分離し、動的 import で読み込む | 3.6 |
| D4-04 | 登録するモジュールを許可リストで固定し、バンドル予算を CI で検査する | 3.7 |
| D4-05 | 図の Props は `analysis-core` の `AnalysisResult<T>` をそのまま受け取り、`apps/web` で階級も分位数も再計算しない | 4.2 |
| D4-06 | 箱ひげ図の 5 数と外れ値は `analysis-core` の `boxPlot` が返す。ひげの既定は Tukey の 1.5×IQR とし、ひげの端はフェンス内の実データ点に置く | 6.2 |
| D4-07 | 箱ひげ図の Q1 と Q3 は利用者が選んだ分位数方式に従う。ヒストグラムの階級幅が常に type 7 なのとは扱いを変える | 6.5 |
| D4-08 | 外れ値点の描画上限は 200 点とし、超過時は集約せず打ち切って件数を明示する | 6.4 |
| D4-09 | 規格線・平均線・±nσ 帯は ECharts の `markLine` と `markArea` で描く。同じ図を独自 SVG に二重実装しない | 7.2 |
| D4-10 | 図はつねに「図タイトルと軸」「要約文」「表形式代替」の 3 点を伴って出す。表は折りたたんでも DOM から外さない | 8.2 |
| D4-11 | 要約文は定型部分をコードが生成し、教材固有の読み方は原稿が書く | 8.3 |
| D4-12 | canvas 自体をフォーカス対象にしない。キーボード経路は表形式代替とする | 8.6 |
| D4-13 | tooltip は `renderMode: "richText"` を使い、HTML 文字列を組み立てない | 8.8 |
| D4-14 | `prefers-reduced-motion` のとき ECharts のアニメーションを止める | 8.6 |
| D4-15 | 系列と補助線は色に加えて線種・記号・直接ラベルで区別する | 8.5 |
| D4-16 | 教材は `charts: ChartDescriptor[]` で図を宣言する。図の種類とオーバーレイを原稿側に持たせる | 9 章 |
| D4-17 | `CHART` ドメインの診断コードを本書が定義する。data-contract 7.2 の「決めるタスク」を S2-D1 から本書へ移す | 10 章 |
| D4-18 | 軸範囲は現在のデータへ追従させ、初期状態へ固定しない | 11.3 |
| D4-19 | ヒストグラムの矩形は `custom` 系列で描く。`BarChart` の `barWidth` はピクセル幅であり階級境界を表せない | 5.2 |
| D4-20 | ひげの倍率は有限かつ正に限り、`analysis-core` と `content-schema` の両方で同じ述語を検査する | 6.2.1 |
| D4-21 | `readingHint` には現在のデータに依存しない読み方だけを書く。状態に依存する所見は `observations` が担う | 9 章 |

---

## 3. ECharts の同梱方針

### 3.1 CDN を使えないため依存として同梱する

技術仕様書 3.1 はグラフに Apache ECharts 6 系を指定し、同 4 章は CDN を不採用としている。
要件 FR-COM-003 と技術仕様書 17.3 は外部通信ゼロを求め、`scripts/check-external-urls.mjs` と `scripts/desktop-validation.mjs` がそれをビルド時に検査する。
したがって ECharts は `apps/web` の `dependencies` へ入れ、成果物へバンドルする以外の選択肢がない。

導入する版は 6.1.0 とする（技術仕様書 3.2 のバージョン方針に従い、実装開始時点の最新安定版へ固定する）。
`echarts` の実行時依存は `zrender` と `tslib` の 2 件であり、いずれも同じ Apache-2.0 である。

### 3.2 バレル import を禁止する（D4-01）

`import * as echarts from "echarts"` はすべてのチャート型・コンポーネント・レンダラを取り込む。
代わりに `echarts/core` の `use()` へ必要なモジュールだけを登録する形に固定する。

```ts
import { BoxplotChart, CustomChart, ScatterChart } from "echarts/charts";
import {
  GridComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";

use([
  CustomChart,
  BoxplotChart,
  ScatterChart,
  GridComponent,
  MarkLineComponent,
  MarkAreaComponent,
  TooltipComponent,
  CanvasRenderer,
]);
```

実測では、同じ静的 import どうしで比べて、バレル取り込みは登録式より gzip 換算で 191.45KB 大きい（3.5 の表。442.44KB と 250.99KB の差）。
これは技術仕様書 18.1 の初期アプリシェル予算 700KB の 27% にあたる。

ヒストグラムに `BarChart` ではなく `CustomChart` を使う理由は 5.2 にある。
`BarChart` の `barWidth` はピクセル幅であってデータ単位ではなく、階級境界どおりの矩形を描く契約にできない。

`ScatterChart` は箱ひげ図の外れ値点を描くために S1 から必要になる（6.4）。
S2-I3 の散布図が使う系列型は S1 の時点で登録済みになるため、S2 で許可リストへ足すのは集約に伴うコンポーネントだけになる。

### 3.3 レンダラは Canvas のみとする（D4-02）

技術仕様書 11.1 は一般的なグラフを ECharts Canvas と定めており、本書はそれを「SVG レンダラを登録しない」という強い形へ固定する。
理由は性能ではなく、外部通信ゼロの検査を通らないことである。

ECharts の SVG レンダラは名前空間 URI を文字列として持ち、そのうち `http://www.w3.org/2000/xmlns/` が `scripts/desktop-validation.mjs` の `NON_NETWORK_URLS` 許可集合に含まれていない。
実測すると、SVG レンダラを登録したビルドと、バレル取り込みのビルドは、いずれも `pnpm build:desktop` が次のメッセージで失敗する。

```text
[build:desktop] 外部 URL は参考資料チャンク以外に置けません: assets/index-<hash>.js: http://www.w3.org/2000/xmlns/
```

Canvas レンダラだけを登録したチャンクには URL が 1 件も含まれず、検査を通る。

許可集合へ `http://www.w3.org/2000/xmlns/` を足して SVG レンダラを使えるようにする案は採らない。
許可集合はネットワーク接続先でない URL だけを通す最後の砦であり、印刷体裁のために緩める理由がない（技術仕様書 17.3、要件 14.4）。
印刷と少数要素の独自図は技術仕様書 11.1 のとおり自前の SVG で描き、ECharts へは持ち込まない（7.1）。

### 3.4 ライセンス表記との関係

ビルドの最小化により、ECharts が持つ Apache-2.0 のライセンスヘッダーは成果物から除去される（実測でライセンスコメントは 0 件）。
したがって配布物側で表示する必要がある。

`dist/desktop/LICENSES.html` は現在テンプレートのみで依存ライブラリを列挙していない。
ECharts の追加によって Apache-2.0 の告知義務が発生するため、S1-I5 は LICENSES.html へ ECharts・zrender・tslib の 3 件と Apache-2.0 の全文または参照を載せる。
正式なライセンス一覧と SBOM の確定は HG-1（`docs/HUMAN_GATES.md`）の範囲であり、本書は開発用ビルドで告知を欠かさないところまでを定める。

### 3.5 実測したバンドルサイズ

測定は本リポジトリの `apps/web` に `echarts@6.1.0` を一時的に追加し、3.2 のモジュール集合を登録するモジュールを 1 つ置いて `pnpm --filter @qc-compass/web build` を実行した結果である（測定後に依存とプローブは元へ戻した）。
数値は Vite が報告する生サイズと gzip サイズであり、`dist/desktop/app/assets/` の JavaScript を対象とする。

| 構成 | 初期チャンク（生） | 初期チャンク（gzip） | 分離チャンク（生） | 分離チャンク（gzip） |
|---|---:|---:|---:|---:|
| 現状（ECharts なし） | 227.53KB | 71.32KB | — | — |
| 登録式・Canvas のみ・静的 import | 761.52KB | 250.99KB | — | — |
| 登録式・Canvas のみ・動的 import（採用案） | 229.01KB | 72.06KB | 532.91KB | 179.52KB |
| バレル取り込み・静的 import（不採用） | 1,346.85KB | 442.44KB | — | — |

登録するモジュールを変えた場合の分離チャンクの大きさは次のとおりである。
いずれも Canvas レンダラと動的 import での測定である。

| 登録するモジュール | 分離チャンク（生） | 分離チャンク（gzip） |
|---|---:|---:|
| Bar、Boxplot、Grid、MarkLine、MarkArea | 493.00KB | 166.33KB |
| 上記＋Tooltip | 518.01KB | 174.58KB |
| 上記＋Scatter | 531.48KB | 178.82KB |
| Bar を Custom へ置換（採用案。3.2 の集合） | 532.91KB | 179.52KB |

ECharts の追加による増分は、gzip 換算で静的 import が 179.67KB、採用案の動的 import が 180.26KB である（いずれも現状の 71.32KB との差。動的側はシェルと分離チャンクの合計で比べている）。
`BarChart` を `CustomChart` へ置き換える差は gzip 換算 0.70KB であり、5.2 の正しさと引き換えにする大きさではない。
Tooltip と Scatter を外しても分離チャンクは 166.33KB であり、削減幅は 13.19KB にとどまる。
どちらも機能上必要であり（Scatter は外れ値点、Tooltip は値の読み取り）、外して削る対象ではない。

### 3.6 予算判定と遅延読み込み（D4-03）

技術仕様書 18.1 の PC 完全版の予算は、初期アプリシェル JavaScript が gzip 換算 700KB 以下、教材別チャンクが 1 チャンク 350KB 以下である（単位の扱いは 3.7）。

静的 import でも初期シェルは gzip 250.32KB であり、予算の 36% を占めるにとどまる。
つまり予算超過を理由に遅延させる必要はない。
それでも本書は分離を選ぶ。

理由は 3 つある。

第 1 に、S1 の時点で予算の 36% を 1 ライブラリへ割り当てると、後段で載る検索索引（S3）、回帰と ANOVA（S4）、Dexie と CSV 解析（S5）の余地が狭まる。
技術仕様書 18.2 はこれらの遅延読み込みを前提にしており、描画基盤だけを初期チャンクへ固定する理由がない。

第 2 に、iOS 携帯版（フェーズ2）は dynamic import を使わず機能を選別して同梱する（技術仕様書 18.2）。
描画基盤の取り込み口を 1 モジュールへ集約しておけば、携帯版では同じモジュールを静的に読むだけで切り替えられる。
呼び出し側へ ECharts の import が散らばっていると、この切り替えが全画面の書き換えになる。

第 3 に、分離しても待ち時間の実害がない。
配布形態はローカルの静的サーバーまたは単一 HTML であり（技術仕様書 2.2）、ネットワーク往復がない。

実装は次の形とする。

- `apps/web/src/charts/engine.ts` が唯一の ECharts 取り込み口になる。3.2 の `use()` はこのファイルだけが呼ぶ。
- 図のコンポーネントは `engine.ts` を動的 import し、解決までは表形式代替と要約文だけを表示する（8.2 により表は図と独立に成立する）。
- Vite の `build.rollupOptions.output.manualChunks`（`apps/web/vite.config.mts`）で `engine.ts` とその依存を `chart-engine` チャンクへ固定する。既存の `referenceChunkName`（`scripts/vite-runtime-policy.mjs`）と同じ場所に規則を足す。
- 教材画面へ入った時点で `chart-engine` を先読みする。図の宣言（9 章）が 1 件でもある教材で先読みを開始する。

### 3.7 モジュール許可リストとバンドル予算の検査（D4-04）

登録するモジュールを増やすと、レビューで気付かないままバンドルが膨らむ。
S1-I5 は次の 2 つの検査を追加する。

1. `engine.ts` が `echarts/*` から取り込む識別子が許可リストと完全に一致することを確かめる単体テスト。許可リストは 3.2 の 8 件と `init` / `use` とする。追加は本書または後続 spec の改訂を伴う。
2. `pnpm build:desktop` の中で成果物の gzip サイズを測り、次の予算を超えたら失敗する検査（`scripts/check-bundle-budget.mjs`）。

| 対象 | 予算（gzip） | 実測（本書の時点） |
|---|---:|---:|
| 初期アプリシェル JavaScript | 700KB | 72.06KB |
| `chart-engine` チャンク | 200KB | 179.52KB |
| 初期 CSS | 100KB | 2.98KB |

`chart-engine` の 200KB は、実測 179.52KB に対して S2-I3 の集約コンポーネント分の余地を持たせた値である。
超えた場合は登録モジュールを見直すか、予算そのものを技術仕様書 18.1 の改訂として扱う。

技術仕様書 18.1 の「教材別チャンク 1チャンク350KB以下」には、本書の作成時点で単位が書かれていなかった。
`chart-engine` は教材別チャンクではなく共有チャンクであるため直接は当たらないが、生サイズで読むと 532.91KB が 350KB を超え、gzip で読むと収まるため、単位の違いが判定を変える。
本書は同表の単位を gzip 換算に統一するものと解釈し、12.2 の差分として技術仕様書へ単位の明記を反映した。

---

## 4. 描画ラッパーの責務境界

### 4.1 3 層に分ける

```text
ChartFrame              図タイトル、軸名、要約文、表形式代替、通知の枠
  └ HistogramChart      Histogram を ECharts の option へ写す
  └ BoxPlotChart        BoxPlotSummary を ECharts の option へ写す
      └ useEChart       init / setOption / resize / dispose のライフサイクル
          └ engine.ts   ECharts のモジュール登録（唯一の取り込み口）
```

`ChartFrame` は ECharts を知らない。
図が読み込まれていなくても、描画に失敗しても、`ChartFrame` は要約文と表形式代替を出せる。
これが 8.2 の「表は図と独立に成立する」を型で保証する。

`useEChart` は `HTMLDivElement` の ref と `EChartsOption` を受け取り、初期化・差分更新・リサイズ・破棄を担う（11 章）。
チャート固有の知識を持たないため、S2-I3 の散布図もそのまま使える。

### 4.2 統計を計算しない（D4-05）

ADR-003 と技術仕様書 6.2 により、`apps/web` は統計式を実装しない。
本書はこれを Props の形で強制する。

図のコンポーネントは `analysis-core` が返した `AnalysisResult<T>` をそのまま受け取る。
生の数値配列を受け取って中で集計する形にしない。

```ts
export interface HistogramChartProps {
  result: AnalysisResult<Histogram>;
  ...
}
```

`AnalysisResult<T>` をまるごと渡すのは、値だけを取り出すと警告が図から離れるためである。
S1-D1 の `STAT-BIN-001`（ビン規則の退避）と `STAT-BIN-002`（ビン数の上限到達）は、どちらも「今見ている図がどう描かれたか」の説明であり、図と同じ枠の中に出す必要がある（10.2）。

`result.value` が省略されているとき（`severity` が `error` の警告があるとき。data-contract 6.2）は、図も表も描かず通知だけを出す。

オーバーレイに載せる平均・中央値・標準偏差も同じである。
`ChartOverlay` は数値を受け取るだけで、計算はしない（7.3）。

### 4.3 S2-I3 に残す範囲

| 範囲 | 担当 |
|---|---|
| ECharts の同梱、モジュール登録、`chart-engine` チャンク | S1-I5 |
| `ChartFrame`、要約文、表形式代替、通知、`useEChart` | S1-I5 |
| ヒストグラム、箱ひげ図、オーバーレイ | S1-I5 |
| `CHART` 診断コードのレジストリ、バンドル予算検査 | S1-I5 |
| 散布図の系列描画と軸設定 | S2-I3 |
| 5,000 点超の集約（LTTB、グリッド集約、サンプリング）と集約時の件数・方法の表示 | S2-I3。手法と閾値の選定は S2-D1 |
| Pointer Events によるドラッグ、ドラッグ中の近似計算と操作終了時の厳密計算 | S2-I3 |
| 大量点の表形式代替をどう成立させるか | S2-D1。8.4 の全行表は 5,000 点では成立しない |

S2-I3 が `chart-engine` の許可リストへ足す見込みがあるのは、集約表示に伴うコンポーネント（`DataZoomComponent` など）である。
系列型の `ScatterChart` は S1 で登録済みになる。

---

## 5. ヒストグラムの描画契約

### 5.1 Props

S1-D1 7.5 の `Histogram` と 1 対 1 に対応させる。

```ts
export interface HistogramChartProps {
  result: AnalysisResult<Histogram>;
  valueAxis: AxisDescriptor;        // 横軸（測定値）
  frequencyAxis: AxisDescriptor;    // 縦軸（度数）
  overlays: ChartOverlay[];
  decimals: number;                 // 境界の表示桁（S1-D1 8章）
  highlightModalBins: boolean;
}

export interface AxisDescriptor {
  label: string;
  unit?: string;
}
```

| `Histogram` のフィールド | 図での使い道 |
|---|---|
| `bins[].lowerBound` / `upperBound` | 横軸上の矩形の左右端。表形式代替の区間表示 |
| `bins[].includesUpperBound` | 区間を「以上 未満」と「以上 以下」のどちらで書くかの決定（8.4） |
| `bins[].count` | 矩形の高さ。表形式代替の度数列 |
| `bins[].index` | 表形式代替の階級番号。要約文での位置の指し示し |
| `binWidth` | 要約文の「階級幅」 |
| `rule` | 要約文の「階級の決め方」 |
| `modalBinIndexes` | 最頻階級の強調（`highlightModalBins` が真のとき） |
| `totalCount` | 要約文の有効件数。相対度数の分母 |

`apps/web` はこの表に挙げたフィールド以外からヒストグラムの情報を作らない。
特に階級数は `bins.length` から読み、ビン規則から再計算しない。

### 5.2 数値軸へ矩形を置く（D4-19）

横軸は `type: "value"` の連続軸とし、階級名を並べたカテゴリ軸にしない。

理由は 2 つある。
第 1 に、規格線と平均線を実際の測定値の位置へ引く必要がある（7 章）。カテゴリ軸では階級の中心にしか置けず、規格線が階級の内側のどこにあるかが読めない。
第 2 に、S1-D1 7.3 が境界を丸めない方針を採ったため、階級名は読みにくい数値になる。連続軸なら目盛りを軸の都合で選べる。

矩形は `CustomChart`（`custom` 系列）の `renderItem` で描く。
`BarChart` は使わない。

```ts
// data の 1 項目は [lowerBound, count, upperBound]
renderItem(params, api) {
  const lower = api.coord([api.value(0), api.value(1)]);
  const upper = api.coord([api.value(2), 0]);
  return {
    type: "rect",
    shape: {
      x: lower[0],
      y: lower[1],
      width: upper[0] - lower[0],
      height: upper[1] - lower[1],
    },
    style: api.style(),
  };
}
```

`BarChart` を使えないのは、`barWidth` に数値を渡したときの単位がピクセルであり、横軸のデータ単位ではないためである（ECharts の型定義は "Can be pixel width or percent string" と述べている）。
階級幅 2.54 をそのまま渡せば 2.54 ピクセルの矩形になり、軸範囲やコンテナ幅が変わっても `lowerBound` / `upperBound` に追従しない。

`barWidth: "100%"` と `barCategoryGap: 0` を組み合わせると階級境界には一致するが、こちらも採らない。
ECharts は棒が切れないように軸範囲を左右へ半階級ずつ広げるため、`xAxis.min` / `max` の指定が効かなくなる。
実測では、`[10.37, 20.53]` を指定した軸が `[9.100, 21.800]` へ広がり、`min` / `max` を省くと `[-1.270, 22.270]` まで広がった。
7.4 は「規格線を含めるため軸を広げたときに `CHART-SPEC-001` を出す」と定めており、軸範囲を描画側が握れないとこの判定が成り立たない。

`custom` 系列では矩形の左右端を `api.coord()` の戻り値から自分で決めるため、軸範囲は指定どおりに保たれる。
実測でも、指定した `[10.37, 20.53]` がそのまま軸範囲になり、4 階級すべての左右端が `convertToPixel(lowerBound)` / `convertToPixel(upperBound)` と 0.5 ピクセル未満の差で一致した。

| 方式 | 階級境界との一致 | 軸範囲 |
|---|---|---|
| `barWidth` にデータ単位の階級幅 | 一致しない（幅が 2.54px に固定） | 広がる |
| `barWidth: "100%"` + `barCategoryGap: 0` | 一致する | 指定を無視して広がる |
| `custom` 系列（採用） | 一致する | 指定どおり |

最終ビンだけ区間が閉じている（S1-D1 7.4）が、これは表形式代替と要約文の文言に現れるだけで、矩形の形には現れない。

階級幅が 0 のとき（S1-D1 7.3 の max = min の場合）は、`upper[0] - lower[0]` が 0 になり矩形が描かれない。
実測でこの退化は `custom` でも `BarChart` でも起きる。
このときだけ幅を `MIN_BIN_PIXEL_WIDTH = 8` ピクセルに固定し、矩形の中心を `lowerBound` の位置へ置く。
あわせて要約文で「すべての値が同じである」ことを述べる。

### 5.2.1 受入テスト

S1-I5 は次を Playwright の E2E で検査する（jsdom では座標変換が働かないため単体テストでは足りない）。

1. コンテナ幅 600px と 900px の 2 通りで、各階級の矩形の左端が `convertToPixel(lowerBound)` と、右端が `convertToPixel(upperBound)` と、いずれも 0.5 ピクセル未満の差で一致する。
2. 同じ 2 通りで、軸範囲が指定した `min` / `max` と一致する。
3. 度数 0 の階級を含む入力と、階級が 2 つだけの入力でも 1 と 2 が成り立つ。
4. 階級幅が 0 の入力では、矩形が 1 つだけ `MIN_BIN_PIXEL_WIDTH` の幅で描かれる。

幅を 2 通り試すのは、片方だけではピクセル幅を定数で埋めた実装が通ってしまうためである。

### 5.3 最頻階級の強調

`modalBinIndexes` が示す階級は、色に加えて上端の太線と直接ラベルで示す（D4-15）。
同数の最頻階級が複数あるとき、すべてを同じ表現で示す。
S1-D1 6.2 が最頻値を配列で返す判断をしたのと同じ理由であり、片方だけを選ばない。

`modalBinIndexes` が 3 件以上のときは強調をやめ、要約文で「度数が最大の階級が n 件ある」と述べる。
図の大半が強調色で埋まると強調の意味がなくなる。

### 5.4 落とし穴ラボでの再計算

S1-I2 の外れ値追加・削除・標本数変更は、そのつど `histogram` を呼び直す。
階級幅と階級数はデータに応じて変わり、境界は丸めない（S1-D1 7.3）。
その結果、1 点の追加で階級の切れ目が動くことがある。

これは仕様であり、抑制しない。
「1 点で図が変わる」ことがこの教材の観察対象である（FR-PIT-001 以降）。
ただし要約文がそのつど階級幅と階級数を述べるため、読み手は変化の中身を言葉でも追える（8.3）。

---

## 6. 箱ひげ図の描画契約

### 6.1 定義は `analysis-core` に置く

箱ひげ図の 5 数・フェンス・外れ値は統計計算であり、ADR-003 により `analysis-core` が持つ。
S1-D1 は箱ひげ図を扱っていないため、本書が型と関数を定める。

```ts
// multiplier は有限かつ正（0 を含まない）。定義域の検査は 6.2.1
export type WhiskerRule =
  | { kind: "tukey"; multiplier: number }
  | { kind: "min-max" };

export interface BoxPlotSummary {
  count: number;
  minimum: number;
  lowerWhisker: number;
  firstQuartile: number;
  median: number;
  thirdQuartile: number;
  upperWhisker: number;
  maximum: number;
  interquartileRange: number;
  lowerFence: number | null;
  upperFence: number | null;
  lowerOutliers: number[];
  upperOutliers: number[];
  whisker: WhiskerRule;
}

export function boxPlot(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
  definition: DefinitionOptions,
  whisker: WhiskerRule,
): AnalysisResult<BoxPlotSummary>;
```

`StatisticKey` へ `"box-plot"` を足す（S1-D1 9.1 が `"histogram"` を足したのと同じ扱いであり、複合結果を指すキーとしてのみ現れる）。
`BoxPlotSummary` は `SerializableValue` の範囲に収まるため、Worker 境界へ追加の制約はない（data-contract 3.3）。
`AnalysisJobKind` へ `"box-plot"` を、`AnalysisClient` へ `boxPlot` を足す。

この関数の実装先は S1-I5 の PR とする（12.3）。
S1-I1（DEV-698）へ入れると、S1-I1 が S1-D4 の完了を待つことになり、S1-D1 だけに依存する現在の依存関係が変わる。

### 6.2 ひげの既定は Tukey の 1.5×IQR（D4-06）

既定を `{ kind: "tukey", multiplier: 1.5 }` とする。
要件 9.2 は分布・外れ値の項目として「IQR境界」と「箱ひげ図」を並べており、箱ひげ図の役割は外れ値候補を図の上で示すことである。
最小最大までひげを伸ばすと外れ値が図に現れず、要件 9.2 の IQR 境界と図が別物になる。

`{ kind: "min-max" }` も実装する。
教材が「ひげの定義を変えると外れ値が消える」ことを見せる余地を残すためであり、S1 の 4 本で使うかどうかは原稿側の判断である。

ひげの端は次のように置く。

- `tukey` のとき、下ひげは下側フェンス `Q1 − multiplier × IQR` 以上の実データの最小値、上ひげは上側フェンス `Q3 + multiplier × IQR` 以下の実データの最大値に置く。フェンスそのものには置かない。
- `min-max` のとき、下ひげは最小値、上ひげは最大値に置き、`lowerFence` と `upperFence` は `null`、外れ値は空配列とする。

ひげをフェンスの位置に置かないのは、フェンスが実在しない値だからである。
ひげの先端が実データの位置にあれば、図から読める「いちばん端の正常値」がそのままデータの値になる。

フェンスと等しい値は外れ値にしない（境界は閉じている）。
境界にちょうど載る値の扱いを決めておかないと、期待値の作り手ごとにゴールデンテストの答えが変わる。

### 6.2.1 `multiplier` の定義域（D4-20）

`multiplier` は `Number.isFinite(multiplier) && multiplier > 0` を満たす値に限る。
型の上では `number` であるため、この条件は実行時に検査する。

検査は 2 か所で行い、同じ述語を使う。

| 場所 | 検査 | 不正値の扱い |
|---|---|---|
| `analysis-core` の `boxPlot` 入口 | `Number.isFinite && > 0` | `STAT-BOX-002`（error）を返し `value` を省略する |
| `content-schema` の `ChartDescriptor.whisker` | 同上 | `CONTENT-CHART-002`（error）で `pnpm validate:content` を失敗させる |

公開 API と教材スキーマの両方を通り得るため、片方だけでは塞げない。
`content-schema` 側で止めれば原稿の誤りは公開前に落ちるが、`boxPlot` は `apps/web` と将来の Worker からも直接呼ばれる。

不正値をそのまま通すと次が起きる。

- 負の値では `Q1 − multiplier × IQR` が `Q3 + multiplier × IQR` より大きくなり、下側フェンスと上側フェンスが反転する。すべての点が「フェンスの外」にも「内」にもなり得る。
- 0 ではフェンスが Q1 と Q3 に一致し、四分位範囲の外側の点がすべて外れ値になる。6.3 の IQR = 0 と見分けが付かない。
- `NaN` との比較はつねに偽であり、外れ値の判定が黙って 0 件になる。
- `Infinity` と `NaN` は `SerializableValue` の範囲を外れ、Worker 応答の JSON 化で `null` へ落ちる（data-contract 3.3）。境界値が `null` になった `BoxPlotSummary` は 6.6 の 5 数へ渡せない。

`STAT-BOX-002` を warning ではなく error にするのは、ひげの定義が決まらないまま箱ひげ図を描くと、外れ値でない点を外れ値として見せることになるためである。
既定値へ黙って落とす扱いもしない。教材が「1.5 倍で描いた」と説明している図が別の倍率で描かれる余地を残さない。

境界値の扱いは 6.7 のケース 9 から 12 で固定する。

### 6.3 IQR が 0 のとき

IQR が 0 でも値がすべて同じとは限らない（たとえば `0, 1, 1, 1, 1, 1, 2`）。
このときフェンスは Q1 = Q3 の一点に潰れ、それ以外のすべての値が外れ値になる。

計算は止めず、そのまま返す。
そのうえで `STAT-BOX-001`（warning）を添え、「四分位範囲が 0 のため、ひげが潰れて多くの点が外れ値として表示されている」ことと、ヒストグラムでの確認を代替として示す。
図を描かない判断はしない。潰れた箱ひげ図が出ること自体が、この分布に箱ひげ図が向かないという情報である。

値がすべて同じ場合は S0 からの `STAT-CONST-001` だけを立て、`STAT-BOX-001` は立てない。
「ばらつきが 0 である」という説明が先にあれば、ひげが潰れている理由はそこから読める。
したがって `STAT-BOX-001` の条件は「IQR が 0 であり、かつ値がすべて同じではない」とする。
両方が立つ状態を許すと、同じ入力に対する期待値が実装ごとに割れる。

### 6.4 外れ値点の描画（D4-08）

外れ値は `ScatterChart` の別系列として描く。
`BoxplotChart` の系列は箱とひげだけを担当する。

同じ値の外れ値が重なると件数が読めないため、次の 2 つを行う。

- 点を半透明にし、重なりの濃さで多重度が見えるようにする。
- 表形式代替に外れ値の全件を値の昇順で載せる（8.4）。

描画する外れ値点の上限は 200 点とする。
超過したときは値の絶対的な外れ度合いが大きい順に 200 点を描き、`CHART-OUTLIER-001`（warning）で打ち切った件数を伝える。
ここで LTTB などの集約をしないのは、外れ値が「1 点ずつ意味を持つ点」であり、間引いた形を外れ値として見せると教材の主張と食い違うためである。
大量点の集約は散布図の話であり、S2-D1 が扱う（4.3）。

### 6.5 分位数方式に従う（D4-07）

箱ひげ図の Q1 と Q3 は、利用者が選んだ `DefinitionOptions`（S1-D1 3.2）に従う。
方式を切り替えると箱の上下端が動く。

Tukey のヒンジ（中央値で 2 分した各半分の中央値）は使わない。
S1-D1 12.2 が S1-D4 へ渡した前提のとおりであり、箱の上下端と数字の実況に出る Q1 / Q3 が別の値になる状態を作らないためである。
ひげのフェンスに Tukey の名を使うのは 1.5×IQR の規則を指すのであって、ヒンジのことではない。

これはヒストグラムの扱いと逆である。
S1-D1 7.2 は、Freedman-Diaconis が使う IQR を常に type 7 で計算すると決めた。
階級幅が分位数方式で動くと、教材で「Q1 の定義を変える」操作をしたときに、変わったのが数値なのか階級なのかを読み分けられないからである。

箱ひげ図では Q1 と Q3 が描画対象そのものであり、階級のような枠ではない。
方式を変えたときに箱が動くことが、まさに教材の見せたい変化である。
フェンスと外れ値の判定も、同じ方式で求めた IQR を使う。

要約文はつねに採用した方式を述べる（8.3）。
図だけを見て「Q1 が動いた」と読めても、なぜ動いたかは方式の表示がなければ分からない。

### 6.6 Props

```ts
export interface BoxPlotChartProps {
  result: AnalysisResult<BoxPlotSummary>;
  valueAxis: AxisDescriptor;
  seriesLabel: string;              // 箱 1 つ分の名前（S1 は 1 系列）
  overlays: ChartOverlay[];
  decimals: number;
}
```

ECharts の `boxplot` 系列は 1 データ項目を `[最小, Q1, 中央, Q3, 最大]` の 5 数で受け取る。
ここへ渡すのは `lowerWhisker` / `firstQuartile` / `median` / `thirdQuartile` / `upperWhisker` であり、`minimum` と `maximum` ではない。
`minimum` と `maximum` は表形式代替と要約文にだけ現れる。

この対応を取り違えると、外れ値がひげの中に取り込まれて図と外れ値点が二重に食い違う。
S1-I5 は、`tukey` かつ外れ値が 1 点以上ある入力で、ひげの端が `minimum` / `maximum` と異なることを検査するテストを置く。

S1 では 1 系列だけを描く。
群別の並列箱ひげ図（層別）は S2 以降の範囲であり、`seriesLabel` を配列化する形で拡張できるようにしておく。

### 6.7 ゴールデンテストの必須ケース

`AGENTS.md`「実装上の不変条件」 のテストファーストに従い、S1-I5 の着手前に次の期待値を用意する。
いずれも `analysis-core` 側で厳密に導出でき、Excel 実機の採取（S1-H1）を待たない。
ケース 9 から 13 は `multiplier` の定義域の境界であり（6.2.1）、ゴールデンテストではなく単体テストで扱ってよい。

| # | 入力 | 確認する点 |
|---|---|---|
| 1 | n = 1 | 5 数がすべて同じ値。IQR = 0。外れ値なし。`STAT-CONST-001` だけが立ち `STAT-BOX-001` は立たない（6.3） |
| 2 | n = 2 | ひげが両端の実データに置かれる |
| 3 | 全要素が同一 | `STAT-CONST-001` が立ち、外れ値が 0 件。`STAT-BOX-001` は立たない |
| 4 | `0, 1, 1, 1, 1, 1, 2` | IQR = 0 かつ値が一様でないため `STAT-BOX-001` が立ち、`0` と `2` が外れ値になる |
| 5 | フェンスにちょうど等しい値を含む | その値が外れ値にならない（6.2） |
| 6 | 同じ入力で type 2 / 6 / 7 | Q1 と Q3、フェンス、外れ値件数が方式ごとに異なる |
| 7 | `min-max` 指定 | ひげが最小最大に一致し、フェンスが `null`、外れ値が空配列 |
| 8 | 欠損を含み `missingPolicy` が `omit` | 除外後の件数で 5 数が決まる |
| 9 | `multiplier` が `0` | `STAT-BOX-002` が立ち `value` が省略される（6.2.1） |
| 10 | `multiplier` が `-1.5` | 同上 |
| 11 | `multiplier` が `NaN` | 同上 |
| 12 | `multiplier` が `Infinity` | 同上 |
| 13 | `multiplier` が `Number.MIN_VALUE`（正の最小値） | 検査を通り、フェンスが Q1 / Q3 とほぼ一致する |

---

## 7. オーバーレイ

### 7.1 独自 SVG と ECharts の使い分け

技術仕様書 11.1 は「平均、中央値、規格線の教材」を独自 SVG/Canvas に割り当てている。
本書はこれを次のように読み替える。

| 図 | 方式 |
|---|---|
| ヒストグラム、箱ひげ図、散布図、時系列 | ECharts Canvas。オーバーレイも ECharts の中で描く |
| 1 次元の点プロット（現行の `PointPlot`）、値の位置関係だけを示す図解 | 独自 SVG |
| 印刷用の図 | 独自 SVG（S6 以降） |

同じ図の枠線と軸を ECharts が描き、その上に自前の SVG を重ねる形は採らない（D4-09）。
軸のスケールを 2 つの実装が別々に持つことになり、リサイズと軸範囲の変更のたびに規格線の位置がずれる余地が生まれる。
表形式代替と要約文も、オーバーレイの値をどちらの実装から取るかで分岐する。

### 7.2 `markLine` と `markArea` を使う

ECharts の `MarkLineComponent` と `MarkAreaComponent` を登録済みであり（3.2）、軸のスケールはコンポーネント側が持つ。

- 値線（平均、中央値、目標値、参照値）と規格線は `markLine`
- ±nσ 帯と公差帯は `markArea`

### 7.3 型

```ts
export type ChartOverlay =
  | {
      kind: "value-line";
      id: string;
      label: string;
      value: number;
      role: "mean" | "median" | "reference";
      decimals: number;
    }
  | {
      kind: "spec-limit";
      id: string;
      label: string;
      value: number;
      side: "lower" | "upper";
      decimals: number;
    }
  | {
      kind: "band";
      id: string;
      label: string;
      from: number;
      to: number;
      role: "sigma" | "tolerance";
      decimals: number;
    };
```

`value` と `from` / `to` は呼び出し側が渡す確定値である。
図のコンポーネントは平均も標準偏差も計算しない（4.2）。
±2σ 帯であれば、教材側の実行時が `descriptive` の結果から `mean − 2 × sampleStdDev` と `mean + 2 × sampleStdDev` を作って渡す。

`decimals` は S1-D1 8 章の表示桁規則に従い、ラベルの表示だけに使う。
オーバーレイの位置は丸めない値で決める。

### 7.4 軸範囲との関係

規格線は軸の範囲に必ず含める。
データの外にある規格線を描かないと、規格外の工程であることが図から読めなくなる。
軸を広げたときは `CHART-SPEC-001`（warning）で「規格線を含めるため軸を広げた」ことを伝え、要約文にも書く。

帯（`band`）は軸範囲へ収まる部分だけを描く。
±3σ 帯が観測値の外へ大きく出ていても、軸を広げると分布そのものが潰れて読めなくなる。
要約文には帯の両端の値をつねに書くため、図に写らない部分も言葉では追える。

### 7.5 見分けの規則（D4-15）

| 種類 | 線 | ラベル |
|---|---|---|
| 規格線（`spec-limit`） | 実線・太め | 線の端に直接ラベル。`side` に応じて「下限規格」「上限規格」を併記 |
| 平均（`value-line` の `mean`） | 破線 | 直接ラベル＋値 |
| 中央値（`value-line` の `median`） | 一点鎖線 | 直接ラベル＋値 |
| 参照値（`value-line` の `reference`） | 点線 | 直接ラベル |
| σ 帯 | 淡い塗り＋境界の細い破線 | 帯の内側に「±2σ」等 |

色はデザイントークン（`apps/web/src/styles/tokens.css`）から取り、線種と直接ラベルだけで区別が付く状態を保つ。
凡例を離れた場所に置いて色で対応させる形にしない（要件 11.4「色だけで状態を表現しない」）。
非テキスト要素のコントラスト比は 3:1 以上とする（WCAG 2.2 の 1.4.11。要件 11.4 の WCAG 2.2 AA 目標）。

オーバーレイが 5 本を超えると直接ラベルが重なる。
S1 では 1 つの図に載せるオーバーレイを 5 件までとし、超えたときは `CHART-OVERLAY-001`（warning）で伝えて 5 件目までを描く。

---

## 8. グラフアクセシビリティ（S1 の最低ライン）

### 8.1 S1 の必須項目

技術仕様書 11.5 と要件 11.4 / 14.6 のうち、S1-I5 で必ず満たす項目を次の 6 件とする。

| # | 項目 | 節 | 根拠 |
|---|---|---|---|
| 1 | 図タイトル、軸名、単位を文字で持つ | 8.2 | 技術仕様書 11.5 |
| 2 | 要約文を持つ | 8.3 | 技術仕様書 11.5、要件 14.6 |
| 3 | 主要値の表形式代替を持つ | 8.4 | 要件 11.4、14.6 |
| 4 | 色だけに依存しない | 8.5 | 要件 11.4、14.6 |
| 5 | キーボードで図の内容へ到達できる | 8.6 | 要件 11.4、14.6 |
| 6 | `prefers-reduced-motion` に対応する | 8.6 | 技術仕様書 11.5、要件 11.4 |

### 8.2 図は 3 点セットで出す（D4-10）

`ChartFrame` は次の構造を出す。

```html
<figure aria-labelledby="chart-<id>-title">
  <figcaption>
    <p id="chart-<id>-title" class="chart__title">図タイトル</p>
    <p class="chart__summary">要約文</p>
  </figcaption>
  <div class="chart__canvas" aria-hidden="true"><!-- canvas --></div>
  <details>
    <summary>この図の数値を表で見る</summary>
    <table>...</table>
  </details>
  <!-- 通知（10 章） -->
</figure>
```

canvas を包む要素は `aria-hidden="true"` とし、`role="img"` と `aria-label` を付けない。
`figcaption` に要約文があるため、canvas 側にも同じ文字列を置くと 1 つの図が 2 回読み上げられる。
図の内容を担うのは `figcaption` の要約文と `table` であり、canvas はその視覚的な表現である。

図タイトルを見出し要素にしないのは、文書のアウトラインを図の数だけ分岐させないためである。
教材内の見出し階層は S1-D2 8.1 の表示テンプレートが持つ。

表は `details` で折りたためるが、DOM からは外さない。
折りたたみの開閉は視覚的な整理のためであり、支援技術と検索が到達できる状態を保つ。

`chart-engine` の読み込み中と、描画に失敗したときは、`div.chart__canvas` の位置に文字の代替を出す。
`figcaption` と `table` はどちらの場合も同じように出る。

図タイトル・軸名・単位は 9 章の教材の宣言から来る。
単位が未設定のときは軸名だけを出し、単位を推測して補わない。

### 8.3 要約文の作り方（D4-11）

要約文は 2 つの部分からなる。

前半（定型）はコードが値から組み立てる。
後半（読み方）は教材の原稿が書く（9 章の `readingHint`）。

ヒストグラムの定型部分は次の要素をこの順で述べる。

1. 何のヒストグラムか（軸名と単位）
2. 有効件数
3. 階級数と階級幅、階級の決め方
4. 最も度数が多い階級とその区間、度数
5. オーバーレイがあれば、その値と位置

箱ひげ図の定型部分は次のとおりである。

1. 何の箱ひげ図か（軸名と単位）
2. 有効件数
3. 中央値、Q1、Q3、四分位範囲
4. ひげの定義と両端の値
5. 外れ値の件数と、あればその範囲
6. 採用した分位数の方式（6.5）
7. オーバーレイがあれば、その値と位置

数値の表示桁は S1-D1 8 章の規則に従い、図の軸ラベル・表形式代替・要約文で同じ桁にする。

定型部分は状態が変わるたびに現在の `Histogram` / `BoxPlotSummary` から組み立て直す。
前回の値を持ち回して差分だけを更新する形にしない。
後半（`readingHint`）は現在のデータに依存しない読み方に限る（9 章）。
この 2 つが揃って初めて、要約文が図と食い違わないことが状態によらず保証される。

要約文を `aria-live` にはしない。
落とし穴ラボの操作は数値の実況（S1-D2 8.2）をすでに読み上げており、図の要約まで live にすると 1 回の操作で二重に読み上げられる。
図の要約は操作後に読み手が自分で参照する位置（`figcaption`）に置く。

教材の `accessibilitySummary`（data-contract 4.4、品質ゲート `CONTENT-A11Y-001`）は教材全体の要約であり、図ごとの要約とは別物である。
どちらかで代用しない。

### 8.4 表形式代替

ヒストグラムの表は 1 階級 1 行とする。

| 列 | 内容 |
|---|---|
| 階級 | `bins[].index` に 1 を足した番号 |
| 範囲 | `includesUpperBound` が偽なら「<下限> 以上 <上限> 未満」、真なら「<下限> 以上 <上限> 以下」 |
| 度数 | `bins[].count` |
| 相対度数 | `count / totalCount` を百分率で表示 |

最頻階級の行は、色ではなく列内の文字（「最多」）で示す。

箱ひげ図の表は項目と値の 2 列とし、`minimum`、`lowerWhisker`、`firstQuartile`、`median`、`thirdQuartile`、`upperWhisker`、`maximum`、`interquartileRange`、`lowerFence`、`upperFence`、外れ値の件数を並べる。
外れ値の値そのものは、表の後ろに昇順で並べた別の一覧として置く（6.4）。
`lowerFence` と `upperFence` が `null`（`min-max` 指定）のときは行を出さず、「ひげの定義：最小最大」を項目として出す。

表には `caption` を付け、見出しセルへ `scope` を付ける。
セルの数値は右揃えにし、桁を揃える。

階級数は `MAX_BINS = 200` で上限が付いている（S1-D1 7.2）ため、ヒストグラムの表は最大 200 行である。
技術仕様書 18.4 の仮想スクロール（初期 100 行）はデータ表の話であり、200 行の表形式代替はそのまま出す。

### 8.5 色だけに依存しない

7.5 の線種と直接ラベルに加えて、次を守る。

- 外れ値点は色に加えて記号（ひし形）で示し、箱ひげ図の箱・ひげと形で区別する。
- 最頻階級は色に加えて上端の太線と「最多」のラベルで示す（5.3）。
- 図の中で意味を持つ色は、必ず要約文か表形式代替のどちらかに文字としても現れる。

### 8.6 キーボードと動き（D4-12、D4-14）

canvas 要素と ECharts のコンテナに `tabindex` を付けない。
ECharts が内部で持つフォーカス移動も使わない。

技術仕様書 11.5 は「キーボードで選べる代表点またはデータ一覧」を求めており、S1 は後者で満たす。
`details` の `summary` はフォーカス可能であり、開くと表のセルへ到達できる。
canvas をフォーカス可能にすると、フォーカスは当たるが読み上げる中身がない状態になる。

代表点をキーボードで巡回する経路は S6-D1 の範囲とする（8.7）。

`prefers-reduced-motion: reduce` のとき、ECharts の `animation` を `false` にする。
メディアクエリの変化を監視し、実行中に設定が変わったら次の `setOption` から反映する。

### 8.7 S6-D1 へ送る項目

次は S1 で扱わず、S6-D1（品質仕上げのアクセシビリティ設計）へ送る。

| 項目 | 送る理由 |
|---|---|
| axe-core による自動検査の CI 組み込み | 対象は全画面であり、図だけ先に組んでも全体の基準にならない（技術仕様書 20.7） |
| スクリーンリーダー実機での読み上げ確認 | 実機と支援技術の組み合わせが要る |
| キーボードで代表点を巡回する操作 | 図の種類が出そろってから設計しないと、図ごとに操作が変わる |
| 色覚多様性を想定したパレットの全面設計 | デザイントークン全体の設計と一体（要件 14.6） |
| 文字拡大 200% でのレイアウト | 画面全体のレイアウト設計と一体（要件 11.4） |
| 印刷用 SVG 出力 | 7.1 の使い分けの拡張 |

S1 は「図が出た時点で、その図の内容が文字でも表でも取れる」ところまでを保証する。

### 8.8 tooltip と `dangerouslySetInnerHTML`（D4-13）

ECharts の tooltip は既定で HTML を組み立てて DOM へ挿入する。
`formatter` が返す文字列はそのまま HTML として解釈されるため、`dangerouslySetInnerHTML` と同じ性質を持つ（`CLAUDE.md` の境界、技術仕様書 19.2）。

`tooltip.renderMode` を `"richText"` に固定する。
この設定では tooltip が canvas の中に描かれ、HTML の組み立てが発生しない。

これは CSP の縮小にも効く。
技術仕様書 17.1 は `style-src 'unsafe-inline'` を可能なら縮小するとしている。
HTML tooltip は要素へインラインスタイルを書き込むため、`unsafe-inline` を外すと動かなくなる。
`richText` にはその依存がない。

tooltip に載せる文字列は、数値（自分で丸めた値）と教材が与えるラベルだけで組み立てる。

---

## 9. 教材からの宣言（D4-16）

`InteractiveLesson` へ `charts` を追加する。
S1-D2 は図の描画契約を本書へ送っており（同 spec 2.2）、教材テンプレート側に図の宣言はまだない。

```ts
export type ChartDescriptor =
  | {
      kind: "histogram";
      id: string;
      title: string;
      valueAxisLabel: string;
      unit?: string;
      binning: BinningOptions;          // S1-D1 7.2
      overlays: ChartOverlayRef[];
      readingHint: string;
    }
  | {
      kind: "box-plot";
      id: string;
      title: string;
      valueAxisLabel: string;
      unit?: string;
      whisker: WhiskerRule;             // 6.1
      overlays: ChartOverlayRef[];
      readingHint: string;
    };

export type ChartOverlayRef =
  | { kind: "metric-line"; id: string; label: string; metric: string; role: "mean" | "median" | "reference" }
  | { kind: "sigma-band"; id: string; label: string; sigmaMultiple: 1 | 2 | 3 }
  | { kind: "spec-limit"; id: string; label: string; side: "lower" | "upper"; value: number };
```

図が描くのは、つねに教材のシミュレーションの現在値である（`simulation.datasetId` の測定列）。
S1 の教材は 1 列しか扱わないため、列の指定は持たせない。

`metric-line` の `metric` は `metrics[].id` を指す。
指標として画面に出ている値だけを線として引ける形にすることで、図の線と数字の実況（S1-D2 5 章）が同じ値を指すことを保証する。

`sigma-band` の中心と幅は、教材の実行時が `descriptive` の結果から作る（7.3）。
`sigmaMultiple` を 1 / 2 / 3 に限るのは、要件 8.4 の「±nσ の理論包含率と実測包含率」が扱う範囲である。

`spec-limit` の `value` は原稿が持つ固定値である。
利用者が自分のデータへ規格値を入力する経路は S5 の範囲であり、S1 の教材では架空データに対する固定値になる。

`readingHint` は要約文の後半に置く教材固有の読み方である（8.3）。
**現在のデータに依存しない読み方だけを書く**（D4-21）。

`readingHint` は無条件の固定文字列であり、教材のどの状態でもそのまま要約文へ入る。
一方で図が描くのはシミュレーションの現在値であり、S1-I2 は分布切替・外れ値追加・標本数変更を行う（FR-PIT-001 以降）。
そのため「左に裾を引いている」のようなデータの所見をここへ書くと、分布を切り替えたあとも同じ文が残り、図と食い違う。
canvas を `aria-hidden` にしている以上（8.2）、要約文は支援技術にとって図の唯一の説明であり、そこに古い統計的解釈が断定として残ることになる。

| 書いてよい（読み方） | 書いてはいけない（所見） |
|---|---|
| 「左右の裾の長さを比べてください」 | 「左に裾を引いている」 |
| 「山が 1 つか 2 つかを見てください」 | 「山が 2 つある」 |
| 「平均線が山の頂上からどれだけ離れているかを見てください」 | 「平均が中央値より大きい」 |

状態に依存する所見は `observations` が担う（S1-D2 5 章）。
`observations` は条件付きで表示され、条件は現在の状態から評価される。
同じ内容を `readingHint` へ書くと、条件のない複製ができる。

この区別は機械検査できない。
`readingHint` は固定文字列であり、静的解析からは「読み方」と「所見」を判別できないためである。
したがって次の 3 つで担保する。

1. 上表の区別を S1-I3 の受入条件に入れる（13.3）。
2. 原稿レビュー（HG-2）のチェック項目にする。
3. S1-I5 が、分布を切り替えたあとの要約文が現在の値と矛盾しないことを検査する（13.1 の 15）。要約文の定型部分はつねに現在の `Histogram` / `BoxPlotSummary` から組み立て直す。

品質ゲートを 2 件追加する（data-contract 5.2 の一覧へ）。

| ゲート | 対象 | 合格条件 | severity | コード |
|---|---|---|---|---|
| 図の宣言の必須項目 | `charts[]` | 各要素の `title`、`valueAxisLabel`、`readingHint` が空白のみでなく、`overlays` の各 `label` が空でない | error | `CONTENT-CHART-001` |
| ひげの倍率の定義域 | `charts[].whisker` | `kind` が `tukey` のとき `Number.isFinite(multiplier) && multiplier > 0`（6.2.1） | error | `CONTENT-CHART-002` |

`charts` が 0 件であることは許す。
要件 8.4 はヒストグラムを初期コンテンツの必須範囲に挙げているが、それは教材群全体に対する要件であり、1 本ごとの必須ではない。

既存のゲートは次のように範囲が広がる。

- `CONTENT-REF-002`（S1-D2 9.1）の解決対象へ `charts[].overlays[].metric` を加える。
- `CONTENT-DUP-002`（S1-D2 9.1）の一意性検査へ `charts[].id` と `charts[].overlays[].id` を加える。

---

## 10. 診断コード（D4-17）

### 10.1 `CHART` ドメインを本書が開く

data-contract 7.2 は `CHART` ドメイン（グラフ、管理図）の所有を `apps/web`、決めるタスクを S2-D1 としている。
描画基盤が S1 へ前倒しされたため、決めるタスクを本書へ移す（12.1）。

コードの実体は `apps/web` のレジストリファイルへ置き、全レジストリを結合して重複と書式違反を検査するテスト（data-contract 7.2）の対象へ加える。

### 10.2 定義するコード

| コード | severity | 代替提示 | 内容 |
|---|---|---|---|
| `CHART-RENDER-001` | error | 必要 | 描画コンテキストを取得できない、または `chart-engine` の読み込みに失敗した。表形式代替のみを表示する |
| `CHART-DATA-001` | warning | 必要 | 描画対象の有効な値が 0 件で、図に描くものがない |
| `CHART-OUTLIER-001` | warning | 必要 | 外れ値点が描画上限（200 点）を超えたため打ち切った（6.4） |
| `CHART-SPEC-001` | warning | 不要 | 規格線を含めるため軸範囲を広げた（7.4） |
| `CHART-OVERLAY-001` | warning | 不要 | オーバーレイが 5 件を超えたため 5 件目までを描いた（7.5） |

`requiresAlternative` が真のコードは `alternatives` を空配列にできない（data-contract 6.3）。
`CHART-RENDER-001` と `CHART-DATA-001` の代替は表形式代替の参照、`CHART-OUTLIER-001` の代替は表形式代替の外れ値一覧とする。

これらは `apps/web` が作る UI 側の通知であり、`AnalysisResult` には載らない。
表示は `AnalysisWarning` と同じ 4 要素（何が起きているか、影響、確認すべき点、代替）で行い（data-contract 6.3）、`analysis-core` 由来の警告と同じ枠に並べる。
読み手にとって「この図がどう描かれたか」の説明は 1 か所にある方がよい。

### 10.3 `analysis-core` へ追加するコード

S1-D1 10.1 の 9 件へ次の 2 件を追加する。

| コード | severity | 代替提示 | 内容 |
|---|---|---|---|
| `STAT-BOX-001` | warning | 必要 | 四分位範囲が 0 のためひげが潰れ、多くの点が外れ値になっている（6.3）。代替はヒストグラムでの分布の確認 |
| `STAT-BOX-002` | error | 不要 | ひげの倍率が有限の正の数でない（6.2.1）。単独の `boxPlot` 呼び出しで結果を返せない |

`STAT-BOX-002` は入力の不正であり、`STAT-INPUT-001` や `STAT-NUM-001` と同じく代替提示を要さない（data-contract 6.3）。

---

## 11. 再描画と性能

### 11.1 差分更新

技術仕様書 18.3 は「グラフの再生成ではなく series 差分更新を優先する」としている。

`useEChart` は次の規則で `setOption` を呼ぶ。

- 系列のデータだけが変わったときは既定の merge で `series[].data` を差し替える。
- 軸の構成（軸の種類、系列の本数、オーバーレイの本数）が変わったときだけ `notMerge: true` を使う。
- `dispose()` は React の effect の cleanup で必ず呼ぶ。教材の切り替えでインスタンスが残ると canvas とリスナーが漏れる。

`init` のオプションは `{ renderer: "canvas", useDirtyRect: true }` とする。
`useDirtyRect` は変化した領域だけを再描画する。
描画の乱れが出た場合は図単位で無効化できるようにしておく。

### 11.2 操作中の更新

NFR-PER-003 はスライダー操作の反応を 100ms 程度以内、可能なら 60fps としている。

- スライダーとドラッグの入力は `requestAnimationFrame` でまとめる（技術仕様書 11.2、18.3）。
- 統計の再計算は `AnalysisClient` を通す。10,000 行を超える入力は Worker へ回る（`analysis-client.ts` の `WORKER_ROW_THRESHOLD`）。
- 最新のリクエスト以外の結果を図へ反映しない（技術仕様書 10.3）。既存の `AnalysisClient` のジョブ取り消しをそのまま使う。

S1 の教材が扱うデータは数十件であり、この経路で余裕がある。
規約を先に決めるのは、S2 の散布図と S5 の自分のデータで同じラッパーを使うためである。

### 11.3 リサイズと軸範囲（D4-18）

コンテナの寸法変化は `ResizeObserver` で受け、`requestAnimationFrame` 1 フレームにまとめて `chart.resize()` を呼ぶ。
コンテナ幅が最小描画幅（240px とする）を下回るときは図を描かず、表形式代替だけを出す。

軸範囲は現在のデータに追従させ、初期状態へ固定しない。
外れ値を 1 点足したときに軸が伸びること自体が、教材の観察対象である（FR-PIT-001 以降）。
軸を固定すると、追加した点が図の外に消えて「何も起きていない」ように見える。

軸が伸びたことは要約文が述べる。
要約文はつねに階級幅と階級数（ヒストグラム）または 5 数（箱ひげ図）を含むため、図の見た目が変わった理由を言葉でも追える。

---

## 12. 他文書への差分

### 12.1 `data-contract.md` への差分

| 箇所 | 差分 |
|---|---|
| 4.4 `InteractiveLesson` | `charts: ChartDescriptor[]` を追加し、本書 9 章を参照する |
| 4.6 シミュレーションと指標の記述 | `ChartDescriptor` と `ChartOverlayRef` を追加する |
| 5.2 ゲート一覧 | `CONTENT-CHART-001` と `CONTENT-CHART-002` を追加し、`CONTENT-REF-002` と `CONTENT-DUP-002` の対象へ `charts` を含める旨を追記する |
| 7.2 ドメインの割り当て | `CHART` の「決めるタスク」を S2-D1 から S1-D4 へ変更する |
| 5.2 ゲート一覧（再掲） | `CONTENT-CHART-002`（ひげの倍率の定義域）を追加する |
| 7.3 S0 で定義するコード | `CHART` の最初の 5 件を本書が定義することを追記する |
| 9.3 リクエストとレスポンスの封筒 | `AnalysisJobKind` へ `"box-plot"`、`BoxPlotRequest` を追加する |

`BoxPlotRequest` は次の形とする。

```ts
export interface BoxPlotRequest {
  values: Float64Array | number[];
  missing: MissingPolicy;
  columnLabel?: string;
  definition: DefinitionOptions;
  whisker: WhiskerRule;
}
```

### 12.2 `technical-spec.md` への差分

| 箇所 | 差分 |
|---|---|
| 3.1 推奨構成 | グラフの行の「Canvas/SVG」から SVG を外し、本書 3.3 を参照する |
| 11.1 描画方式の使い分け | ECharts Canvas の行へヒストグラムを加え、「平均、中央値、規格線の教材」の行を独自 SVG と `markLine` / `markArea` の使い分け（本書 7.1、7.2）へ書き換える。同 spec への参照を添える |
| 11.5 グラフアクセシビリティ | S1 時点の必須項目として本書 8 章を参照する |
| 18.1 バンドル予算 | 予算表の単位を gzip 換算に統一し、「描画基盤チャンク gzip 200KB 以下」を追加する（本書 3.7） |
| 18.2 コード分割 | 「EChartsの使用頻度が低いチャート」を「描画基盤（`chart-engine`）全体」へ具体化する（本書 3.6） |

### 12.3 `s1-d1-descriptive-api-spec.md` への差分

| 箇所 | 差分 |
|---|---|
| 9.1 `StatisticKey` | `"box-plot"` を追加する |
| 9.3 追加する関数 | `boxPlot` を追加する（本書 6.1） |
| 10.1 追加するコード | `STAT-BOX-001` と `STAT-BOX-002` を追加する（本書 10.3） |

`boxPlot` の実装先は S1-I5 の PR とする（6.1）。
S1-I1（DEV-698）へ入れると、S1-D1 だけに依存している S1-I1 が S1-D4 の完了を待つことになり、依存グラフが変わる。
S1-I5 の PR が `packages/analysis-core` と `apps/web` の両方に触れることを、13.1 の受入条件に明記する。

### 12.4 `requirements.md` への差分

要件の変更はない。
要件 9.2 の「箱ひげ図」「IQR境界」と要件 14.6 のグラフ代替表現を、実装可能な契約へ具体化しただけである。
本書が解釈を加えたのは次の 2 件であり、いずれも本文に理由を記した。

- ひげの既定を Tukey の 1.5×IQR とした（6.2）。要件 9.2 は箱ひげ図と IQR 境界を並べているが、ひげの定義は書いていない。
- 要件 11.4 の「キーボードで主要操作を行える」を、図については表形式代替への到達で満たすと読んだ（8.6）。代表点の巡回は S6-D1 へ送る。

---

## 13. 下流タスクの受入条件

### 13.1 S1-I5（分布可視化基盤、DEV-700）

1. `echarts@6.1.0` を `apps/web` の依存へ追加し、`engine.ts` が 3.2 の許可リストのモジュールだけを登録している。
2. `pnpm build:desktop` が通る（外部 URL 0 件。3.3）。
3. `scripts/check-bundle-budget.mjs` が 3.7 の予算で通り、CI に組み込まれている。
4. `chart-engine` が分離チャンクになり、初期アプリシェルに ECharts が含まれていない（3.6）。
5. `LICENSES.html` が ECharts・zrender・tslib と Apache-2.0 を告知している（3.4）。
6. `analysis-core` に `boxPlot` と `BoxPlotSummary` があり、6.7 のゴールデンテスト 8 件が通る。
7. `ChartFrame` が 8.2 の構造を出し、`chart-engine` の読み込み前と描画失敗時にも要約文と表形式代替が出る。
8. ヒストグラムと箱ひげ図の Props が 5.1 と 6.6 のとおりで、`apps/web` に階級と分位数の計算がない。
9. 箱ひげ図の 5 数が `lowerWhisker` から `upperWhisker` であり、`minimum` / `maximum` でないことを検査するテストがある（6.6）。
10. `tooltip.renderMode` が `"richText"` であり、`dangerouslySetInnerHTML` を使っていない（8.8）。
11. `prefers-reduced-motion` でアニメーションが止まる（8.6）。
12. `CHART` の診断コード 5 件がレジストリにあり、重複と書式の検査に含まれている（10 章）。
13. `content-schema` に `ChartDescriptor` と `CONTENT-CHART-001` / `CONTENT-CHART-002` があり、`pnpm validate:content` が通る（9 章）。
14. 5.2.1 の受入テスト 4 件が Playwright の E2E として通る。
15. 分布を切り替えたあとの要約文が、そのときの `Histogram` / `BoxPlotSummary` の値と一致する（8.3）。少なくとも `normal` と `with-outlier` の 2 状態で検査する。
16. `boxPlot` が `multiplier` の定義域を検査し、6.7 のケース 9 から 13 が通る（6.2.1）。

この PR は `packages/analysis-core`、`packages/content-schema`、`apps/web`、`scripts/`、`tests/browser/` に触れる。

### 13.2 S2-D1 と S2-I3

1. S2-D1 は 5,000 点超の集約手法と閾値を決める（技術仕様書 11.4、NFR-PER-006）。
2. S2-D1 は大量点の表形式代替をどう成立させるかを決める。8.4 の全行表は 5,000 点では成立しない。
3. S2-I3 は `ChartFrame` と `useEChart` を再実装しない。散布図の系列と集約だけを足す（4.3）。
4. S2-I3 が `engine.ts` の許可リストへモジュールを足すときは、3.7 の予算検査を通す。

### 13.3 S1-I3（教材 4 本、DEV-701）

1. 図は 9 章の `charts` で宣言する。
2. `readingHint` に、現在のデータに依存しない読み方だけを書く（9 章の表）。データの所見は `observations` へ書き、定型部分を原稿へ複製しない。
3. Excel の統計グラフのヒストグラムと本ツールの階級が一致するとは書かない（S1-D1 7.6、11.2）。
4. Excel の箱ひげ図との一致も書かない（14 章）。

---

## 14. 未決事項と人間ゲート

| 項目 | 扱い |
|---|---|
| Excel の箱ひげ図のひげと外れ値の定義が本書と一致するか | S1-H1 の採取範囲（S1-D1 11.2）に箱ひげ図は入っていない。一致を確認するまで教材に書かない。採取を S1-H1 へ足すか S2 以降へ回すかは人間の判断 |
| `chart-engine` の予算 200KB | 3.7 で置いた値。S2-I3 の集約コンポーネントを足した時点で実測し直す |
| `useDirtyRect` の有効化 | 既定で有効にする（11.1）。描画の乱れが出た場合は図単位で無効化し、本書を改訂する |
| 外れ値点の描画上限 200 点 | 6.4 で置いた値。S5 で実データを扱うようになってから見直す |
| `MIN_BIN_PIXEL_WIDTH = 8` | 5.2 で置いた値。階級幅 0 の退化ケースだけに効く |
| 群別の並列箱ひげ図 | S1 では 1 系列のみ（6.6）。層別が要件に入るのは S2 以降 |
| 技術仕様書 18.1 の予算の単位 | 本書は gzip 換算と解釈した（3.7）。12.2 の差分として技術仕様書へ明記済み。解釈が誤りであれば技術仕様書側を正典として本書を直す |

人間ゲート（`docs/HUMAN_GATES.md`）との関係は次のとおりである。

- 3.4 の依存ライブラリのライセンス告知は HG-1 に触れる。本書は開発用ビルドで Apache-2.0 の告知を欠かさないところまでを定め、正式なライセンス一覧と SBOM の確定は HG-1 に残す。
- 図の読み方と `readingHint` の統計的な正しさは HG-2 の対象である。本書は描画契約と表示規則を定めるにとどまる。
- 本書は外部通信を増やさない。3.3 と 3.5 の測定はローカルのビルドで完結しており、成果物の外部 URL は 0 件である。
- S1-I5（DEV-700）の範囲に `analysis-core` の `boxPlot` を含める点は、Linear の Issue 説明へ反映する必要がある（範囲と状態の正典は Linear。`AGENTS.md`「Linear・ブランチ・PR」）。

## 15. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月30日 | 初版。ECharts の同梱方針（登録式・Canvas のみ・遅延読み込み）と実測したバンドルサイズ、ヒストグラムと箱ひげ図の描画契約、`analysis-core` への `boxPlot` 追加、オーバーレイの型、S1 時点のグラフアクセシビリティ必須 6 項目と S6-D1 へ送る項目、教材からの図の宣言、`CHART` 診断コード 5 件、S2-I3 との責務境界を確定 |
| 0.2-draft | 2026年7月31日 | レビュー指摘 3 件を反映。ヒストグラムの矩形を `BarChart` の `barWidth` から `custom` 系列へ変更し（`barWidth` はピクセル幅であってデータ単位ではない）、3 方式の実測比較と 2 通りのコンテナ幅での受入テストを追加（D4-19、5.2、5.2.1）。ひげの倍率の定義域を有限かつ正に限り、`STAT-BOX-002` と `CONTENT-CHART-002` を追加（D4-20、6.2.1）。`readingHint` を現在のデータに依存しない読み方に限定し、所見を `observations` へ振り分け（D4-21、9 章）。登録モジュールの変更に伴いバンドル実測値を採り直した（3.5） |
