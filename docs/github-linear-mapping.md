---
title: "GitHub ↔ Linear Mapping — QC_Compass"
version: "0.1-draft"
date: "2026-07-24"
language: "ja-JP"
status: "living"
---

# GitHub ↔ Linear Mapping — QC_Compass

本書は `docs/linear-conventions.md` §12 / §13 DELTA_DOCS の **GitHub ↔ Linear Mapping**（この repo 個別に
保持する対応表データ）である。Linear Issue と GitHub の成果物（PR / commit / branch / Issue ミラー）の
**対応関係の正典**として、双方向に辿れるようにする。

## 位置づけ

- **状態 / 進捗の正典は Linear**（team `Dev` / project **QC Compass / Interactive QC Analysis MVP**）。
  本書は「どの Linear Issue がどの GitHub 成果物に対応するか」の対応表に限る。
- 仕様の正典は `docs/project/requirements.md`（FR / NFR / OD）と `docs/project/technical-spec.md`
  （ADR）、ロードマップ定義は `docs/project/proposal.md`（Linear 上のトークンは S0〜S8）。
- 本書は living document であり、**新しい PR / Issue を作る・マージするたびに §2 の対応表へ追記する**。

## 1. マッピング規約（`AGENTS.md` / `linear-conventions.md` §4・§6）

- **ブランチ命名**: Linear が自動生成する `dolquis/dev-<番号>-<slug>` を基本とする（緊急時のみ
  `feature/<topic>` / `fix/<topic>`。リモートセッションの指定ブランチを使う場合は本表に記録する）。
- **PR 作成**: 必ず Draft PR とし、PR 先は `dolquis/QC_Compass` / base `main`。`main` へ直接 push しない。
- **PR ↔ Issue**: PR 本文に対応 Linear 課題 `DEV-<番号>` を記載する。GitHub Issue ミラーがある場合のみ
  `Fixes #<N>`（完了）/ `Refs #<N>`（参照）を併記する。**`gate:human-required` / 検証メモ待ちの Issue では
  `Fixes #` を使わず `Refs #<N>` 等の非クローズ参照にする**（`linear-conventions.md` §7.1.3）。
- **状態遷移**: ブランチ作成・着手で In Progress、Draft PR 提出で In Review。**PR マージは In Review までで
  止め（自動 Done にしない）**、Done は検証メモ記載後に Claude / 人間が明示遷移する。
- **GitHub Issue ミラー**: 外部可視性が必要なときだけ作成し、Linear 側に `Migrated` ラベル＋GitHub link を
  付けて**双方向リンク**にする。現状ミラーは未作成（必要時に追加）。

## 2. 対応表

> 新しい PR / Issue を作る・マージするたびに追記する。`—` は未着手 / 未割当。

### 2.1 S0 Project Bootstrap

| Linear | 種別 | GitHub（PR / commit） | ブランチ | 状態 |
|---|---|---|---|---|
| DEV-620 | tracking | S0 Bootstrap の親（子 PR に集約） | — | In Progress |
| DEV-622 | implementation | Bootstrap Draft PR（本 PR） | `claude/qc-compass-setup-plan-a1zh60` | In Review |
| DEV-621 | review（recurring audit） | — | — | Backlog |
| DEV-625 | Human Gate（基礎資料同梱の内容確認） | PR #1 に同梱 commit（`Refs` のみ。auto-close 禁止） | `claude/qc-compass-setup-plan-a1zh60` | Done（2026-07-24 オーナー提供・確認） |
| DEV-626 | Human Gate（Linear 連携・ビュー・ブランチ保護） | —（`Refs` のみ。auto-close 禁止） | — | Todo |

> 注: DEV-622 はセッション指定ブランチ `claude/qc-compass-setup-plan-a1zh60` を使用
> （Linear 自動命名 `dolquis/dev-622-*` の例外として記録）。

### 2.2 S0 縦切り（教材「平均と中央値」E2E）

| Linear | 種別 | GitHub（PR） | ブランチ | 状態 |
|---|---|---|---|---|
| DEV-623 | review（設計 spec） | —（DEV-620 に blocked） | — | Todo |
| DEV-624 | implementation（codex 候補） | —（DEV-623 に blocked） | — | Backlog |

### 2.3 S0 タスク分解（設計文書）

| Linear | 種別 | GitHub（PR） | ブランチ | 状態 |
|---|---|---|---|---|
| 未起票（DEV-620 配下の設計作業） | review（設計） | PR #2 `docs/design/task-breakdown.md` | `claude/project-task-organization-0qo1qj` | — |

> 注: PR #2 はセッション指定ブランチ `claude/project-task-organization-0qo1qj` を使用
> （Linear 自動命名 `dolquis/dev-<番号>-*` の例外として記録）。対応する Linear Issue は未起票で、
> PR #2 本文の Human gate 3 点（PoC-1 ゲート追加の可否、DEV-623 / DEV-624 の分割と起票の可否、
> OD-008 の決定運用）へのオーナー回答後に起票する。
