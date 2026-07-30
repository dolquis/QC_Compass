---
title: "教材テンプレート spec（S1-D2） — QC Compass"
version: "0.1-draft"
date: "2026-07-30"
language: "ja-JP"
status: "living"
---

# 教材テンプレート spec（S1-D2）

## 1. 本書の位置づけ

本書は対話型教材（`InteractiveLesson`）の構成を、原稿を量産できる粒度まで固定する設計文書である（Linear DEV-694、`docs/design/task-breakdown.md` 6 章の S1-D2）。

読者は下流の 2 タスクである。
S1-I2（落とし穴ラボの共通機構、DEV-699）は 5 章と 6 章のルール表現を評価器として実装し、8 章の表示順序で描く。
S1-I3（教材 4 本、DEV-701）は本書のテンプレートに沿って原稿を書く。

要件の正典は `docs/project/requirements.md`（8.2、8.3、FR-LAB、FR-PIT）、トーンの正典は `docs/project/tone-humor-policy.md`（5 章、7 章、9 章、16 章）、技術構成の正典は `docs/project/technical-spec.md`（11.3）、データ契約の正典は `docs/design/data-contract.md`（S0-D1、4.4 から 4.6）である。
記述が食い違う場合は正典が優先し、本書を直す。
進捗と状態は書かない（正典は Linear。`AGENTS.md` §6.1.2）。

S0 は教材 1 本（`content/lessons/mean-vs-median.md`）を通して型を動かしたところまでである。
本書はその 1 本を一般化し、4 本目まで書いても型を足さずに済む状態にする。
後から必須項目を足すと既に書いた原稿の全面改稿になるため、S1-I3 の着手前に確定させる（`docs/design/task-breakdown.md` 14 章）。

## 2. スコープ

### 2.1 本書で確定する範囲

1. トーン方針書 5 章の 10 ブロックが、front matter と本文とカルテ参照のどこから供給されるか（3 章）
2. 本文 Markdown の見出し規約（4 章）
3. `observations` の条件と文言の構造（5 章）
4. `pitfalls` の構造と、結論が反転したことの検出条件（6 章）
5. 三層タイトルとネタ濃度の教材内での扱い（7 章）
6. 表示テンプレートの順序と、折りたたみ・強調・読み上げの規約（8 章）
7. 追加する品質ゲート 5 件（9 章）
8. `mean-vs-median.md` の移行手順（10 章）
9. `content-schema` と data-contract への差分（11 章）

### 2.2 本書で確定しない範囲

| 対象 | 扱い |
|---|---|
| 指標カルテ（`MethodEntry`）の必須項目 | S0-D1（data-contract 4.2、4.3）。本書は教材からの参照の仕方だけを定める |
| 統計量の定義、表示桁の既定 | S1-D1（`docs/design/s1-d1-descriptive-api-spec.md`）。教材の `decimals` は同 8.6 に従う |
| シミュレーションの乱数生成と分布の実装 | S1-I2。本書は `SimulationControl` の宣言だけを扱う（型は S0-D1 で確定済み） |
| グラフの描画契約、要約文と表形式代替 | S1-D4 / S1-I5 |
| Excel 工房の関数対応表と操作手順 | S1-D3。教材は `excelLinks` で参照するだけ |
| 教材原稿の統計的正しさとトーン適合 | HG-2（人間レビュー）。本書は形式の検査だけを定める |
| トーン方針そのものの変更 | 人間確認（`docs/HUMAN_GATES.md`）。本書はトーン方針書 5 章を型と見出しへ写すにとどまる |

### 2.3 決定一覧

| ID | 決定 | 根拠 |
|---|---|---|
| D2-01 | 10 ブロックは front matter、本文 Markdown、カルテ参照の 3 系統から供給する。表示順序を型のフィールド順で表さない | 3.1 |
| D2-02 | 散文が要るブロックは本文の規定 H2 見出しで表し、見出しは許可リストの完全一致とする | 4 章 |
| D2-03 | `observations[].message` を `lead` / `why` / `checkNext` の 3 要素へ分解する | 5.2 |
| D2-04 | 条件の基準はつねに「シミュレーションの初期状態」とし、直前の操作との差を使わない | 5.3 |
| D2-05 | 条件へ `metric-delta` と、入れ子を許さない 1 段の `all` を追加する | 5.4、5.5 |
| D2-06 | 条件が参照する指標の値が `null` のとき、その条件は成立しないものとして扱う | 5.6 |
| D2-07 | 成立した観察は宣言順に最大 2 件まで表示する。UI 側に既定文を持たせない | 5.7 |
| D2-08 | `conclusionFlipNotice` を廃止し、検出条件と通知文を組にした `conclusionFlip` へ置き換える | 6.2 |
| D2-09 | 誤用リスクと対策（FR-PIT-009）は教材へ複製せず、`methodIds` が指すカルテの `risks` で満たす | 6.4 |
| D2-10 | 教材内の要素のネタ濃度は、教材本体の `humorLevel` を超えられない | 7.2 |
| D2-11 | `comparison` を必須（1 件以上）へ変える | 3.2 |
| D2-12 | 種明かしは既定で折りたたみ、`<details>` で表現して JavaScript に依存させない | 8.3 |

---

## 3. 10 ブロックの供給元

### 3.1 3 系統に分ける（D2-01）

トーン方針書 5 章は 10 ブロックの流れを定め、要件 8.2 は教材必須構成の 10 項目を挙げる。
両者は同じものを別の切り口で並べたものであり、項目は一対一に対応しない。
そこで、ブロックごとに「どこに書くか」を一つだけ決める。

| # | トーン方針書 5 章のブロック | 要件 8.2 の対応 | 供給元 | 必須 |
|---|---|---|---|---|
| 1 | 5.1 ネタ見出し | 8.5 の三層タイトル | `funTitle`（front matter） | `humorLevel` ≥ 1 のとき必須 |
| 2 | 5.2 現場の相談 | 1 現場の問い | `question`（front matter）と本文 `## 現場の相談` | 両方必須 |
| 3 | 5.3 まず予想する | 2 予想 | `prediction`（front matter） | 必須 |
| 4 | 5.4 触ってみる | 3 操作方法 | `simulation.controls`（front matter） | 必須、1 件以上 |
| 5 | 5.5 数字の実況 | 4 リアルタイム指標、5 観察ポイント | `metrics` と `observations`（front matter） | 必須、それぞれ 1 件以上 |
| 6 | 5.6 事件を起こす | 6 壊してみる操作 | `pitfalls`（front matter） | 必須、1 件以上 |
| 7 | 5.7 種明かし | （8.2 に対応項目なし） | 本文 `## 種明かし` | 必須 |
| 8 | 5.8 指標カルテ | 7 弱点・リスク | `methodIds` が指す `MethodEntry` | 必須、1 件以上 |
| 9 | 5.9 Excelで再現する | 9 Excelでの再現 | `excelLinks`（front matter） | 必須、1 件以上 |
| 10 | 5.10 現場へ持ち帰る | 10 まとめ | `conclusion`（front matter） | 必須 |
| — | （5 章に対応ブロックなし） | 8 相棒・代替 | `comparison`（front matter） | 必須、1 件以上（3.2） |

`question` と本文の `## 現場の相談` を両方必須にしたのは、役割が違うためである。
`question` は見出し直下に出す一文の問いであり、検索結果と一覧にも使う。
本文の節は、その問いが立つ場面を書く。
一文だけでは場面が伝わらず、場面だけでは一覧に載せる問いが取り出せない。

### 3.2 表示順序を型に持たせない

ブロックの並びを `blocks: Block[]` のような配列で持たせない。
配列にすると原稿ごとに順序を変えられてしまい、トーン方針書 5 章が定める流れが原稿の書き手の裁量になる。
順序は 8.1 の表示テンプレートで固定し、型は「どのブロックの材料を持っているか」だけを表す。

`comparison` を必須へ変える（D2-11）。
要件 8.2 の 8「相棒・代替」は必須項目だが、data-contract 4.9 は `comparison` を空配列を許す項目に挙げていた。
カルテ側の `companions` と `alternatives` は指標一般の相棒を表すもので、「この教材で何と何を比べたか」は表さない。
空を許すと、要件 8.2 の 8 を満たさない教材が品質ゲートを通る。

### 3.3 カルテへ複製しない

弱点とリスク（要件 8.2 の 7）は `methodIds` が指すカルテの `risks` を表示する。
教材側へ書き写さない（data-contract 4.4）。
同じ内容を二か所に書くと、片方だけ直した原稿が生まれ、品質ゲートでは検出できない。

教材固有の言い回しが要る場合は `conclusion.takeaways` に書く。

---

## 4. 本文 Markdown の見出し規約（D2-02）

### 4.1 許可する見出し

本文の H2 見出しは次の 2 つだけとし、この順に並べる。

```markdown
# <name>

## 現場の相談

## 種明かし
```

H1 は `name` と一致させる。
H3 以下は各節の中で自由に使ってよい。

許可リストを完全一致にしたのは、front matter との二重化を止めるためである。
S0 の 1 本目は `## 観察のポイント` を本文に持っているが、その内容は `observations` が担うべきものであり、両方に書くと表示が重複する。

### 4.2 なぜ散文を本文へ置くか

宣言的なデータで表せるブロックは front matter に置き、散文が要るブロックだけを本文へ置く。

種明かし（5.7）は「なぜ結果が変わったのか、何を見落としていたのか」を説明する散文であり、条件と文言の組では表せない。
`observations` は操作のたびに出る短い実況であって、機構の説明ではない。
両者を同じフィールドに詰めると、実況が長くなるか、説明が断片になる。

現場の相談（5.2）も同じ理由で散文にする。

### 4.3 本文で使えるフェンス

数式は `qc-formula` フェンスだけを使う（data-contract 4.7）。
`math` や `latex` の info string は品質ゲート 7（`CONTENT-MATH-001`）で落ちる。

本文に HTML を書かない。
`dangerouslySetInnerHTML` を使わない方針（`CLAUDE.md`、技術仕様書 19.2）を、原稿の側からも守る。

---

## 5. `observations` のルール表現

### 5.1 何を表すルールか

`observations` は「操作の結果として、いま画面に出すべき短い説明」を決めるルールである。
技術仕様書 11.3 は変化理由をルールベースで文章化することを求めており、FR-LAB-007 は「観察されたこと」「まだ分からないこと」を平易な文章で示すことを求めている。

実行時に式を評価しない（data-contract 4.6）。
条件は判別可能ユニオンの構造照合だけで判定し、`validate:content` が参照先まで検査できる形に保つ。

### 5.2 文言を 3 要素へ分解する（D2-03）

```ts
export interface ObservationMessage {
  lead: string;        // いま何が起きているか。変化した場合は何が変わったか
  why: string;         // なぜそうなるのか
  checkNext?: string;  // 次に何を確認すべきか
}
```

トーン方針書 4.5 は、ユーモアの後に「何が変わったか」「なぜ変わったか」「次に何を確認すべきか」の 3 点を表示することを求めている。
1 本の文字列にすると、この 3 点が揃っているかを機械で検査できず、レビューチェックリスト 16.1 の「何が変わったかを実況している」が人の目視だけに依存する。

`checkNext` を任意にしたのは、確認すべきことが毎回あるとは限らないためである。
教材全体としての確認行動は `conclusion.fieldCheckPrompt` が必ず持つ（要件 8.3 の最終項）。

`lead` と `why` は空文字を許さない。

### 5.3 条件の基準は初期状態（D2-04）

変化を見る条件は、すべて「シミュレーションの初期状態の値」を基準にする。
直前の操作との差は使わない。

直前差にすると、同じ画面の状態でも、そこへ至った操作の順序でメッセージが変わる。
教材は「この状態ではこう見える」を説明するものであり、経路の履歴を説明するものではない。
基準を初期状態に固定すれば、`simulation.seed` が同じかぎり同じ状態から同じ文が出る。

初期状態は `simulation.datasetId` と `simulation.seed` と `generatorVersion` から決まり、操作の巻き戻しでも変わらない。

### 5.4 条件の種類（D2-05）

S0 の 4 種へ `metric-delta` を足す。

```ts
export type ObservationCondition =
  | { kind: "always" }
  | { kind: "control-used"; controlId: string }
  | { kind: "metric-threshold"; metric: string; comparator: Comparator; threshold: number }
  | { kind: "metric-gap"; metricA: string; metricB: string; comparator: Comparator;
      threshold: number; scale: "absolute" | "relative" }
  | { kind: "metric-delta"; metric: string; direction: "increase" | "decrease" | "any";
      comparator: Comparator; threshold: number; scale: "absolute" | "relative" }
  | { kind: "all"; conditions: LeafObservationCondition[] };

export type Comparator = ">" | ">=" | "<" | "<=";
```

`metric-delta` は初期状態からの変化量に対する条件である。
`direction` で向きを絞り、`comparator` と `threshold` で大きさを見る。
`scale` が `relative` のときは初期値に対する比を使い、初期値が 0 のときは条件を成立しないものとして扱う（0 で割らない）。

FR-LAB-004 は「増減方向と変化理由が分かる」ことを求めている。
S0 の 4 種では向きを条件にできず、増減の表示は `deltaLabel` の機械的な文字列だけだった。
「平均が上がったときにだけ出す説明」を原稿側で書けるようにする。

`metric` と `metricA` と `metricB` は `metrics[].id` を指す。
`controlId` は `simulation.controls[].id` を指す。
どちらも 9 章のゲートで解決を検査する。

### 5.5 条件の組み合わせ（D2-05）

`all` は列挙した条件がすべて成立したときに成立する。
入れ子は許さない。

```ts
export type LeafObservationCondition = Exclude<
  ObservationCondition,
  { kind: "all" }
>;
```

「外れ値を追加し、かつ平均と中央値の差が広がったとき」のような条件は、教材 4 本のうち複数で要る。
一方、深い入れ子を許すと構造照合が式評価に近づき、`validate:content` の参照検査と原稿の読みやすさの両方が落ちる。
1 段に限れば、条件はリストのまま読めて、参照先の抽出も 1 階層の走査で済む。

`any`（いずれかが成立）は入れない。
同じ効果は observation を 2 件に分けて書ける。

### 5.6 値が定まらないときの扱い（D2-06）

条件が参照する指標の値が `null`（そのデータでは定義されない）のとき、その条件は成立しないものとして扱う。

`null` を 0 とみなすと、「計算できない」が「閾値を下回った」として読める文が出る。
統計量が定義されない理由は `AnalysisWarning` が別に伝えるため（data-contract 6.3）、観察のルールは黙って成立しないほうがよい。

`all` の中に 1 つでも成立しない条件があれば `all` 全体が成立しない。

### 5.7 表示件数と既定文（D2-07）

成立した観察のうち、宣言順に先頭から最大 2 件を表示する。
上限は `OBSERVATION_DISPLAY_LIMIT = 2` として `apps/web` が公開する。

全部を出すと画面が説明で埋まり、指標の変化そのものが読めなくなる。
優先度の数値フィールドは持たせない。
出したい順序は原稿の配列順で表せるため、同じことを表す手段を 2 つ持たせない。

`when` が `{ kind: "always" }` の観察を 1 件以上必ず持たせる（ゲート `CONTENT-LESSON-002`）。
これがないと、どの条件も成立していない初期状態で観察の枠が空になる。
S0 の実装は空になったときの既定文を `apps/web` に直書きしているが、その文はトーン方針書のレビュー対象にも `validate:content` の検査対象にもならない。
既定文は UI から取り除き、原稿側で必ず 1 件書く。

---

## 6. `pitfalls` のルール表現

### 6.1 何を表すか

`pitfalls` は「壊してみる操作」（トーン方針書 5.6）を宣言する。
どの操作が誤判断を起こしやすいか、その操作で何が起きるか、警告としてどう見せるかを持つ。

```ts
export interface PitfallScenario {
  id: string;
  label: string;
  controlId: string;
  expectedEffect: string;
  warningLabel?: string;
  organization?: FictionalOrganization;
  conclusionFlip?: ConclusionFlip;
}
```

`controlId` は `simulation.controls[].id` を指す。

### 6.2 結論の反転を検出条件にする（D2-08）

S0 の `conclusionFlipNotice` は通知文だけを持ち、いつ出すかを持っていなかった。
FR-PIT-008 は「結論が変わった瞬間を通知する」ことを Must としており、瞬間を判定する条件がないと実装できない。

検出条件と通知文を一つのオブジェクトへまとめる。

```ts
export interface ConclusionFlip {
  when: FlipCondition;
  notice: string;   // 何が反転したか、なぜ反転したか
}

export type FlipCondition =
  | { kind: "metric-order"; metricA: string; metricB: string }
  | { kind: "threshold-cross"; metric: string; threshold: number }
  | { kind: "sign-change"; metric: string };
```

条件の判定は 5.3 と同じく初期状態を基準にする。

- `metric-order`：初期状態で `metricA > metricB` だったものが `metricA < metricB` になった（またはその逆）。件数の順位と率の順位が入れ替わる例（FR-PIT-005）がこれにあたる。
- `threshold-cross`：初期状態と現在で、指標が閾値のどちら側にあるかが変わった。
- `sign-change`：指標の符号が変わった。相関係数の符号反転（S2）で使う。

対の指定を型で強制するために、条件と通知文を別のフィールドに分けなかった。
別々にすると、通知文だけがあって条件がない状態と、条件だけがあって通知文がない状態の 2 つを、型ではなく検査で塞ぐことになる。

`conclusionFlip` そのものは任意とする。
結論が反転しない落とし穴（外れ値で標準偏差が大きく動くが順位は変わらない、など）もあるためである。

### 6.3 警告ラベルと架空組織

`warningLabel` はトーン方針書 7.2 の警告ラベルを入れる。
ラベルの直後に正式な説明を表示する規約（同 7.2）は、8.1 の表示テンプレートで `expectedEffect` を必ずラベルの直後へ置くことで満たす。

`organization` は MVP の 3 組織に限る（data-contract 4.6）。
1 教材に登場する組織は 1 つ以下とする（既存ゲート `CONTENT-ORG-002`、warning）。

### 6.4 誤用リスクと対策は複製しない（D2-09）

FR-PIT-009 は「誤用リスクと対策を表示する。各教材に最低 1 件ずつ」を Must としている。
これを満たすために `pitfalls` へ `mitigation` を足すことはしない。

リスクと対策はカルテの `risks[]`（`statement` と `mitigation`）が正であり（data-contract 4.5）、教材はそれを表示する。
`pitfalls` へ複製すると、同じ指標の対策が教材ごとに別々の文になり、直し漏れを品質ゲートで検出できない。

代わりに、教材が参照するカルテのうち少なくとも 1 件が `risks` を持つことをゲートで検査する（`CONTENT-PIT-001`）。
カルテ側は `risks` を 1 件以上必須としているため（既存ゲート `CONTENT-RISK-001`）通常は自動的に満たされるが、参照が 0 件のときに素通りするのを塞ぐ。

---

## 7. 三層タイトルとネタ濃度

### 7.1 既存ゲートとの関係

三層タイトル（`name` / `funTitle` / `subtitle`）とネタ濃度（`humorLevel`）の検査は S0 で実装済みである（data-contract 5.2 のゲート 11 と 12）。
本書はそれを変更しない。

カテゴリ別のネタ濃度の上下限は data-contract 3.2 の表を正とする。
教材 4 本のカテゴリは `intuition-lab`（上限 2）と `pitfall-lab`（上限 3）を想定している。

### 7.2 要素のネタ濃度は本体を超えない（D2-10）

`observations[].humorLevel` は、教材本体の `humorLevel` 以下でなければならない。
超えたものは `CONTENT-HUMOR-004`（error）で落とす。

教材本体の `humorLevel` は、その教材でどこまでネタを使うかの宣言である。
個々の観察が本体を超えられると、宣言が実態を表さなくなり、カテゴリ上限の検査（ゲート 11b）が本体の値だけを見ている意味がなくなる。

`warningLabel` と `organization` はネタ濃度の数値を持たないが、いずれもネタの装置である。
`humorLevel` が 0 の教材では、この 2 つを使えないものとする（同じ `CONTENT-HUMOR-004` で落とす）。
ネタ濃度 0 は製品安全や重大不良を扱う場面のためのものであり（トーン方針書 10 章）、そこに架空組織を出さない。

---

## 8. 表示テンプレート

本章は S1-I2（DEV-699）が実装する表示の規約である。

### 8.1 ブロックの順序

上から次の順で並べる。
順序は原稿から変えられない。

1. 三層タイトル（`funTitle` を上、`name` を主見出し、`subtitle` を副題）
2. 現場の相談（`question` の一文、続けて本文 `## 現場の相談`）
3. まず予想する（`prediction`）
4. 触ってみる（`simulation.controls`）
5. 数字の実況（`metrics` の現在値と増減、続けて成立した `observations`）
6. 事件を起こす（`pitfalls`。`warningLabel` の直後に `expectedEffect`）
7. 種明かし（本文 `## 種明かし`）
8. 指標カルテ（`methodIds` が指すカルテの要約と `risks`）
9. 相棒と代替（`comparison`）
10. Excelで再現する（`excelLinks`）
11. 現場へ持ち帰る（`conclusion`）

トーン方針書 5 章の 10 ブロックに対し、相棒と代替（9）が 1 つ増えて 11 になる。
要件 8.2 の 8 が必須項目であり、5 章の流れには対応するブロックがないためである（3.1 の表の最終行）。

### 8.2 指標の変化表示

技術仕様書 11.3 に従う。

- 変化した指標を短時間ハイライトする。対象は `emphasizeOnChange` が真のものに限る。
- 増減の向きを矢印と文字の両方で示し、色だけに依存しない（レビューチェックリスト 16.3）。
- 変化量は S1-D1 の表示桁と丸め規則に従う（`docs/design/s1-d1-descriptive-api-spec.md` 8 章）。`decimals` の指定があればそれを優先する。
- `prefers-reduced-motion` が指定されているときはハイライトのアニメーションを行わず、変化の表示だけを残す。

### 8.3 種明かしの折りたたみ（D2-12）

種明かしは既定で折りたたみ、`<details>` と `<summary>` で表現する。

トーン方針書 5.3 は利用者自身に答えを選ばせることを求めており、操作の前に答えが見えていると予想の意味がなくなる。
一方で、折りたたみを JavaScript の状態で作ると、読み上げとキーボード操作の対応を自前で持つことになる。
`<details>` は開閉の状態を要素自身が持ち、支援技術からも到達できる。

`prediction.revealAfter` が `first-interaction` のとき、最初の操作で `<details>` を開いた状態にする。
利用者が閉じた後は自動で開き直さない。

### 8.4 読み上げと小画面

- 各ブロックを `section` とし、見出しを持たせる（レビューチェックリスト 16.3 の「読み上げで意味が通じる」）。
- 指標の現在値と増減は、数値だけでなく文章でも読めるようにする。`accessibilitySummary` が教材全体の代替説明を持つ（要件 11.4）。
- 警告ラベルは装飾ではなく文字として読み上げられる位置に置く。

---

## 9. 追加する品質ゲート

### 9.1 コード一覧

`CONTENT` ドメインへ次の 5 件を追加する（data-contract 7.1 の書式）。

| コード | severity | 対象 | 合格条件 |
|---|---|---|---|
| `CONTENT-LESSON-001` | error | 本文 | H1 が `name` と一致し、H2 が `現場の相談`、`種明かし` の 2 つだけで、この順に並ぶ |
| `CONTENT-LESSON-002` | error | `observations` | `when` が `{ kind: "always" }` の要素が 1 件以上ある |
| `CONTENT-REF-002` | error | `observations`、`pitfalls` | 条件が参照する `metric` と `controlId` が、`metrics[].id` と `simulation.controls[].id` に存在する |
| `CONTENT-HUMOR-004` | error | `observations`、`pitfalls` | 要素の `humorLevel` が本体以下であり、`humorLevel` が 0 の教材に `warningLabel` と `organization` が現れない |
| `CONTENT-PIT-001` | error | `methodIds` | 参照するカルテのうち 1 件以上が `risks` を持つ |

メッセージの書式と終了コードの扱いは data-contract 5.1 のままである。

### 9.2 `CONTENT-REF-002` を分ける理由

既存の `CONTENT-REF-001` はコンテンツ間の ID 参照（`method:`、`lesson:` など）を検査する。
`metric` と `controlId` は教材の内部でしか意味を持たない識別子であり、コンテンツ集合を引かずに同じファイル内で解決できる。

data-contract 5.2 は `validate:content` が条件の参照先まで検査できると書いているが、実装（`packages/content-schema/src/validation.ts`）の参照抽出は `entryReferences` がコンテンツ ID だけを返しており、内部識別子を見ていない。
文書が想定している検査が実装されていないため、コードを分けて実体を与える。

### 9.3 例外登録の扱い

追加する 5 件はすべて error であり、例外登録（data-contract 5.3）で降格できない。
いずれも「原稿として正当な違反」が想定できない形式の検査であるためである。

---

## 10. `mean-vs-median.md` の移行

### 10.1 変更点

| 対象 | 変更 |
|---|---|
| 本文 | `## 観察のポイント` を廃し、`## 種明かし` を書く（4.1）。`## 現場の相談` はそのまま |
| `observations[0].message` | 1 本の文字列を `lead` / `why` / `checkNext` の 3 要素へ分ける（5.2） |
| `observations` | `{ kind: "always" }` の要素を 1 件足す（5.7） |
| `pitfalls[0]` | 変更なし。`conclusionFlip` は任意であり、この教材では順位が反転しない |
| `comparison` | 変更なし（すでに 1 件ある） |
| `metrics[3].definition` | S1-D1 により `quantileFunction: "percentile-inc"` が要る（`docs/design/s1-d1-descriptive-api-spec.md` 12.1） |

現在の `observations[0].message` は次の 1 文である。

> 平均と標準偏差は外れ値を追いかけやすく、中央値とIQRは中央付近の変化を主に捉えます。ただし、反応の大きさは元データと外れ値の位置で変わります。

これを `lead`（何が起きているか）と `why`（なぜそうなるか）へ分け、`checkNext` に元データの確認を書く。
文の追加ではなく、既にある内容の割り当てで足りる。

### 10.2 変更の順序

`metrics[].definition` の変更は S1-I1（DEV-698）が `DefinitionOptions` を変えるのと同じ PR で行う。
本テンプレートへの移行は S1-I2（DEV-699）が行う。
2 つは同じファイルの別の箇所を触るため、順序はどちらが先でもよい。

### 10.3 破壊的変更の範囲

`conclusionFlipNotice` の廃止（D2-08）は型の破壊的変更だが、この項目を使っている原稿は存在しない。
`comparison` の必須化（D2-11）と本文見出しの規定（D2-02）は、S0 の 1 本だけが対象である。

`DATA_CONTRACT_VERSION` は上げない。
`InteractiveLesson` は `packages/content-schema` が所有する型であり、`analysis-core` が公開する契約の版とは別である（data-contract 2 章）。
コンテンツスキーマの版は `schemaVersion` が持つが、S1 の変更は S0 の唯一の原稿を同じ PR で移行できるため、`"0"` のままとする（data-contract 4.1）。

---

## 11. `content-schema` と data-contract への差分

### 11.1 `content-schema` への差分

| 対象 | 差分 |
|---|---|
| `observationConditionSchema` | `metric-delta` と `all` を追加（5.4、5.5） |
| `interactiveLessonSchema.observations[].message` | 文字列から `ObservationMessage`（3 要素）へ（5.2） |
| `interactiveLessonSchema.pitfalls[]` | `conclusionFlipNotice` を廃し `conclusionFlip` を追加（6.2） |
| `interactiveLessonSchema.comparison` | 1 件以上を必須化（3.2） |
| `statisticKeySchema` | S1-D1 の追加キーを反映（`docs/design/s1-d1-descriptive-api-spec.md` 9.1） |
| `definitionOptionsSchema` | S1-D1 の `DefinitionOptions` 拡張を反映（同 3.2） |
| `validation.ts` | 9.1 のゲート 5 件を実装。`entryReferences` とは別に内部識別子の解決を検査（9.2） |

`statisticKeySchema` と `definitionOptionsSchema` は S1-D1 が決めた形をそのまま写す。
`content-schema` は `analysis-core` の型と定数を参照するだけで、統計の定義を持たない（data-contract 2 章）。

### 11.2 data-contract への差分

| 対象 | 差分 |
|---|---|
| 4.4 `InteractiveLesson` | 10 ブロックの供給元の表を本書 3.1 への参照に差し替える。表示テンプレートの固定を S1-D2 が扱うという記述を、確定済みへ更新 |
| 4.6 `ObservationRule` と `PitfallScenario` | `message` の 3 要素化と `conclusionFlip` を反映（5.2、6.2） |
| 4.9 空配列を許す項目 | `comparison` を一覧から外す（3.2） |
| 5.2 ゲート一覧 | 9.1 の 5 件を追加。ゲート 2 の説明から内部識別子の検査を外し、`CONTENT-REF-002` へ移す（9.2） |

### 11.3 `apps/web` への影響

- `lesson-runtime.ts` は `observations` の条件評価を持たない。S1-I2 が評価器を追加する。
- `App.tsx` は `lesson.observations[0]` を直接読み、成立していない場合の既定文を直書きしている。5.7 に従って評価器の結果を最大 2 件表示する形へ置き換え、既定文を削除する。
- `metricValue` が `switch` で 4 統計量だけを扱っている。S1-D1 が追加する統計量を教材で使えるようにするため、S1-I1 の型追加に合わせて広げる。

---

## 12. 下流タスクの受入条件

### 12.1 S1-I2（落とし穴ラボの共通機構、DEV-699）

- 5.4 の条件 6 種を評価する関数を実装し、基準が初期状態であること（5.3）を単体テストで示す。
- 値が `null` の指標を参照する条件が成立しないこと（5.6）をテストで示す。
- 成立した観察を宣言順に最大 2 件返すこと（5.7）をテストで示す。
- 6.2 の `FlipCondition` 3 種を実装し、反転の検出が初期状態との比較であることをテストで示す。
- 8.1 の順序で描画し、8.3 の `<details>` を JavaScript なしで開閉できることを E2E で示す。
- `App.tsx` から観察の既定文を削除する。
- `content/lessons/mean-vs-median.md` を 10.1 に従って移行し、`pnpm validate:content --strict` が終了コード 0 を返す。

### 12.2 S1-I3（教材 4 本、DEV-701）

- 4 本すべてが 3.1 の表の必須ブロックを満たし、`pnpm validate:content --strict` を通る。
- 各教材が `{ kind: "always" }` の観察を 1 件以上持つ（5.7）。
- 各教材の `observations[].message` が `lead` と `why` を持つ（5.2）。
- 落とし穴ラボの教材は `conclusionFlip` を 1 件以上持つ。直感ラボの教材は任意とする。
- 本文が 4.1 の 2 見出しだけで構成される。
- 原稿の統計的正しさとトーン適合は HG-2 の人間レビューで確認する（S1-H2、要件 8.5）。

### 12.3 `content-schema` の実装（S1-I2 と同じ PR）

- 9.1 のゲート 5 件について、失格する入力と合格する入力の単体テストを持つ。
- 11.1 の型変更を Zod スキーマと TypeScript 型の両方へ反映し、一致を型テストで示す。

---

## 13. 未決事項と人間ゲート

| 項目 | 扱い |
|---|---|
| 観察の表示上限 2 件 | 表示上の目安であり統計的な根拠を持たない。教材 4 本を書いた時点で S1-H2 のレビューが妥当性を見る |
| `any`（いずれかが成立）条件 | MVP では入れない（5.5）。教材で書き分けが煩雑になった時点で再検討する |
| 称号と実績（トーン方針書 7.3） | 型を持たせない。学習履歴の保持範囲は OD-010 であり、S5-D2 の判断を待つ |
| 教材本文の多言語化 | 対象外。要件はいずれも日本語を前提としている |
| `schemaVersion` を上げるか | S1 では `"0"` のまま（10.3）。公開済みのワークスペースがない段階での判断であり、S5-D2 で保存形式が入る時点で再検討する |

人間ゲート（`docs/HUMAN_GATES.md`）との関係は次のとおりである。

- 教材原稿の統計的正しさとトーン適合の最終レビューは HG-2 の対象である（S1-H2）。本書が定めるのは形式の検査であり、統計的な正しさを判定しない。
- 本書はトーン方針そのものを変更していない。トーン方針書 5 章の 10 ブロックを供給元へ写し、4.5 の 3 点を `ObservationMessage` の 3 要素へ写しただけである。
- 要件とスコープを変更していない。要件 8.2 の 10 項目に対して、本書が追加した構造は「種明かしを本文の必須見出しにする」（4.1）と「相棒・代替を必須配列にする」（3.2）の 2 件であり、いずれも要件の必須項目を満たすための具体化である。

## 14. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月30日 | 初版。10 ブロックの供給元、本文見出し規約、`observations` の 3 要素文言と条件 6 種、`pitfalls` の結論反転条件、ネタ濃度の要素制約、表示テンプレート、品質ゲート 5 件、`mean-vs-median.md` の移行手順、`content-schema` と data-contract への差分を確定 |
