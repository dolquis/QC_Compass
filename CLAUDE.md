# CLAUDE.md — Claude Code 向けガイド

このファイルは **Claude Code** がこのリポジトリで作業する際に最初に読むべき要約です。

エージェント共通の作業ルール（プロジェクト概要、開発状況、ビルド / テスト、触ってよい /
いけないもの、ブランチ / PR 運用、**プッシュ / PR 作成前のセルフレビュー**、Linear 管制塔運用、
安全・品質ゲート、コンテンツ制作パイプライン、スキル構成）はすべて **`AGENTS.md`** に
集約しています。作業前に必ず `AGENTS.md` と `docs/project/requirements.md` を読んでください。

repo 固有のセルフレビュー項目と検証コマンドは `AGENTS.md` §6.1 を正典とし、共通手順は
`pre-pr-self-review` Skill に置きます。重複定義を避けるため、本ファイルには手順を再掲しません。

## 役割分担

Claude Code は本プロジェクトの**設計・リサーチ・タスク管理・レビュー**を担当します
（`agent:claude-design` / `agent:claude-review`）。実装の主担当は Codex
（`agent:codex-impl` / `agent:codex-pr-review`）、意思決定とレビューゲートは人間（オーナー）が
担います。

タスク・既知のバグ・修正待ちの問題の**状態・進捗・優先度の正典は Linear**（team `Dev` /
project **QC Compass / Interactive QC Analysis MVP**）です。要件・技術構成・企画・トーン方針は
`docs/project/`（requirements / technical-spec / proposal / tone-humor-policy）、Linear 運用規約は
`docs/linear-conventions.md`、人間判断ゲートは `docs/HUMAN_GATES.md` が正典で、GitHub Issue は
ミラーという管制塔モデルで運用します。セッション内で修正しない問題を発見したら
`AGENTS.md` §6.1.1 に従って **Linear に起票**してください。

## 境界（重要）

- **`main` へ直接 push / force push しない。** 作業は Linear Issue 起点、1 Issue = 1 ブランチ =
  1 Draft PR。ブランチ名は `dolquis/dev-<番号>-<slug>`。
- `docs/HUMAN_GATES.md` に挙げた領域（LICENSE 正式決定・コンテンツ統計正しさの最終レビュー・
  職場由来情報の取り込み・iOS 実機検証・社内配布方式・ホスティング公開・Codex 実行許可）は
  断定せず、`gate:human-required` として人間確認に回す。
- `docs/linear-conventions.md` の共有コア（§1〜§12）と、`dolquis/agent-ops` から
  ベンダリングした共有スキルの本文・`references/` は origin のコピー。
  **この repo で直接編集しない**（書き換えてよいのは linear-conventions の
  §13 Project Delta のみ）。
- Codex への assign / delegate / mention は行わない（実行は人間 lead の明示許可のみ。正典は
  `docs/linear-conventions.md` §2.1）。
- アーキテクチャ制約: 統計・QC 計算は `packages/analysis-core`（React / DOM 非依存。
  ADR-003）、UI（`apps/web`）は統計式を直接実装しない（技術仕様書 6.2）。外部通信ゼロ
  （CDN・外部 API・アクセス解析の禁止）。`dangerouslySetInnerHTML` 原則禁止。統計計算は
  ゴールデンテストを先に用意するテストファースト（`AGENTS.md` §4.3）。
- repo docs は「定義」だけを持ち、状態語・進捗表・行番号参照を書かない（`AGENTS.md` §6.3）。
  docs を変更したら `python3 scripts/docs-lint.py --baseline .docs-lint-baseline.json` を実行する。
- コンテンツ原稿の生成・レビューでは `docs/project/tone-humor-policy.md` を必須参照とする
  （三層タイトル・`humorLevel` 0〜4・MVP 架空組織 3 つの制限・レビューチェックリスト 16 章）。

## 日本語技術文書の執筆・推敲

日本語の README・設計書・ADR・仕様書・解説を作成・修正・レビューするときは、必要に応じて
`japanese-doc-workflow` スキルを入口に使います（文体・冗長は `japanese-tech-writing`、段落間の
論理の飛躍は `argument-gap-edit`、新規文書の共同設計は `doc-coauthoring`）。使い分けと使わない
条件は `AGENTS.md` 末尾の「日本語技術文書の執筆・推敲」に従います。

## アドバイザー（Fable）への相談

本節は Claude Code 専用（Advisor は Claude Code 固有機能のため）。判断を誤るとコストの大きい局面では、Advisor 機能でアドバイザー（Fable）に相談してから進める。助言は批判的に検討し、最終判断は自分で行う。前提としてアドバイザーを Fable に設定しておくこと（`settings.json` の `advisorModel: "fable"`、または `/advisor fable`）。未設定の環境では本節は無視してよい。

相談する場面の例:

- 複数ステップの作業で、実装方針・設計を確定する前の計画レビュー。
- `packages/analysis-core` の数値計算アルゴリズム（回帰の QR / SVD、Welford 法、Excel 互換
  定義など）や責務境界（技術仕様書 6.2）に触れる設計。
- コンテンツスキーマ・品質ゲートなど、教材量産の前提となる構造を確定する前。
- 同じエラー・テスト（ゴールデンテスト含む）失敗が繰り返し、原因の切り分けに行き詰まったとき。
- 重要な変更を完了扱いにする前の独立チェック。

typo・コメントのみ・軽微で可逆な変更など計画の余地が小さい作業では使わない（トークンを消費し利用枠にも計上されるため）。`docs/HUMAN_GATES.md` の `gate:human-required` 領域や Linear 管制塔運用の代替にはしない。
