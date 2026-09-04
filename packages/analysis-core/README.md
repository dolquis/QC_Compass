# packages/analysis-core — 統計・QC 計算コア

React / DOM / ECharts に依存しない純粋な統計・QC 計算パッケージ（ADR-003、技術仕様書 9 章）。

S0-I3 では `AnalysisResult<T>` と関連する契約型、構造化診断、仮定レジストリを実装した。
公開関数は件数、欠損数、平均、中央値、標本標準偏差、母標準偏差と、これらを含む記述統計の複合結果を返す。
欠損値の方針は、各関数の `missingPolicy` 引数で必ず指定する。

```ts
import { descriptive, mean } from "@qc-compass/analysis-core";

const summary = descriptive([10, null, 20], "omit");
const average = mean([10, 20], "reject");
```

単体テストと数値ゴールデンテストは、リポジトリのルートから実行する。

```bash
pnpm --filter @qc-compass/analysis-core test
pnpm test:numerical
```

制約（AGENTS.md「実装上の不変条件」）:

- **テストファースト**: 実装前に Excel / R / NIST 由来の期待値 JSON を `tests/golden/` に
  用意し、ゴールデンテスト通過を受入条件とする。
- 入力配列を破壊しない・欠損処理を暗黙に行わない・標本と母集団の式を明示的に分ける。
- Excel 互換定義（`PERCENTILE.INC` 等）と一般統計定義を区別する（ADR-006）。
