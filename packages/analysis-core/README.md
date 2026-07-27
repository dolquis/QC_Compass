# packages/analysis-core — 統計・QC 計算コア（雛形）

React / DOM / ECharts に依存しない純粋な統計・QC 計算パッケージ（ADR-003、技術仕様書 9 章）。

TypeScript / Vitest の scaffold を用意済み。API の骨格（`AnalysisResult` 型・構造化
エラー・警告・Excel 互換オプション）は S0-I3 で実装する。

制約（AGENTS.md §4.3 / §5）:

- **テストファースト**: 実装前に Excel / R / NIST 由来の期待値 JSON を `tests/golden/` に
  用意し、ゴールデンテスト通過を受入条件とする。
- 入力配列を破壊しない・欠損処理を暗黙に行わない・標本と母集団の式を明示的に分ける。
- Excel 互換定義（`PERCENTILE.INC` 等）と一般統計定義を区別する（ADR-006）。
