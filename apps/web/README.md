# apps/web — QC Compass Web App（雛形）

React + TypeScript + Vite の SPA 本体（UI シェル・ラボ・検索・Excel ガイド・Worker・
保存形式を内包。技術仕様書 5〜6 章）。

**未 scaffold**。scaffold の構成（Vite 設定・ディレクトリ・状態管理・CSP 前提）は
S0 縦切り設計（Linear DEV-623）で spec を確定してから実装 Issue で行う。
`package.json` を置くと CI（`.github/workflows/ci.yml`）の lint / typecheck / test が
有効になる。

制約（AGENTS.md §5 / 技術仕様書 6.2）:

- UI は統計式を直接実装しない（計算は `packages/analysis-core`）。
- 外部通信ゼロ（CDN・外部フォント・外部 API 禁止）。
- `dangerouslySetInnerHTML` 原則禁止。
