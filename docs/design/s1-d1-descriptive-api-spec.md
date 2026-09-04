---
title: "記述統計 API 拡張 spec（S1-D1） — QC Compass"
version: "0.2-draft"
date: "2026-07-31"
language: "ja-JP"
status: "living"
---

# 記述統計 API 拡張 spec（S1-D1）

## 1. 本書の位置づけ

本書は S1 で `packages/analysis-core` に追加する記述統計の定義、API の形、表示桁と丸め規則を確定する設計文書である（Linear DEV-693、`docs/design/task-breakdown.md` 6 章の S1-D1）。

読者は下流の 3 タスクである。
S1-I1（記述統計コアの拡張、DEV-698）は本書の定義と型をそのまま実装する。
S1-H1（Excel 実機での期待値採取、DEV-697）は 11 章の採取項目リストだけを見ればよい。
S1-D4（分布可視化 spec、DEV-696）はビン境界と分位数の責務境界（7 章、12.2）を前提に描画契約を決める。

要件の正典は `docs/project/requirements.md`（9.1、9.2、OD-008）、技術構成の正典は `docs/project/technical-spec.md`（9.2、9.3、ADR-003、ADR-006）、データ契約の正典は `docs/design/data-contract.md`（S0-D1）、ゴールデンテストの正典は `docs/design/s0-d3-golden-test-spec.md`（S0-D3）である。
記述が食い違う場合は正典が優先し、本書を直す。
進捗と状態は書かない（正典は Linear。`AGENTS.md`「Linear・ブランチ・PR」）。

S0 で実装済みなのは件数、欠損数、合計、平均、中央値、最小、最大、レンジ、標本 / 母分散、標本 / 母標準偏差、IQR の 13 項目である（data-contract 6.7）。
要件 9.1 が挙げる基本統計のうち、最頻値、Q1 と Q3 の個別値、任意パーセンタイル、MAD、変動係数、歪度、尖度が未実装であり、本書はその 7 種と、要件 9.2 のヒストグラムのビン算法を対象とする。

## 2. スコープ

### 2.1 本書で確定する範囲

1. 分位数の補間方式の表現と、`DefinitionOptions` の拡張（3 章）
2. 追加する 7 種の統計量の定義、分母、欠損の扱い、Excel 関数との差（4 章、5 章）
3. 最頻値の返し方（6 章）
4. ヒストグラムのビン算法とビン境界の算出規則（7 章）
5. 表示桁と丸め規則の決定案（OD-008。8 章）
6. `analysis-core` の型と診断コードへの落とし込み（9 章、10 章）
7. S1-H1 の採取項目リストと、解析的に導出する項目の切り分け（11 章）
8. data-contract と S0-D3 spec への差分（12 章）

### 2.2 本書で確定しない範囲

| 対象 | 扱い |
|---|---|
| 箱ひげ図のひげの規則、外れ値点の描画 | S1-D4。本書は箱の Q1 と Q3 が従う分位数方式だけを渡す（12.2） |
| ECharts の同梱方針、グラフの要約文と表形式代替 | S1-D4 / S1-I5 |
| ロバスト Z スコア、実測包含率、上下一定割合を除いた範囲（要件 9.2） | S2-D1。本書は MAD と分位数という材料までを定める |
| Excel 工房での関数対応表と操作手順 | S1-D3。本書は定義差の有無だけを判定する（5.6） |
| 期待値 JSON の書式、許容誤差の較正手順 | S0-D3（確定済み）。本書は追加分の統計量を同じ書式へ載せる |
| CSV 列の小数桁の検出 | S5-D1。表示桁の規則 B（8.4）がこれを前提とする |
| 要件そのものの追加や変更 | 人間確認（`docs/HUMAN_GATES.md`）。本書は要件 9.1 の項目を実装可能な定義へ具体化するにとどまる |

### 2.3 決定一覧

| ID | 決定 | 根拠 |
|---|---|---|
| D1-01 | 分位数の補間方式は `DefinitionOptions` の `mode` から推論せず、方式を明示する必須項目として持つ | 3.2 |
| D1-02 | MVP が実装する補間方式は type 7、type 6、type 2 の 3 種に限る | 3.3 |
| D1-03 | `PERCENTILE.EXC` 相当（type 6）の定義域外の確率は結果を返さず `STAT-QNT-001` で失格させる | 3.4 |
| D1-04 | 歪度と尖度は標本版（Excel `SKEW` / `KURT` と一致）と母集団版を別フィールドで持ち、尖度は超過尖度に統一する | 5.4、5.5 |
| D1-05 | 高次中心モーメントは 2 パスで積み、分母には Welford の m2 を使う | 5.7 |
| D1-06 | MAD は中央絶対偏差とし、平均絶対偏差（Excel `AVEDEV`）は実装しない | 5.2 |
| D1-07 | 最頻値は昇順の全件を配列で返し、Excel `MODE.SNGL` の「最初に出現した値」には合わせない | 6.2 |
| D1-08 | 全値が異なるとき、および同数最頻値が 10 件を超えるとき、最頻値は `null` を返す | 6.3 |
| D1-09 | ヒストグラムの既定のビン規則は Freedman-Diaconis とし、破綻時は Scott、Sturges、単一ビンの順に退避する | 7.2 |
| D1-10 | ビン境界は最小値を起点とした等幅とし、きりのよい値へ丸めない | 7.3 |
| D1-11 | ビン区間は左閉右開とし、最終ビンだけ右も閉じる | 7.4 |
| D1-12 | 表示桁は統計量の種類ごとの既定表で決め、教材の `decimals` はその上書きとする | 8.3、8.4 |
| D1-13 | 丸めは表示層だけで行い、`Intl.NumberFormat` の `halfExpand` を使う | 8.2 |
| D1-14 | `STAT-SIZE-001` の閾値 30 は据え置く | 10.3 |
| D1-15 | 追加分の期待値のうち Excel 実機を要するのは 8 件に限り、残りは厳密計算と参照実装で先に置く | 11 章 |
| D1-16 | `MetricDescriptor.decimals` は規則 B（S5-D1）が入るまで必須項目のまま維持する | 8.6 |
| D1-17 | 極端な値の判定と指数表記は、表示単位へ変換した後の値に対して行う | 8.5 |

---

## 3. 分位数の定義切替

### 3.1 「一般統計定義」は一意に決まらない

S0 は type 7 だけを実装し、`DefinitionOptions` の `general` と `excel` のどちらでも同じ式を使っている（data-contract 8.3）。
S1 で両者を実際に分けようとすると、`general` に何を割り当てるかが問題になる。

分位数の標本推定量は一つに定まっていない。
Hyndman と Fan は既存の統計ソフトの実装を 9 種類へ整理しており[^hf]、R の既定は type 7、SAS の既定は type 3、Minitab と SPSS の既定は type 6 である。
つまり「一般統計定義」という語が指す式は、比較対象のソフトによって変わる。

[^hf]: Hyndman, R. J. and Fan, Y. (1996) "Sample Quantiles in Statistical Packages", *The American Statistician* 50(4), 361-365. 本書では同論文の番号付けを type 1 から type 9 として参照する。

`mode: "general"` に暗黙の既定式を割り当てると、教材が「一般的な統計ソフトと違う値」を「一般定義」として表示することになる。
これは ADR-006 が避けようとしている状態そのものである。

### 3.2 方式を明示する必須項目にする（D1-01）

`DefinitionOptions` を次のように拡張する。

```ts
export type QuantileMethod = "type-2" | "type-6" | "type-7";

export type ExcelQuantileFunction = "percentile-inc" | "percentile-exc";

export type DefinitionOptions =
  | { mode: "general"; quantileMethod: QuantileMethod }
  | {
      mode: "excel";
      excelVersion: ExcelVersion;
      quantileFunction: ExcelQuantileFunction;
    };
```

`mode` は「どちらの体系に合わせて読むか」を記録するタグとして残し、実際の式は方式の側が決める。
Excel 側は関数名で指定する。
Excel の利用者にとっての選択肢は type の番号ではなく `PERCENTILE.INC` と `PERCENTILE.EXC` のどちらを打つかであり、番号で指定させると Excel 工房の手順書と語彙が食い違う。

関数名から方式への写像は `analysis-core` が持つ。

| `quantileFunction` | 対応する Excel 関数 | 補間方式 |
|---|---|---|
| `percentile-inc` | `PERCENTILE.INC`、`QUARTILE.INC`、`PERCENTILE`、`QUARTILE` | type 7 |
| `percentile-exc` | `PERCENTILE.EXC`、`QUARTILE.EXC` | type 6 |

既定値は置かない（data-contract 8.2）。
`mode` だけを指定して値が定まったつもりになる状態を型で塞ぐという S0 の判断を、方式の層へもそのまま延長する。

この変更は破壊的である。
`content/lessons/mean-vs-median.md` の `definition` は `quantileFunction: "percentile-inc"` の追加が要る（12.1）。

### 3.3 実装する 3 方式（D1-02）

9 種すべては実装しない。
教材で見せたい差は「補間するかしないか」と「Excel の 2 関数の違い」の 2 点であり、これは 3 方式で表せる。

n を有効な値の件数、x(1) から x(n) を昇順に並べた値とする。

**type 7**：h = (n − 1)p + 1 とし、Q(p) = x(⌊h⌋) + (h − ⌊h⌋) (x(⌊h⌋+1) − x(⌊h⌋)) とする。
R の既定、NumPy の既定、Excel の `PERCENTILE.INC` と一致する。
S0 の `percentileType7` が実装済みの式である。

**type 6**：h = (n + 1)p とし、補間は type 7 と同じ形で行う。
Excel の `PERCENTILE.EXC`、Minitab、SPSS と一致する。
定義域は 1/(n + 1) ≤ p ≤ n/(n + 1) に限られる。

**type 2**：補間しない定義である。
np が整数でないとき Q(p) = x(⌈np⌉)、np が整数のとき Q(p) = (x(np) + x(np + 1)) / 2 とする。
両端では x(1) と x(n) に張り付く。
SAS の `PCTLDEF=5` と一致し、経験分布関数の逆関数を不連続点で平均したものにあたる。

n = 4 のデータに p = 0.25 を与えると、3 方式は次の値を返す。
教材ではこの 1 例で差を見せられる。

| 方式 | 位置 | 値 |
|---|---|---|
| type 7 | 0 起点で 0.75 | x(1) + 0.75 (x(2) − x(1)) |
| type 6 | 1 起点で 1.25 | x(1) + 0.25 (x(2) − x(1)) |
| type 2 | np = 1（整数） | (x(1) + x(2)) / 2 |

Tukey のヒンジは実装しない。
箱ひげ図の箱にヒンジを使うと、同じ画面の表に出る Q1 と Q3 が箱の辺と一致しなくなる。
一致しない 2 つの四分位数を同時に見せることの教育上の利得は、混乱の代償に見合わない。

### 3.4 定義域外の確率（D1-03）

確率 p は 0 以上 1 以下の実数で受け取る。
百分率（0 から 100）では受け取らない。
`PERCENTILE.INC` の第 2 引数が割合であるため、Excel の数式を写すときに単位の変換が挟まらない側へ揃える。

type 6 で p が 1/(n + 1) 未満、または n/(n + 1) を超えるとき、値を返さず `STAT-QNT-001`（error）で失格させる。
Excel の `PERCENTILE.EXC` は同じ条件で `#NUM!` を返す。
両端へ張り付かせて値を返すと、Excel では計算できない条件でこのツールだけが数値を出すことになり、Excel 互換を名乗る意味がなくなる。

p が 0 未満または 1 を超えるときは、方式によらず `STAT-QNT-001` で失格させる。

### 3.5 中央値は方式に依存しない

3 方式のいずれも p = 0.5 で標準的な中央値（n が奇数なら中央の値、偶数なら中央 2 値の平均）を返す。
したがって `median` は引き続き定義差を持たない統計量として扱い、`definitionMode` に `not-applicable` を記録する（data-contract 8.3）。

同じ理由で、中央値だけを使う MAD（5.2）も定義差を持たない。

---

## 4. 追加する統計量の一覧

要件 9.1 の未実装 7 種と、S0 から引き継ぐ IQR の位置づけを次にまとめる。
定義の詳細は 5 章、最頻値は 6 章にある。

| 統計量 | フィールド | 定義差 | 必要な件数 | Excel 関数 |
|---|---|---|---|---|
| 第 1 四分位数 | `firstQuartile` | あり | 1 | `QUARTILE.INC(range, 1)` / `QUARTILE.EXC(range, 1)` |
| 第 3 四分位数 | `thirdQuartile` | あり | 1 | `QUARTILE.INC(range, 3)` / `QUARTILE.EXC(range, 3)` |
| 四分位範囲 | `interquartileRange` | あり | 1 | 差を数式で組む |
| 任意パーセンタイル | 単独関数 `quantile` | あり | 1 | `PERCENTILE.INC` / `PERCENTILE.EXC` |
| 中央絶対偏差 | `medianAbsoluteDeviation` | なし | 1 | 対応関数なし |
| 標本変動係数 | `sampleCoefficientOfVariation` | なし | 2 | `STDEV.S / AVERAGE` |
| 母変動係数 | `populationCoefficientOfVariation` | なし | 1 | `STDEV.P / AVERAGE` |
| 標本歪度 | `sampleSkewness` | なし | 3 | `SKEW` |
| 母歪度 | `populationSkewness` | なし | 2 | `SKEW.P` |
| 標本超過尖度 | `sampleExcessKurtosis` | なし | 4 | `KURT` |
| 母超過尖度 | `populationExcessKurtosis` | なし | 2 | 対応関数なし |
| 最頻値 | `mode` | なし | 1 | `MODE.MULT`（差あり。6.2） |
| ヒストグラム | 単独関数 `histogram` | なし | 1 | ヒストグラムグラフ（差あり。7.6） |

「必要な件数」は有効な値の下限である。
下限を満たさないときの扱いは 10.2 に定める。

欠損の扱いはすべての統計量で共通とする。
`UnivariateMissingPolicy`（`reject` または `omit`）を必須引数で受け取り、`omit` のときは欠損を除いた有効値だけで計算する（data-contract 6.2）。
統計量ごとに欠損の扱いを変えると、同じ画面に並ぶ数値の母数が食い違う。

---

## 5. 各統計量の定義

以下、n を有効な値の件数、x̄ を平均、s を標本標準偏差、σ を母標準偏差、m_k = (1/n) Σ (xᵢ − x̄)^k を k 次の中心モーメントとする。

### 5.1 四分位数と四分位範囲

Q1 = Q(0.25)、Q3 = Q(0.75)、IQR = Q3 − Q1 とし、Q は 3 章で選んだ方式に従う。

S0 は IQR だけを返していたが、S1 では Q1 と Q3 も個別に返す。
箱ひげ図の箱が 2 つの分位数そのものを必要とするためであり（S1-D4）、差だけを渡すと描画側が箱の位置を復元できない。

type 6 を選んだとき、n が 3 未満だと p = 0.25 と p = 0.75 の両方が定義域の外に落ちる（1/(n + 1) > 0.25 と n/(n + 1) < 0.75 は、どちらも n < 3 と同値である）。
このとき Q1、Q3、IQR を `null` とし、`STAT-QNT-002`（warning）を添える。
複合結果の一部だけが定義されない場合の扱いであり、data-contract 6.2 の双条件に従って結果全体は返す。

### 5.2 中央絶対偏差（D1-06）

MAD = median(|xᵢ − median(x)|) とする。

内側と外側の中央値は、どちらも 3.5 のとおり方式に依存しない標準的な中央値を使う。

要件 9.1 の「MAD」は略語として平均絶対偏差（mean absolute deviation）とも読めるが、本書は中央絶対偏差（median absolute deviation）を指す。
外れ値に強いばらつきの指標としてロバスト Z スコア（要件 9.2）が要求するのは中央絶対偏差であり、要件 9.2 との整合を優先した。

Excel の `AVEDEV` は平均絶対偏差であり、別の量である。
MVP では平均絶対偏差を実装しない。
要件 9.1 が挙げていない量を先回りして追加しないためであり、両者の違いは Excel 工房の関数対応表（S1-D3）で扱う。

正規分布のもとで σ の一致推定量を得るには MAD に 1/Φ⁻¹(0.75) ≈ 1.482602218505602 を掛ける。
`analysis-core` はこの定数を `MAD_NORMAL_CONSISTENCY` として公開するが、`medianAbsoluteDeviation` には掛けない。
掛けた値を返すと、正規性を仮定していない場面でも正規分布由来の係数が入った量を「MAD」として表示することになる。
係数を掛ける判断は、正規性を仮定して初めて意味を持つロバスト Z スコア（S2-D1）の側に置く。

### 5.3 変動係数

標本変動係数 = s / x̄、母変動係数 = σ / x̄ とする。

標本と母集団を分けるのは、分子の標準偏差が S0 から分かれているためである（技術仕様書 9.1）。
片方だけを返すと、画面に並ぶ 2 つの標準偏差のうち一方が、どの変動係数の分子にもならない。

x̄ = 0 のとき値は定義されない。
このとき両フィールドを `null` とし、`STAT-CV-001`（warning）を添える。

有効な値に負の値が含まれるとき、値は計算するが `STAT-CV-002`（warning）を添える。
変動係数は原点が意味を持つ比尺度の量を前提とした指標であり、摂氏温度のような間隔尺度に当てると、原点の取り方だけで値が変わる。
負の値の存在は間隔尺度である可能性の合図として使えるが、判定はできないため、断定せずに確認を促す（要件 13.3）。

### 5.4 歪度（D1-04）

標本歪度 G1 は Excel の `SKEW` と同じ式とする。

```text
G1 = n / ((n - 1)(n - 2)) * Σ ((xᵢ - x̄) / s)³
```

母歪度 g1 は Excel の `SKEW.P` と同じ式とする。

```text
g1 = m3 / m2^(3/2)
```

両者は G1 = √(n(n − 1)) / (n − 2) × g1 の関係にある。
係数は n ≥ 3 で常に 1 を超え、n が大きくなるほど 1 へ近づく。
n が小さいほど G1 の絶対値は g1 の絶対値より大きく出るため、教材で両方を並べるときはこの関係を示す。

G1 は n ≥ 3、g1 は n ≥ 2 で定義される。
どちらも m2 = 0（全値が同一）のとき分母が 0 になるため `null` とする。
このとき `STAT-CONST-001` が既に警告として出る（data-contract 7.3）。

### 5.5 尖度（D1-04）

尖度は超過尖度に統一する。
正規分布で 0 になる側であり、Excel の `KURT` もこちらである。
フィールド名に `excess` を含め、正規分布で 3 になる側と読み違えられないようにする。

標本超過尖度 G2 は Excel の `KURT` と同じ式とする。

```text
G2 = n(n + 1) / ((n - 1)(n - 2)(n - 3)) * Σ ((xᵢ - x̄) / s)⁴
     - 3(n - 1)² / ((n - 2)(n - 3))
```

母超過尖度 g2 は次の式とする。

```text
g2 = m4 / m2² - 3
```

Excel には母超過尖度に対応する関数がない。
`KURT` の値から逆算する数式は Excel 工房の対応表（S1-D3）で示す。

G2 は n ≥ 4、g2 は n ≥ 2 で定義される。
m2 = 0 のときは歪度と同じく `null` とする。

### 5.6 定義差の有無

追加分のうち定義差を持つのは分位数系（Q1、Q3、IQR、任意パーセンタイル）だけである。
MAD、変動係数、歪度、尖度、最頻値は、Excel の関数と本書の式が一致するため `not-applicable` を記録する。

`DEFINITION_SENSITIVE_STATISTICS` は次の 4 件になる。

```ts
export const DEFINITION_SENSITIVE_STATISTICS: readonly StatisticKey[] =
  Object.freeze([
    "first-quartile",
    "third-quartile",
    "interquartile-range",
    "quantile",
  ]);
```

歪度と尖度に定義差がないのは、母集団版と標本版を別フィールドに分けたからである。
一つのフィールドに両方を詰めると、Excel の `SKEW` と一般的な統計ソフトの既定のどちらを返すかという定義差が生まれる。
分母の取り方の違いを定義の切替ではなくフィールドの分離で表す、という S0 の判断（技術仕様書 9.1）をそのまま適用した。

### 5.7 計算の順序と数値安定性（D1-05）

平均と分散は S0 のまま Welford 法、合計は Neumaier 補償和を使う（技術仕様書 9.3）。
高次の中心モーメント（m3 と m4）は次の 2 パスで求める。

1. 1 パス目で Welford により x̄ と m2 を確定する（S0 の `computeSummary` をそのまま使う）。
2. 2 パス目で d = xᵢ − x̄ を作り、Σd、Σd²、Σd³、Σd⁴ をそれぞれ Neumaier 補償和で積む。
3. 残差平均 e = Σd / n を求め、中心を e だけずらした中心モーメントを組む。

```text
m3 = (Σd³ - 3e Σd² + 2n e³) / n
m4 = (Σd⁴ - 4e Σd³ + 6e² Σd² - 3n e⁴) / n
```

3 の補正を入れるのは、Σd が厳密に 0 にならないためである。
Σd は理論上 0 だが、倍精度では x̄ の丸めが残差として現れ、その残差は 3 乗と 4 乗で増幅される。
上の 2 式は中心を e だけ平行移動する恒等式であり、e = 0 なら通常の 2 パスの式に一致する。

オンライン更新できる高次モーメントの漸化式は採らない。
教材のシミュレーションは操作のたびに配列全体を渡す形であり（data-contract 4.6 の `SimulationDescriptor`）、逐次更新の利点が出る場面がない。

歪度と尖度の分母には、2 パス目で求め直した m2 ではなく Welford の m2 を使う。
2 つの m2 を持つと、`sampleStdDev` の 3 乗と歪度の分母が食い違い、同じ画面に出る数値どうしの整合が崩れる。
精度と整合が競合する場面では整合を採る。
較正（S0-D3 5.5.3）で桁数が足りないと分かった場合は、S1-I1 の実測値をもって本書を改訂する（13 章）。

---

## 6. 最頻値

### 6.1 何を最頻値と呼ぶか

本書の `mode` は、有効な値のうち度数が最大のものを指す。
連続量では全値が異なることが普通であり、その場合に意味を持つのは階級の最頻（ヒストグラムの最頻階級）である。
両者は別の量であり、別の場所に置く。

- `DescriptiveSummary.mode`：生の値の最頻値。
- `Histogram.modalBinIndexes`：最頻階級の添字（7.5）。

要件 9.1 は最頻値を基本統計の必須項目に挙げているが、階級の最頻を指す記述はない。
そのため生の値の側を `mode` と呼び、階級の側はヒストグラムの出力に属させる。
教材ではこの 2 つを並べ、階級幅を変えると後者だけが動くことを見せる（S1-I3）。

度数の集計では、S0 の `normalizeZero` と同じく負のゼロを 0 として数える。
非有限値は入力の準備段階で除外済みである（`prepareInput`）。

### 6.2 同数のときは昇順の全件を返す（D1-07）

`mode` の型は `number[] | null` とする。
度数が最大の値が複数あるときは、その全件を昇順で返す。

Excel の `MODE.SNGL` は同数のとき「最初に出現した値」を返す。
この定義には合わせない。
「最初に出現した」は入力の並び順に依存する量であり、並べ替えても結果が変わらないという記述統計の性質を壊す。
data-contract 6.2 は同じ入力から同じ出力が得られることを不変条件としているが、行の並びだけが違う 2 つのファイルは「同じ入力」として扱われるべきであり、`MODE.SNGL` に合わせるとこれが成り立たなくなる。

`MODE.MULT` は同数の最頻値をすべて返すが、返す順序は出現順である。
値の集合としては一致するため、Excel 工房では「並び順だけが違う」と説明できる（S1-D3）。

この判断により最頻値は定義差を持たない統計量になり、`DEFINITION_SENSITIVE_STATISTICS` には入らない。

### 6.3 最頻値を返さない 2 つの場合（D1-08）

**全値の度数が 1 のとき**：`mode` を `null` とし、`STAT-MODE-001`（warning）を添える。
代替として、ヒストグラムの最頻階級を見ることを案内する。
Excel の `MODE.SNGL` と `MODE.MULT` も同じ条件で `#N/A` を返すため、挙動は一致する。

**同数の最頻値が 10 件を超えるとき**：`mode` を `null` とし、`STAT-MODE-002`（warning）を添える。
上限は `MODE_MAX_TIES = 10` として `analysis-core` が公開する。
度数 2 の値が数百並ぶ列で全件を返しても、代表値としては読めない。
配列の長さで代表値かどうかを判断させるより、返さない理由を警告として書くほうが、要件 13.3 の 4 要素形式に載る。

10 という値は表示上の目安であり、統計的な根拠を持たない。
教材の指標表示が横 1 行に収まる件数から決めた。

---

## 7. ヒストグラムのビン算法

### 7.1 独立した関数にする

ヒストグラムは `DescriptiveSummary` に含めず、単独の関数で返す。

```ts
export function histogram(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
  binning: BinningOptions,
): AnalysisResult<Histogram>;
```

ビンの指定を引数に取る必要があり、複合結果へ混ぜると `descriptive` の引数がヒストグラム固有の都合で膨らむ。

ビン境界の算出は統計計算であり `analysis-core` に置く（ADR-003、`docs/design/task-breakdown.md` 6 章）。
`apps/web` は境界と度数を受け取って描画するだけで、階級の決め方を持たない。

### 7.2 規則と既定（D1-09）

```ts
export type BinRule = "freedman-diaconis" | "scott" | "sturges";

export type BinningOptions =
  | { kind: "auto"; rule: BinRule }
  | { kind: "count"; count: number }
  | { kind: "width"; width: number; origin?: number };
```

h をビン幅、k をビン数とする。

| 規則 | 式 | 破綻する条件 |
|---|---|---|
| Freedman-Diaconis | h = 2 × IQR × n^(−1/3) | IQR = 0 |
| Scott | h = 3.49 × s × n^(−1/3) | s = 0 または n < 2 |
| Sturges | k = ⌈log₂ n⌉ + 1 | なし |

既定は Freedman-Diaconis とする。
QC の測定データは外れ値と片側の裾を含みやすく、Scott は標準偏差を経由するため外れ値 1 点で階級幅が広がる。
Sturges は正規分布と中規模の n を前提にした式であり、n が大きいと階級が少なすぎて分布の形が潰れる。

破綻したときの退避順は Freedman-Diaconis、Scott、Sturges、単一ビンとする。
退避が起きたことは `STAT-BIN-001`（warning）で伝え、実際に使った規則を `Histogram.rule` と `metadata.parameters` の両方に記録する。
黙って別の規則へ切り替えると、教材が「Freedman-Diaconis で描いた」と説明している図が別の規則で描かれる。

Freedman-Diaconis が使う IQR は、利用者が選んだ分位数方式ではなく常に type 7 で計算する。
分位数方式の切替でグラフの階級幅まで動くと、教材で「Q1 の定義を変える」操作をしたときに、変わったのが数値なのか階級なのかを読み分けられない。

ビン数は 1 以上 `MAX_BINS = 200` 以下にクランプする。
上限に達したときは `STAT-BIN-002`（warning）を添える。

### 7.3 境界を丸めない（D1-10）

ビン境界は最小値を起点とした等幅とする。
k = ⌈(max − min) / h⌉ を求め、境界を min + i × h（i = 0 から k）とする。
`kind: "count"` で階級数が直接指定されたときは h = (max − min) / k を使う。
`kind: "width"` で `origin` が指定されたときは、起点をその値に置き換える。
max = min のとき k は 0 になるため、7.2 のクランプにより幅 0 の単一ビンへ落ちる。

きりのよい値へ丸める処理は入れない。
落とし穴ラボは 1 点の追加や削除で図がどう動くかを見せる機構であり（FR-PIT-001 以降）、境界を丸めると、その 1 点で階級の丸め位置が跳んだのか分布が変わったのかを区別できない。

読みにくい境界値は表示側の丸め（8 章）で桁を落として見せる。
境界そのものを丸めるのとは別の操作であり、度数の割り当ては丸めない値で行う。

### 7.4 区間の開閉（D1-11）

各ビンの区間は左閉右開 [lower, upper) とし、最終ビンだけ右も閉じて [lower, upper] とする。
最終ビンを閉じないと最大値がどのビンにも入らず、度数の合計が有効な値の件数に一致しなくなる。

度数の合計が有効な値の件数と一致することを、`analysis-core` の単体テストとゴールデンテストの両方で検査する。

Excel 分析ツールのヒストグラムは「データ区間の値以下」で区切るため、境界にちょうど載る値の行き先が本書と逆になる。
この差は 11.2 の採取項目に含め、実機で確認してから Excel 工房の対応表（S1-D3）へ書く。

### 7.5 出力の型

```ts
export interface HistogramBin {
  index: number;
  lowerBound: number;
  upperBound: number;
  includesUpperBound: boolean;
  count: number;
}

export interface Histogram {
  bins: HistogramBin[];
  binWidth: number;
  rule: BinRule | "manual";
  modalBinIndexes: number[];
  totalCount: number;
}
```

`modalBinIndexes` は度数が最大の階級の添字を昇順で並べる。
最頻値（6.2）と同じ扱いにし、同数のときに片方だけを選ばない。

`includesUpperBound` を各ビンに持たせるのは、要件 14.6 のグラフ代替表現が階級の区間を文字で書き出すためである。
最終ビンだけが閉じているという規則を表示側が知らなくても、この真偽値だけで「以上 未満」と「以上 以下」を選べる。

### 7.6 Excel との差

Excel 2016 以降の統計グラフ「ヒストグラム」は階級幅を自動で決めるが、その規則は本書の 3 種のいずれとも一致しない可能性がある。
一致の有無は 11.2 の採取項目として実機で確認する。
確認できるまで、教材では Excel の自動階級と本ツールの階級が一致するとは書かない。

---

## 8. 表示桁と丸め規則（OD-008 の決定案）

本章は未決事項 OD-008 の決定案である。
オーナー承認の運用は 2026年7月26日に確定している（`docs/design/task-breakdown.md` 16 章）。
承認欄は 8.8 にある。

OD-008 の見出しは「回帰と検定の表示桁と丸め規則」だが、本書は記述統計を含む全体の規則として定める。
記述統計だけ別の規則にすると、同じ画面に 2 つの丸め方が並ぶ。

### 8.1 内部値を丸めない

丸めは表示層だけで行い、`AnalysisResult.value` は丸めない（技術仕様書 9.2）。
UI は生の値を保持し、表示の直前にだけ丸める。

丸めた値を再計算の入力に使わない。
これを守らないと、画面上の平均から画面上の標準偏差を再現できるかどうかが、丸め桁に依存して変わる。

ゴールデンテストは表示前の値を比較するため、本章の決定はテストに影響しない（S0-D3 6.1）。

### 8.2 丸め方式（D1-13）

四捨五入（half-away-from-zero）とする。
Excel の表示丸めと同じ側であり、教材で Excel と数値を突き合わせるときに丸めの向きが差の原因にならない。

実装には `Intl.NumberFormat` を使う。

```ts
new Intl.NumberFormat("ja-JP", {
  minimumFractionDigits: decimals,
  maximumFractionDigits: decimals,
  roundingMode: "halfExpand",
});
```

`roundingMode: "halfExpand"` が half-away-from-zero にあたる。
既定値でもあるが、丸めの向きは教材の説明に直結するため明示的に書く。

`Number.prototype.toFixed` は使わない。
丸めの向きを指定できず、桁区切りと指数表記を別経路で扱うことになるためである。
なお `(1.005).toFixed(2)` が `"1.00"` を返すのは実装の欠陥ではなく、1.005 が倍精度では 1.00499999999999989 として表現されていることの正しい反映である。
この現象そのものは Excel でも起きるため、教材の題材として使う（技術仕様書 9.2）。

負のゼロは `0` と表示する。
`analysis-core` は `normalizeZero` で値の側を正規化済みだが、丸めの結果として `-0` が現れうるため、表示側でも同じ正規化を行う。

丸めユーティリティは `apps/web` に置く。
桁の決め方は統計の性質から決まるが、丸めそのものは表示の操作であり、統計計算ではない（ADR-003）。

### 8.3 規則 A：統計量の種類ごとの既定桁（D1-12）

S1 で実装する既定を次の表とする。

| 種類 | 該当する統計量 | 既定の小数桁 |
|---|---|---|
| 件数 | count、missing-count、階級の度数 | 0 |
| 測定値と同じ次元 | sum、mean、median、min、max、range、Q1、Q3、IQR、パーセンタイル、MAD、標本 / 母標準偏差、ビン境界 | 3 |
| 次元の 2 乗 | 標本 / 母分散 | 4 |
| 無次元の比 | 標本 / 母変動係数 | 百分率で 2 |
| 形状 | 歪度、超過尖度 | 3 |
| 割合 | 包含率、歩留まり、不良率（S2 以降） | 百分率で 2 |

変動係数を百分率で出すのは、現場で「ばらつきが何 % か」として読まれるためである。
比のまま必要な場面（S2 以降の指標の比較）では小数 4 桁とする。

分散の桁を標準偏差の 2 倍（6 桁）にしない。
次元が 2 乗になるぶん桁は増えるが、分散そのものを読む場面は少なく、桁を増やす利得が桁の読みにくさに見合わない。

### 8.4 規則 B：列の小数桁による上書き

CSV の列に書かれた値の小数桁が分かる場合、測定値と同じ次元を持つ統計量の桁を「列の小数桁 + 1」で上書きする。
上限は 6 桁とする。

元データより 1 桁だけ細かく出すのは、平均や標準偏差が測定分解能より細かい量であることを示しつつ、測定精度を超える桁を並べないためである。

列の小数桁は CSV の文字列から求める必要があり、倍精度へ読み込んだ後の値からは復元できない。
検出は CSV 取り込み層（S5-D1）の責務とし、S1 では実装しない。
S1 の教材はデータセットが固定であるため、必要な桁は教材側の `decimals` で明示する。

規則 B が入るまで、既定は規則 A の固定桁である。

### 8.5 極端な値の表示（D1-17）

判定は**表示単位へ変換した後の値**に対して行う。
変動係数と割合は百分率で出すため（8.3）、判定の対象も百分率へ変換した後の値とする。
指数表記へ切り替えたときも単位は変えず、百分率のまま指数表記で出す（例：`5.000e-3 %`）。

変換後の値を x と書くとき、|x| ≥ 10⁶、または 0 < |x| < 10⁻⁴ のとき、有効数字 4 桁の指数表記へ切り替える。

固定小数のままだと、前者は桁が読めず、後者は表示が 0 に潰れる。
後者を指数表記へ逃がすことで、「値は 0 ではないが表示上 0 になる」状態が消えるため、そのための追加の規則は置かない。

判定を変換前の生値で行わないのは、同じ列に百分率と無単位の指数表記が混ざるためである。
不良率のように 10⁻⁵ 台の値が普通に現れる指標（S2 以降）では、生値で判定すると `0.12 %` と `5.000e-5` が並び、読み手はどちらの単位で読めばよいか判断できない。
変換後で判定すれば、列の単位は 1 つに保たれる。

### 8.6 教材側の指定との関係（D1-16）

`MetricDescriptor.decimals`（data-contract 4.6）は**必須項目のまま維持する**。
指定があれば本章の既定より優先する。

S0 で `decimals` を必須にしたのは、既定を置くと決定後に全教材を書き換えることになるという理由だった（data-contract 4.6）。
本章で既定が決まったため、その理由そのものは解消している。

それでも必須を解かないのは、規則 A が固定小数桁であり、データのスケールに追従しないためである。
スケールへ追従する規則 B は S5-D1 の CSV プロファイルが入るまで実装しない（8.4）。
その間に `decimals` を任意へ緩めると、指定漏れが既定桁へ静かに落ち、測定分解能と合わない桁が教材に出る経路ができる。
必須のままにすれば、桁の指定漏れは `pnpm validate:content` が弾く。

したがって必須の維持は、規則 B が入るまでの措置である。
規則 B を実装する PR で任意項目へ緩め、省略時は規則 B、規則 B が桁を決められないときは規則 A の既定に従う形へ変える。
`packages/content-schema` の `decimals: nonNegativeInteger` は S1 では変更しない。
既存の教材が持つ `decimals` もそのまま残す。

### 8.7 Excel の表示丸めとの差

Excel はセル幅と表示形式に応じて表示を丸めるが、内部値は倍精度のまま保持する。
本ツールも同じ構造を採るため、両者で表示が違っても内部値が一致する場合がある。
この差は教材の題材として扱う（技術仕様書 9.2）。

### 8.8 オーナー承認欄

本章の決定案は、次の承認をもって OD-008 を消化した。

| 項目 | 内容 |
|---|---|
| 対象 | 8.1 から 8.7 の決定案（D1-12、D1-13） |
| 承認者 | オーナー |
| 承認日 | 2026年8月2日 |
| 判定 | 条件付き承認 |
| 条件、指摘 | 次の 2 件を本章へ反映することを条件とする。いずれも反映済み |

条件は次の 2 件である。

| # | 条件 | 反映先 |
|---|---|---|
| 1 | `MetricDescriptor.decimals` を任意項目へ緩めず、規則 B（S5-D1）が入るまで必須のまま維持する。桁の指定漏れを品質ゲートで弾ける状態を保つ | 8.6（D1-16） |
| 2 | 極端な値の判定と指数表記を、表示単位へ変換した後の値に対して行うと明記する。百分率で出す統計量では、指数表記も百分率のまま出す | 8.5（D1-17） |

丸め方式（D1-13）と既定桁表（D1-12）そのものへの指摘はない。

承認を受けて、実装（S1-I1）とは切り離した docs 専用 PR で次を行う。
S1-I1（DEV-698）は S1-H1（DEV-697）に blocked であり、実装 PR へ束ねると未決事項の消化がその間ずっと滞留するためである。

1. `docs/project/requirements.md` 17 章の OD-008 の行を決定済みへ更新し、決定の参照先として本章を書く（同表は OD-001 と同じく決定済みの行を残す形をとる）。
2. `docs/design/task-breakdown.md` 16 章の OD-008 の行を消化済みへ更新する。
3. `docs/design/data-contract.md` 4.6 と 11 章の OD-008 に関する記述を本章への参照へ差し替える。

---

## 9. 型への落とし込み

### 9.1 `DESCRIPTIVE_STATISTIC_KEYS`

S0 の 13 件へ次の 11 件を追加する。

```ts
export const DESCRIPTIVE_STATISTIC_KEYS = [
  // S0 からの 13 件（省略）
  "first-quartile",
  "third-quartile",
  "quantile",
  "mode",
  "median-absolute-deviation",
  "sample-coefficient-of-variation",
  "population-coefficient-of-variation",
  "sample-skewness",
  "population-skewness",
  "sample-excess-kurtosis",
  "population-excess-kurtosis",
] as const;

export type StatisticKey =
  | DescriptiveStatisticKey
  | "descriptive-summary"
  | "histogram";
```

`quantile` は確率 p を伴う統計量であり、p は `CalculationMetadata.parameters` に `{ p: number }` として記録する。
`histogram` は `DescriptiveSummary` の一部ではないため、`descriptive-summary` と同じく複合結果を指すキーとして `StatisticKey` にだけ現れる。

S1-D4（`docs/design/s1-d4-distribution-chart-spec.md` 6.1）は箱ひげ図のために `"box-plot"` を同じ扱いで追加する。

### 9.2 `DescriptiveSummary`

```ts
export interface DescriptiveSummary {
  // S0 からの 13 フィールド（省略）
  firstQuartile: number | null;
  thirdQuartile: number | null;
  mode: number[] | null;
  medianAbsoluteDeviation: number | null;
  sampleCoefficientOfVariation: number | null;
  populationCoefficientOfVariation: number | null;
  sampleSkewness: number | null;
  populationSkewness: number | null;
  sampleExcessKurtosis: number | null;
  populationExcessKurtosis: number | null;
}
```

`mode` だけが配列であり、他は `number | null` である。
S0 の `containsNonFiniteSummary` は全フィールドが数値であることを前提に `Object.values` を走査しているため、配列の要素まで検査するよう直す必要がある（`descriptive.ts` の `containsNonFiniteSummary`）。

未実装の統計量を型に置いて `null` を返す方式は、S0 と同じく採らない（data-contract 6.7）。
`null` の意味は「このデータでは定義されない」に限る。

### 9.3 追加する関数

```ts
export function quantile(
  input: NumericInput,
  probability: number,
  missingPolicy: UnivariateMissingPolicy,
  definition: DefinitionOptions,
): AnalysisResult<number>;

export function histogram(
  input: NumericInput,
  missingPolicy: UnivariateMissingPolicy,
  binning: BinningOptions,
): AnalysisResult<Histogram>;
```

`descriptive` の引数は変わらないが、`DefinitionOptions` の形が 3.2 で変わる。

箱ひげ図の 5 数と外れ値を返す `boxPlot` は S1-D4（`docs/design/s1-d4-distribution-chart-spec.md` 6.1）が定める。
実装先は S1-I5 の PR であり、S1-I1 の範囲には含めない（同 spec 12.3）。

個別の統計量を返すスカラー関数（`mean` や `median` と同じ形）は、追加分については用意しない。
S0 のスカラー関数は教材の指標表示が 1 統計量ずつ呼ぶ形に合わせたものだが、内部では毎回 `computeSummary` を実行しており、指標が増えるほど同じ計算を繰り返す。
追加分は `descriptive` の複合結果から読む形に統一する。
S0 の 6 関数は公開済みの API であるため残す。

### 9.4 Worker 境界

`DescriptiveRequest.definition` を必須項目へ変える（data-contract 9.3）。
S0 では常に省略していたが、S1 では分位数が記述統計に入るため、定義の指定なしに `descriptive` を呼べなくなる。

```ts
export interface DescriptiveRequest {
  values: Float64Array | number[];
  missing: MissingPolicy;
  columnLabel?: string;
  definition: DefinitionOptions;
}

export interface HistogramRequest {
  values: Float64Array | number[];
  missing: MissingPolicy;
  columnLabel?: string;
  binning: BinningOptions;
}
```

`AnalysisJobKind` に `"histogram"` を追加し、`AnalysisClient` に `histogram` を生やす。

`Histogram` は `SerializableValue` の範囲に収まるため、境界を越える追加の制約はない（data-contract 3.3）。

---

## 10. 診断コード

### 10.1 追加するコード

`STAT` ドメインへ次の 9 件を追加する（data-contract 7.1 の書式に従う）。

| コード | severity | 代替提示 | 内容 |
|---|---|---|---|
| `STAT-QNT-001` | error | 不要 | 確率が定義域の外にある。単独の `quantile` 呼び出しで結果を返せない |
| `STAT-QNT-002` | warning | 必要 | type 6 の定義域が狭く、複合結果の Q1 または Q3 が `null` である |
| `STAT-DF-003` | warning | 必要 | 件数が足りず、複合結果の歪度または尖度が `null` である |
| `STAT-CV-001` | warning | 必要 | 平均が 0 のため変動係数が `null` である |
| `STAT-CV-002` | warning | 必要 | 負の値を含むため、変動係数の解釈に前提が要る |
| `STAT-MODE-001` | warning | 必要 | すべての値の度数が 1 で、最頻値が定義できない |
| `STAT-MODE-002` | warning | 必要 | 同数の最頻値が上限（10 件）を超える |
| `STAT-BIN-001` | warning | 必要 | 選んだビン規則が破綻し、別の規則へ退避した |
| `STAT-BIN-002` | warning | 必要 | ビン数が上限（200）に達したため打ち切った |

S1-D4（`docs/design/s1-d4-distribution-chart-spec.md` 10.3）は箱ひげ図のために 2 件を追加する。
`STAT-BOX-001`（warning、代替提示が必要）は四分位範囲が 0 でひげが潰れ、多くの点が外れ値になる場合に立てる。
`STAT-BOX-002`（error、代替提示は不要）はひげの倍率が有限の正の数でない場合に立てる（同 spec 6.2.1）。

`requiresAlternative` が真のコードは `alternatives` を空配列にできない（data-contract 6.3）。
それぞれの代替は次を既定とする。

- `STAT-QNT-002`：`percentile-inc`（type 7）へ切り替えると同じデータで Q1 と Q3 を求められる。
- `STAT-DF-003`：母集団版（`SKEW.P` 相当）は件数の下限が緩い。
- `STAT-CV-001` と `STAT-CV-002`：標準偏差そのものを見る。
- `STAT-MODE-001` と `STAT-MODE-002`：ヒストグラムの最頻階級を見る。
- `STAT-BIN-001` と `STAT-BIN-002`：階級数を手で指定する。

### 10.2 件数の下限に達しないとき

複合結果（`descriptive`）では、下限に達しない統計量のフィールドを `null` にし、warning を添えて結果全体は返す。
`value` を省略するのは `severity` が `error` の警告があるときに限る（data-contract 6.2）。

単独の `quantile` 呼び出しでは、値を返せない条件を error とする。
S0 の `sampleStdDev` が `STAT-DF-001` で失格する形と同じである。

### 10.3 `STAT-SIZE-001` の閾値（D1-14）

S0-D3 10 章は、閾値 30 を S1-D1 で再検討する申し送りを残している。

閾値は 30 のまま据え置く。
30 は要件 13.2 が挙げる目安であり、これを動かす新しい根拠は本書の作業では得られていない。
統計量ごとに閾値を変えることもしない。
サンプル数が少ないという注意は、どの統計量を見ていても同じ意味で成り立つ。

歪度と尖度は n が小さいと推定値が極端に不安定になるが、これは件数の下限（n ≥ 3、n ≥ 4）と `STAT-SIZE-001` の組み合わせで伝わる。
専用の閾値を足すと、同じ列に 2 種類のサンプル数警告が並ぶ。

---

## 11. S1-H1 への引き渡し

### 11.1 厳密計算と参照実装で先に置ける項目

S0 の IQR は Excel 実機ではなく Python の有理数厳密計算で certified 済みである（`tests/golden/descriptive/desc-excel-percentile-inc-iqr/`）。
同じ手法が使える項目は S1-H1 を待たずに置き、人間の作業を Excel でしか確認できない項目へ絞る。

| 項目 | 出所の系統 | 導出の方法 |
|---|---|---|
| type 7 / type 6 / type 2 の分位数、Q1、Q3、IQR、任意パーセンタイル | `exact-arithmetic` | 有理数演算。補間は有理数の線形結合であり厳密に求まる |
| 最頻値、階級の度数 | `exact-arithmetic` | 度数は整数であり厳密 |
| MAD | `exact-arithmetic` | 中央値の合成のみで、有理数のまま求まる |
| 変動係数 | `exact-arithmetic` | 標準偏差の平方根を任意精度で評価する（`mpmath`） |
| 歪度、超過尖度 | `exact-arithmetic` | 中心モーメントは有理数、s の冪だけ任意精度で評価する |
| ビン幅、ビン境界 | `exact-arithmetic` | n^(−1/3) と log₂ n を任意精度で評価する |
| Excel `SKEW` / `KURT` の値 | `exact-arithmetic` | 5.4 と 5.5 の式が Microsoft の公開する定義と一致することを前提に、式から導く |

最後の行だけは前提を置いている。
式の一致は 11.2 の 3 番で 1 ケースだけ実機と突き合わせ、一致が確認できたら残りは厳密計算で置く。

### 11.2 Excel 実機でしか確認できない項目（D1-15）

次の 8 件を S1-H1（DEV-697）へ渡す。
いずれも「Excel の実装が公開された定義から一意に決まらない」ものであり、式から導けない。

| # | 採取するもの | 確認の目的 |
|---|---|---|
| 1 | `PERCENTILE.EXC` / `QUARTILE.EXC` の定義域の境界。p = 1/(n+1) ちょうど、その直下、n/(n+1) ちょうど、その直上の 4 点 | 3.4 の失格条件が Excel と一致するか |
| 2 | `MODE.SNGL` と `MODE.MULT` の同数時の返り値と並び順。全値が異なるときの `#N/A` | 6.2 の差が「並び順だけ」で説明できるか |
| 3 | `SKEW`、`SKEW.P`、`KURT` の値と、n が下限ちょうど（3、3、4）およびその 1 つ下のときの返り値 | 5.4 と 5.5 の式、および件数の下限が Excel と一致するか |
| 4 | Excel 2016 と Microsoft 365 での `PERCENTILE.INC`、`STDEV.S`、`STDEV.P` の一致確認 | 版差の有無。S0 では未採取のまま両版を同じ期待値で扱っている |
| 5 | 統計グラフ「ヒストグラム」の自動階級。階級数、階級幅、境界値 | 7.6 の規則が本書の 3 種のいずれかと一致するか |
| 6 | Excel 分析ツールのヒストグラムの区間の開閉。境界にちょうど載る値がどちらの階級へ入るか | 7.4 の差の向き |
| 7 | `AVEDEV` の値 | 5.2 の MAD との違いを教材で示すための実例 |
| 8 | 表示形式を変えたときの表示値と、同じセルを参照した計算結果の差 | 8.7 の題材 |

4 は S0 からの持ち越しである。
S0 は `STDEV.S` と `STDEV.P` を定義差のない統計量として扱ったが（data-contract 8.3）、その判断は文献のみに基づいており、実機で確認していない。
S1 で分位数の版差を採るついでに、同じ入力で確認する。

### 11.3 採取待ちケースの受け皿

S0-D3 5.6 は、S1-D1 が `pending` のゴールデンケースを置き、S1-H1 が値を埋める手順を定めている。
本書はケースの一覧と条件を次の表で確定するが、ファイルそのものは置かない。
期待値 JSON のスキーマが持つ `statisticKey` の列挙に追加分の統計量が入っていないため、いま `pending` ケースを置いてもスキーマ検査で落ちる。
スキーマの拡張（12.3）と同時に S1-I1 が設置する。

| ケース ID | `definitionMode` | 採取する統計量 | 対応する採取項目 |
|---|---|---|---|
| `desc-excel-percentile-exc-domain` | excel | quantile（p を 4 点） | 11.2 の 1 |
| `desc-excel-mode-ties` | not-applicable | mode | 11.2 の 2 |
| `desc-excel-skew-kurt` | not-applicable | sample-skewness、population-skewness、sample-excess-kurtosis | 11.2 の 3 |
| `desc-excel-version-parity` | excel | quantile、sample-stddev、population-stddev | 11.2 の 4 |
| `hist-excel-auto-bins` | not-applicable | histogram | 11.2 の 5、6 |

7 と 8 はゴールデンテストの対象にしない。
`AVEDEV` は本ツールが実装しない量であり、表示丸めの差は表示層の題材であって計算の期待値ではない。
どちらも教材の原稿（S1-I3）と Excel 工房の対応表（S1-D3）へ渡す。

`resolvedBy` はいずれも `DEV-697` とする。

---

## 12. data-contract と S0-D3 spec への差分

### 12.1 破壊的変更と契約の版

本書は `DefinitionOptions` に必須項目を足し、`DescriptiveSummary` にフィールドを足す。
どちらも公開済みの型に対する破壊的変更であるため、`DATA_CONTRACT_VERSION` を `"1"` へ上げる。

追随が要る箇所は次のとおりである。

- `content/lessons/mean-vs-median.md` の `definition` に `quantileFunction: "percentile-inc"` を足す。
- `apps/web` の `AnalysisClient` 呼び出しが `definition` を渡す。
- ワークスペース JSON は未実装のため影響しない（S5-D2）。

あわせて、data-contract 2 章にあった「本書 0.1-draft から 0.3-draft に対応する値はいずれも `"0.1"` である」という記述を `"0"` へ直した。
実装（`packages/analysis-core/src/contracts.ts`）は `"0"` であり、文書の記述と食い違っていたためである。
S0 の範囲で生じた記述の誤りであり、本書と同じ変更で文書側を実装に合わせた。

### 12.2 data-contract への差分

| 対象 | 差分 |
|---|---|
| 8.1 `DefinitionOptions` | 分位数の方式を必須項目として追加（3.2） |
| 8.3 定義差の判定表 | Q1、Q3、任意パーセンタイルの行を追加し、最頻値と歪度と尖度を `not-applicable` として明記（5.6） |
| 6.7 `DescriptiveSummary` | 10 フィールドを追加（9.2） |
| 4.6 `MetricDescriptor.decimals` | 必須のまま維持し、任意化は規則 B（S5-D1）と同じ PR まで持ち越すことを明記（8.6、D1-16） |
| 9.1 `AnalysisClient` | `histogram` を追加（9.4） |
| 9.3 `DescriptiveRequest.definition` | 任意から必須へ変更（9.4） |
| 7.3 診断コード | `STAT` へ 9 件を追加（10.1） |
| 11 章 未決事項 | OD-008 と「分位数の定義切替」の 2 行を、本書への参照へ差し替える。OD-008 の行は 2026年8月2日の承認後に反映済み（8.8） |
| 2 章 契約の版 | `DATA_CONTRACT_VERSION` を `"1"` へ。あわせて記述と実装の食い違いを訂正（12.1） |

S1-D4 へ渡す前提は次の 2 点である。

- 箱ひげ図の箱は本書の分位数方式に従う Q1 と Q3 を使う。ヒンジは使わない（3.3）。
- ヒストグラムの階級は `analysis-core` の `histogram` が返す境界と度数をそのまま描く。`apps/web` は階級を決めない（7.1）。

### 12.3 S0-D3 spec への差分

| 対象 | 差分 |
|---|---|
| `golden-case.schema.json` の `statisticKey` | 追加分の統計量キーを列挙へ足す（9.1） |
| 同 `expectation` | `statistic` が `quantile` のとき、確率を持つ `parameters`（`{ "p": <decimalString> }`）を必須にする |
| 同 `target` | `histogram` を追加する |
| 5.5 許容誤差 | 歪度と尖度は較正の対象に含める。3 乗と 4 乗で誤差が増幅されるため、既定の 1e-13 を当てはめない |
| 6.5 被覆の検査 | 追加分の統計量が被覆の対象に入る。`histogram` は複合結果であるため `descriptive-summary` と同じく除く |
| 10 章 未決事項 | `STAT-SIZE-001` の閾値の行を、据え置きの決定（10.3）へ差し替える |

期待値 JSON の書式そのもの、出所の 4 系統、較正の手順は変更しない。
分位数は S0-D3 9.1 が想定したとおりの形で載る。

---

## 13. 未決事項と人間ゲート

| 項目 | 扱い |
|---|---|
| 表示桁と丸め規則（OD-008） | **消化済み**。2026年8月2日にオーナーが条件付き承認し、条件 2 件は 8.6（D1-16）と 8.5（D1-17）へ反映済み（8.8） |
| 歪度と尖度の分母に Welford の m2 を使う判断 | 整合を優先した（5.7）。較正で桁数が足りないと分かった場合は S1-I1 の実測値で本書を改訂する |
| Excel の統計グラフの自動階級の規則 | S1-H1 の採取（11.2 の 5）で確定する。それまで教材に一致を書かない |
| `STDEV.S` と `STDEV.P` の版差 | S1-H1 の採取（11.2 の 4）。S0 は文献のみで定義差なしと判断している |
| 列の小数桁による表示桁の上書き（規則 B） | S5-D1 の CSV プロファイルが入ってから実装する（8.4）。同じ PR で `MetricDescriptor.decimals` を任意項目へ緩める（8.6） |
| 平均絶対偏差（`AVEDEV`）の実装 | MVP では実装しない（5.2）。要件 9.1 に追加するかどうかは要件側の判断であり、人間確認を要する |
| Hyndman-Fan の残り 6 方式 | MVP では実装しない（3.3）。追加の必要は S6 の MVP 評価で判断する |

人間ゲート（`docs/HUMAN_GATES.md`）との関係は次のとおりである。

- 8.8 のオーナー承認は、`docs/design/task-breakdown.md` 16 章が定めた OD-008 の消化手順であり、HG-1 から HG-7 のいずれにも該当しない。2026年8月2日に条件付き承認を受けて消化した。
- 11.2 の採取は S1-H1（DEV-697）であり、AI セッションでは代替できない（S0-D3 5.3.4 の `capturedBy: "human"`）。
- 教材で追加分の統計量を説明する原稿は HG-2 の対象になる。本書はスキーマと定義を定めるにとどまり、原稿の統計的正しさは判定しない。
- 本書は要件とスコープを変更していない。要件 9.1 の項目を実装可能な定義へ具体化した際に生じた解釈は、5.2（MAD の読み方）と 5.5（尖度を超過尖度に統一）の 2 件であり、いずれも本文に理由を記した。

## 14. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月30日 | 初版。分位数の方式切替、追加 7 種の統計量の定義、最頻値の返し方、ヒストグラムのビン算法、表示桁と丸め規則（OD-008 の決定案）、`analysis-core` の型と診断コード 9 件、S1-H1 の採取項目 8 件、data-contract と S0-D3 spec への差分を確定 |
| 0.2-draft | 2026年7月31日 | S1-D4（`docs/design/s1-d4-distribution-chart-spec.md`）が箱ひげ図のために追加する `"box-plot"` キー、`boxPlot` 関数、`STAT-BOX-001` / `STAT-BOX-002` への参照を 9.1 / 9.3 / 10.1 へ追記。本書が確定した定義そのものの変更はない |
| 0.3-draft | 2026年8月2日 | OD-008 のオーナー条件付き承認（2026年8月2日）を 8.8 へ記入し、条件 2 件を反映。`MetricDescriptor.decimals` を任意化せず規則 B まで必須維持へ改めた（8.6、D1-16）。極端な値の判定と指数表記を表示単位へ変換した後の値で行うと明記した（8.5、D1-17）。丸め方式（D1-13）と既定桁表（D1-12）の内容は変更していない |
