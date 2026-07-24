---
title: "Human Gates — QC Compass"
version: "0.1-draft"
date: "2026-07-24"
language: "ja-JP"
status: "living"
---

# Human Gates — QC Compass（人間判断ゲート）

本書は、AI エージェント（Claude / Codex）が**単独で確定させてはならない**判断領域を列挙する。
ここに挙げた領域は、AI は論点整理・選択肢提示・リスク整理までを行い、**最終判断は人間
（オーナー）が行う**。運用は Linear の `gate:human-required` ラベルと Design / Gate Split
（`docs/linear-conventions.md` §7.1）に従う。

## 1. Required Human Gates（一覧）

| # | ゲート | 対応 | 現状 |
|---|---|---|---|
| HG-1 | OSS ライセンスの正式決定 | LICENSE 配置 | PLACEHOLDER・未確定 |
| HG-2 | コンテンツの統計的正しさ・トーン適合の最終レビューと公開承認 | OD-011 / 要件 8.5 / トーン方針書 16 章 | 当面は開発者本人が担当 |
| HG-3 | 基礎資料など職場由来情報の repo 取り込み判断 | `docs/project/reference/` | 初回資料は確認・同梱済み（2026-07-24）。以後の追加は都度確認 |
| HG-4 | iOS 実機検証（Safari / Edge、iPhone SE 第3世代・16 Pro） | OD-003 / OD-004、PoC-5 | S7 開始時 |
| HG-5 | 社内配布方式の検証（未署名 EXE 可否等）と社内提案の実施判断 | OD-002、PoC-6 | S8 着手前 |
| HG-6 | 静的ホスティング公開の実施判断・サービス選定 | OD-012 | 将来構想 |
| HG-7 | Codex 実行許可（assign / delegate / mention） | `linear-conventions.md` §2.1 | standing gate |

## 2. なぜ人間判断か

QC Compass は品質分析の学習・判断支援ツールであり、**誤った統計解釈や不適切な断定を
公開すると、現場の実務判断を誤らせる**。また、基礎資料や教材事例は職場由来の情報を含み
うるため、公開範囲・ライセンス・配布方式は権利とセキュリティに直結する。これらは技術的
正しさだけでは決められず、プロジェクトオーナーの意思決定を要する。

## 3. ゲート詳細

### HG-1 OSS ライセンスの正式決定

`LICENSE` は現在 PLACEHOLDER。公開（ホスティング配置・社内配布）前にオーナーがライセンスを
正式決定し、決定内容を `docs/decisions/` にログ化する。AI は候補比較・依存ライブラリの
ライセンス整合（SBOM）の整理までにとどめる。

### HG-2 コンテンツの統計的正しさ・トーン適合の最終レビュー

教材・百科・UI テキストの公開前レビューは人間が行う（レビューチェックリストの正は
トーン方針書 16 章）。AI は原稿作成・自動検査（`pnpm validate:content`）までを担い、
「統計的に正しいか」「誤用リスクの説明が十分か」「ネタ濃度・表現が適切か」の最終判断を
確定させない。レビュー体制の確立は OD-011（S8 までに）。

### HG-3 職場由来情報の repo 取り込み

基礎資料「QC手法・Excel分析手段まとめ」は、オーナーの同梱判断・提供（2026-07-24）を経て
`docs/project/reference/qc-excel-analysis-methods.md` に同梱済み（Linear DEV-625）。原文の
まま保全し、AI は改訂しない。以後も職場由来の事例・データを取り込む場合は、職場固有情報・
機密情報（実在の部署名・製品名・実データ等）が含まれていないことの人間確認を経る。社内
固有データは初期配布物へ含めない（企画書 18 章）。

### HG-4 iOS 実機検証

単一 HTML 携帯版 / ホスティング経由の受入可否（要件 12.2 の技術検証合格条件）は、AI
セッションでは生み出せないため人間が実機（iPhone SE 第3世代を基準、16 Pro でも確認）で
検証し、計測値を Linear の検証メモと `docs/decisions/` に記録する。

### HG-5 社内配布方式・社内提案

職場 PC での未署名 EXE 起動可否・ブラウザポリシー（OD-002、PoC-6）は人間が職場環境で
検証する。会社への提案・社内展開の実施判断もオーナーが行う。AI は配布経路の比較整理と
ADR 下書きまで。

### HG-6 静的ホスティング公開

公開の実施判断・サービス選定（OD-012）・公開範囲は人間が決定する。公開前に HG-1
（ライセンス）と HG-2（コンテンツレビュー）の完了を前提とする。

### HG-7 Codex 実行許可

`agent:codex-*` は候補（ルーティング）ラベルにすぎない。Codex Cloud の起動（assign /
delegate / mention）は人間 lead の明示許可コメント後にのみ行う。Claude / エージェントは
mention トークンを再生産しない（`docs/linear-conventions.md` §2.1）。

## 4. エージェントのルール

- 上記領域では**断定しない**。選択肢・トレードオフ・リスクを提示し、判断を人間に委ねる。
- Human Gate に該当する作業は Linear で `gate:human-required` を付け、設計 Issue とは分離する
  （§7.1）。PR 本文の「Human gate」欄と Agent run report に該当を明記する。
- 人間ゲート Issue は closing キーワード（`Fixes #`）で自動クローズさせない（`Refs #` を使う。
  §7.1.3）。

## 5. レビュー用プロンプト

> この変更は `docs/HUMAN_GATES.md` の HG-1〜HG-7 のいずれかに触れるか？ 触れる場合、AI が
> 断定していないか、`gate:human-required` で人間確認に回っているか、PR の「Human gate」欄に
> 記載があるかを確認する。
