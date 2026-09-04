# apps/web — QC Compass Web App（雛形）

React + TypeScript + Vite の SPA 本体（UI シェル・ラボ・検索・Excel ガイド・Worker・
保存形式を内包。技術仕様書 5〜6 章）。

Vite / Vitest / TypeScript の scaffold と、S0-D2 で定めた `src/` のディレクトリ構成を
用意済み。UI シェルと教材画面は後続の S0-I5 で実装する。

制約（AGENTS.md「実装上の不変条件」 / 技術仕様書 6.2）:

- UI は統計式を直接実装しない（計算は `packages/analysis-core`）。
- 外部通信ゼロ（CDN・外部フォント・外部 API 禁止）。
- `dangerouslySetInnerHTML` 原則禁止。
