---
title: "GitHub ↔ Linear Mapping — QC_Compass"
version: "0.2-draft"
date: "2026-08-08"
language: "ja-JP"
status: "rules"
---

# GitHub ↔ Linear Mapping — QC_Compass

本書は `docs/linear-conventions.md` §12 / §13 DELTA_DOCS の **GitHub ↔ Linear Mapping** である。

0.2-draft で、本書への**動的状態（Issue 状態・PR のマージ状態・Issue / PR 一覧）の手動転記を廃止**した
（`docs/linear-conventions.md` §13「管制塔改善パイロット」規則 7）。人間が更新するライブ台帳は
必ず実態とずれ、同期専用 PR（旧 PR #13 / #32）を再発させるためである。本書が持つのは次の 2 つに限る。

- **マッピング規約**（不変のルール）
- **規約の例外の記録**（セッション指定ブランチ、Linear Issue を持たない PR など）

## 位置づけ

- **状態 / 進捗の正典は Linear**（team `Dev` / project **QC Compass / Interactive QC Analysis MVP**）。
  Issue ↔ PR の対応は、Linear 側の attachment（PR リンク）と PR 本文の `DEV-<番号>` 記載から
  双方向に辿る。本書へ Issue 一覧・PR 一覧・状態列を転記しない。
- 仕様の正典は `docs/project/requirements.md`（FR / NFR / OD）と `docs/project/technical-spec.md`
  （ADR）、ロードマップ定義は `docs/project/proposal.md`（Linear 上のトークンは S0〜S8）。
- 対応表のスナップショットが必要になった場合は、Linear / GitHub API からの**生成物**として出力する
  （監査 CLI 導入後。生成物を手編集しない）。

## 1. マッピング規約（`AGENTS.md` / `linear-conventions.md` §4・§6）

- **ブランチ命名**: Linear が自動生成する `dolquis/dev-<番号>-<slug>` を基本とする（緊急時のみ
  `feature/<topic>` / `fix/<topic>`。リモートセッションの指定ブランチを使う場合は §2.1 に記録する）。
- **PR 作成**: 必ず Draft PR とし、PR 先は `dolquis/QC_Compass` / base `main`。`main` へ直接 push しない。
- **PR ↔ Issue**: PR 本文に対応 Linear 課題 `DEV-<番号>` を記載する。GitHub Issue ミラーがある場合のみ
  `Fixes #<N>`（完了）/ `Refs #<N>`（参照）を併記する。**`gate:human-required` / 検証メモ待ちの Issue では
  `Fixes #` を使わず `Refs #<N>` 等の非クローズ参照にする**（`linear-conventions.md` §7.1.3）。
- **状態遷移**: ブランチ作成・着手で In Progress、Draft PR 提出で In Review。**PR マージで Merged へ
  （自動 Done にしない。Merged 状態が未整備の間は In Review で代用）**、Done は検証メモ記載後に
  Claude / 人間が明示遷移する。
- **GitHub Issue ミラー**: 外部可視性が必要なときだけ作成し、Linear 側に `Migrated` ラベル＋GitHub link を
  付けて**双方向リンク**にする。現状ミラーは未作成（必要時に追加）。
- **Linear Issue を持たない PR**（maintenance exception。§13 パイロット規則 8）: Dependabot 自動 PR /
  軽微な CI・docs 保守 / 緊急対応 / ユーザー明示の単発保守に限り許可する。PR 本文に区分・理由・
  製品挙動への影響・後追い起票の要否を記録し、製品挙動・仕様・Human Gate に影響する場合は
  後追いで Linear へ起票する。

## 2. 例外の記録

規約どおりでない対応**だけ**を記録する。規約どおりの対応（Linear 自動命名ブランチ + `DEV-<番号>` 記載
PR）は記録しない。

### 2.1 セッション指定ブランチ（Linear 自動命名の例外。`AGENTS.md` §6）

| Linear | ブランチ | PR |
|---|---|---|
| DEV-622 | `claude/qc-compass-setup-plan-a1zh60` | #1 |
| DEV-645 | `claude/dev-645-esu8vv` | #6 |
| DEV-646 | `claude/dev-646-dt1j33` | #8 |
| DEV-693 | `claude/dev-693-hnezf3` | #27 |
| DEV-695 | `claude/dev-695-efc13v` | #31 |
| DEV-696 | `claude/s1-d4-distribution-visualization-ii2x5j` | #29 |
| DEV-672 / DEV-712 / DEV-717 | `claude/linear-issue-inventory-uaa4l8` | #38 |
| （設計・監査系。§2.2 参照） | `claude/project-task-organization-0qo1qj` / `claude/project-task-organization-gywaz1` / `claude/od-008-009-review-f14rmo` | #2 #3 #4 #13 #26 #32 #35 |

> 注: PR #38 は 2026-08-04 の Linear 棚卸しセッション（オーナー承認）による小修正バッチで、
> DEV-672 / DEV-712 / DEV-717 の Low 優先度 3 件を 1 Draft PR に束ねた
> （`AGENTS.md` §6「1 Issue = 1 PR」原則の例外として記録）。

### 2.2 Linear Issue を持たない PR

| PR | 区分 | 記録 |
|---|---|---|
| #9 | ユーザー明示の単発保守 | `AGENTS.md` への Codex オンボーディング節追加（PR 本文の Linear 欄に明記） |
| #2 / #3 / #4 | 設計文書（DEV-620 配下の設計作業） | `docs/design/task-breakdown.md` の作成・オーナー判断反映・S0 分割起票の反映 |
| #13 / #32 | 対応表同期（DEV-621 監査相当） | **0.2-draft で廃止した運用**。以後この種の同期専用 PR は発生させない |
| #26 | DEV-692 起票に伴う設計更新 | S1 分解の更新（分布可視化の前倒し・最頻値の追加） |
| #35 | OD-008 / OD-009 のオーナー条件付き承認（2026-08-02）の正典反映 | docs 専用 PR。実装（DEV-698 / DEV-702)へ束ねず先行させた（DEV-698 が DEV-697 に blocked のため） |
| Dependabot 自動 PR（#18 #19 #23 #24 ほか） | dependabot | 起票しない。CI・ツールチェーンへ影響した場合のみ影響 Issue から参照する |

### 2.3 その他の例外

- **PR #24**（npm major 3 件）は TypeScript 7 非互換のため**未マージでクローズ**。Dependabot 側の
  major 更新は DEV-689（PR #22）で隔離し、ESLint plugins の対応待ちは DEV-691 で追跡している。
- **Human Gate Issue**（DEV-625 / DEV-626 / DEV-647 / DEV-697 / DEV-703）は GitHub 側から
  auto-close させない（`Fixes #` 禁止、`Refs` のみ。`linear-conventions.md` §7.1.3）。
- **DEV-622 の基礎資料同梱**は PR #1 の commit `f6bbecc`（DEV-625 の確認対象）として記録する。
