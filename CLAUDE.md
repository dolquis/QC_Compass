@AGENTS.md

# CLAUDE.md — Claude Code 固有事項

このファイルは Claude Code 固有事項だけを持つ。`AGENTS.md` の再読と要約の再掲をしない。

repo 固有のセルフレビュー項目と検証コマンドは `AGENTS.md` の「検証とセルフレビュー」を正典とし、共通手順は `pre-pr-self-review` に置く。`dolquis/agent-ops` からベンダリングした共有 Skill の本文・`references/` は、この repo で直接編集しない。

## 役割分担

Claude Code は設計・リサーチ・タスク管理・レビューを担当する（`agent:claude-design` / `agent:claude-review`）。実装の主担当は Codex（`agent:codex-impl` / `agent:codex-pr-review`）、意思決定とレビューゲートは人間（オーナー）が担う。Codex への assign / delegate / mention は、人間 lead の明示許可なしに行わない。

## 日本語文書

日本語の README、設計書、ADR、仕様書、解説の本格的な作成・推敲では `japanese-doc-workflow` を入口にする。短いコメント、コミットメッセージ、コードだけの変更には使わない。教材原稿は `docs/project/tone-humor-policy.md` を優先する。

## ターンの終わり方

ターンを終える前に最後の段落を読み返す。計画、質問、次の手順、「次に〜する」で終わっているなら、その作業を今ツールで実行する。可逆で依頼から導かれる操作は許可を求めず進め、破壊的な操作、依頼範囲の変更、`AGENTS.md` が確認を求める操作では止まる。一部が塞がったら残りを仕上げ、外したものと理由を書く。ユーザーが問題を述べ質問している段階では、成果物は評価であって修正ではない。

長いツール連鎖では着手時に 1 行、作業中に短い進捗、最後に単独で読める要約を置く。小さな変更はファイル全体の書き換えではなく該当箇所の編集にする。テストは依頼が求めるか repo が同種の変更で持つ場合にだけ commit し、隣接テストと同規模に収める。

## Advisor（Fable）

複数段階の作業の計画レビュー、`packages/analysis-core` の数値計算アルゴリズム（回帰の QR / SVD、Welford 法、Excel 互換定義など）や責務境界に触れる設計、コンテンツスキーマ・品質ゲートの確定前、繰り返すゴールデンテスト失敗、重要変更の完了前レビューでは、利用可能なら Fable Advisor に相談する。助言は批判的に検討し、最終判断は自分で行う。メインモデルが Fable のときは、上位への相談ではなく同格モデルの独立チェックとして扱う。

typo や軽微で可逆な変更では使わず、`docs/HUMAN_GATES.md` の領域や Linear 運用の代替にしない。未設定の環境では本節を無視してよい。
