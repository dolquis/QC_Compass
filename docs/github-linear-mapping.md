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
| DEV-622 | implementation | PR #1 ガバナンス文書・repo 骨組み・CI 一式（merged） | `claude/qc-compass-setup-plan-a1zh60` | Done |
| DEV-621 | review（recurring audit） | — | — | Backlog |
| DEV-625 | Human Gate（基礎資料同梱の内容確認） | PR #1 に同梱 commit `f6bbecc`（`Refs` のみ。auto-close 禁止） | `claude/qc-compass-setup-plan-a1zh60` | Done（2026-07-24 オーナー提供・確認、2026-07-29 に Linear を Done へ遷移） |
| DEV-626 | Human Gate（Linear 連携・ビュー・ブランチ保護） | —（`Refs` のみ。auto-close 禁止） | — | Todo |
| 未起票 | docs（Codex オンボーディング） | PR #9 `AGENTS.md` へ Codex オンボーディング節を追加（merged） | `codex/initial-onboarding` | — |

> 注: DEV-622 はセッション指定ブランチ `claude/qc-compass-setup-plan-a1zh60` を使用
> （Linear 自動命名 `dolquis/dev-622-*` の例外として記録）。
>
> 注: PR #9 は直接依頼による初回オンボーディング文書化のため対応 Linear Issue を持たない
> （PR 本文の Linear 欄に明記）。`.serena/` は `.gitignore` 方針どおり未追跡のまま。

### 2.2 S0 縦切り（教材「平均と中央値」E2E）

| Linear | 種別 | GitHub（PR） | ブランチ | 状態 |
|---|---|---|---|---|
| DEV-629 | tracking | —（子 PR に集約） | — | In Progress |
| DEV-623 | review（S0-D1 データ契約 spec） | PR #5 `docs/design/data-contract.md`（merged） | `claude/linear-issue-dev-623-eh0d27` | Done |
| DEV-645 | review（S0-D2 実行基盤 spec） | PR #6 `docs/design/s0-d2-runtime-foundation-spec.md` + ADR-010（merged） | `claude/dev-645-esu8vv` | Done |
| DEV-646 | review（S0-D3 ゴールデンテスト基盤 spec） | PR #8 `docs/design/s0-d3-golden-test-spec.md` + `tests/golden/` 16 ケース（merged） | `claude/dev-646-dt1j33` | Done |
| DEV-624 | implementation（S0-I1 scaffold。codex 候補） | PR #7 3 パッケージ scaffold と CI 必須ゲート有効化（merged） | `dolquis/dev-624-s0-i1-monorepo-scaffold-ci` | Done |
| DEV-648 | implementation（S0-I2 content-schema。codex 候補） | PR #10 `packages/content-schema` + `scripts/validate-content.mjs`（merged） | `dolquis/dev-648-s0-i2-content-schema-の-zod-スキーマと-validate-contentmjs（codex` | Done |
| DEV-649 | implementation（S0-I3 analysis-core。codex 候補） | PR #12 `packages/analysis-core` + `tests/golden/descriptive.test.ts`（merged） | `dolquis/dev-649-s0-i3-analysis-core-骨格と平均・中央値・標準偏差（codex-候補）` | Done |
| DEV-650 | implementation（S0-I4 serve-local。codex 候補） | PR #11 `scripts/serve-local.mjs` + `scripts/build-desktop.mjs`（merged） | `dolquis/dev-650-s0-i4-serve-localmjs・起動バッチ・builddesktop（codex-候補）` | Done |
| DEV-651 | implementation（S0-I5 UI シェルと教材画面。codex 候補） | PR #14（merged、HG-2 人手承認済み） | `dolquis/dev-651-s0-i5-ui-シェル最小と教材「平均と中央値」画面（codex-候補）` | Done |
| DEV-652 | implementation（S0-I6 E2E と外部通信検査。codex 候補） | PR #21（merged） | `dolquis/dev-652-s0-i6-縦切り-e2e-と外部通信ゼロのビルド時検査（codex-候補）` | Done |
| DEV-647 | Human Gate（S0-H2 PoC-1 実機判定） | —（`Refs` のみ。auto-close 禁止） | — | Done（2026-08-02 実機合格） |
| DEV-672 | implementation（`docs/project/*` の whitespace 整形債務） | PR #38 小修正バッチ（下記注） | `claude/linear-issue-inventory-uaa4l8` | In Review |
| DEV-717 | implementation（起動時の favicon.ico 404。codex 候補） | PR #38 小修正バッチ（下記注） | `claude/linear-issue-inventory-uaa4l8` | In Review |
| DEV-685 | implementation（Node 24・単一 ESLint・pre-commit） | PR #15（merged） | `dolquis/dev-685-開発ツールチェーンを-node-24・単一-eslint・pre-commit-に統一する` | Done |
| DEV-686 | implementation（Dependabot の grouped weekly updates） | PR #16（merged） | `dolquis/dev-686-dependabot-の-npm・github-actions-週次-grouped-updates-を追加する` | Done |
| DEV-687 | implementation（V8 coverage と analysis-core 性能測定） | PR #17（merged） | `dolquis/dev-687-vitest-v8-coverage-と-analysis-core-性能テスト基盤を追加する` | Done |
| DEV-689 | implementation（Dependabot major 更新の TS 7 非互換隔離） | PR #22（merged） | `dolquis/dev-689-dependabot-npm-major-更新の-typescript-7-非互換を隔離する` | Done |
| DEV-690 | implementation（textlint 15 更新と ESLint 10 隔離） | PR #25（merged） | `dolquis/dev-690-eslint-10-を除外して-textlint-15-へ更新する` | Done |
| DEV-691 | implementation（ESLint plugins の ESLint 10 対応待ち） | —（GitHub ミラー無し） | — | Backlog |

> 注: 2026-07-26 に S0 縦切りを 10 Issue へ分割起票した（設計 3 / 実装 6 / 人間検証 1）。
> 分解と依存の正典は `docs/design/task-breakdown.md` 5 章 / 15 章。
> 設計 3 件（DEV-623 / DEV-645 / DEV-646）と実装 6 件
> （DEV-624 / DEV-648 / DEV-649 / DEV-650 / DEV-651 / DEV-652）が完了し、
> 残る縦切りの判定は DEV-647 である。
>
> 注: DEV-645 はセッション指定ブランチ `claude/dev-645-esu8vv` を使用
> （Linear 自動命名 `dolquis/dev-645-*` の例外として記録。`AGENTS.md` §6）。
> 成果物は `docs/design/s0-d2-runtime-foundation-spec.md` と
> `docs/decisions/2026-07-27-adr-hash-url-state.md`（ADR-010）。
>
> 注: DEV-646 もセッション指定ブランチ `claude/dev-646-dt1j33` を使用（同上の例外として記録）。
> 成果物は `docs/design/s0-d3-golden-test-spec.md` と `tests/golden/`（期待値 16 ケース・
> スキーマ・導出スクリプト）。同 PR で `docs/design/data-contract.md` を 0.2-draft へ更新した
> （`STAT-DF-002` の追加、`STAT-N-001` → `STAT-SIZE-001` の改称、`GOLD` ドメインの追加）。
>
> 注: DEV-672（`docs/project/*` の pre-commit whitespace 整形債務）は、DEV-646 のセルフ
> レビュー中に発見しスコープ外として起票した（`AGENTS.md` §6.1.1）。GitHub ミラーは持たない。
>
> 注: PR #38 は 2026-08-04 の Linear 棚卸しセッション（オーナー承認）による小修正バッチで、
> DEV-672 / DEV-712 / DEV-717 の Low 優先度 3 件を 1 Draft PR に束ねた
> （`AGENTS.md` §6「1 Issue = 1 PR」原則の例外として記録）。セッション指定ブランチ
> `claude/linear-issue-inventory-uaa4l8` を使用（Linear 自動命名の例外として記録）。

### 2.3 S0 タスク分解（設計文書）

| Linear | 種別 | GitHub（PR） | ブランチ | 状態 |
|---|---|---|---|---|
| 未起票（DEV-620 配下の設計作業） | review（設計） | PR #2 `docs/design/task-breakdown.md`（merged） | `claude/project-task-organization-0qo1qj` | — |
| 未起票（同上・追補） | review（設計） | PR #3 オーナー判断 3 件の反映（merged） | `claude/project-task-organization-0qo1qj` | — |
| 未起票（同上・追補） | review（設計） | PR #4 S0 の 10 分割起票の反映 | `claude/project-task-organization-0qo1qj` | — |
| 未起票（DEV-621 監査相当） | review（管制塔同期） | PR #13 対応表と 15 章を PR #7〜#12 の実績へ同期（merged） | `claude/project-task-organization-gywaz1` | — |
| 未起票（DEV-692 起票に伴う設計更新） | review（設計） | PR #26 S1 分解の更新（分布可視化の前倒し・最頻値の追加。merged） | `claude/project-task-organization-gywaz1` | — |
| 未起票（DEV-621 監査相当） | review（管制塔同期） | PR #32 対応表を PR #18〜#31 の実績へ同期 | `claude/project-task-organization-gywaz1` | — |
| 未起票（DEV-693 / DEV-695 のオーナー承認反映） | review（設計） | PR #35 OD-008 / OD-009 の条件付き承認を正典へ反映 | `claude/od-008-009-review-f14rmo` | — |

> 注: PR #2 / #3 / #4 はセッション指定ブランチ `claude/project-task-organization-0qo1qj` を使用
> （Linear 自動命名 `dolquis/dev-<番号>-*` の例外として記録）。PR #2 本文の Human gate 3 点は
> 2026-07-26 にオーナー回答済み（PoC-1 のゲート追加は不要、分割と起票は実施、OD-008 は AI 決定案＋承認）。
>
> 注: PR #35 は OD-008（S1-D1 8 章）と OD-009（S1-D3 3 章）のオーナー条件付き承認
> （2026-08-02）を、両 spec の承認欄・条件反映と正典 3 文書（`requirements.md` 17 章、
> `task-breakdown.md` 16 章、`data-contract.md` 4.6 / 11 章）へ反映した docs 専用 PR である。
> 実装（DEV-698 / DEV-702）へ束ねず先行させたのは、DEV-698 が DEV-697（人間ゲート）に
> blocked であり、束ねると未決事項の消化がその間滞留するためである（各 spec 8.8 / 3.9）。
> 承認欄の参照が `task-breakdown.md` 16 章と本書で 3.8 になっていた誤りも、あわせて 3.9 へ訂正した。

### 2.4 S1 落とし穴ラボと Excel 工房

| Linear | 種別 | GitHub（PR） | ブランチ | 状態 |
|---|---|---|---|---|
| DEV-692 | tracking | —（子 PR に集約） | — | In Progress |
| DEV-693 | review（S1-D1 記述統計 API 拡張 spec） | PR #27 `docs/design/s1-d1-descriptive-api-spec.md`（merged） | `claude/dev-693-hnezf3` | Done |
| DEV-694 | review（S1-D2 教材テンプレート spec） | PR #28 `docs/design/s1-d2-lesson-template-spec.md`（merged） | `dolquis/dev-694-s1-d2-教材テンプレート-spec-10-ブロック構成の-interactivelesson-型と` | Done |
| DEV-695 | review（S1-D3 Excel 工房データモデル spec） | PR #31 `docs/design/s1-d3-excel-workshop-spec.md`（merged） | `claude/dev-695-efc13v` | Done |
| DEV-696 | review（S1-D4 分布可視化 spec） | PR #29 `docs/design/s1-d4-distribution-chart-spec.md`（merged） | `claude/s1-d4-distribution-visualization-ii2x5j` | In Review |
| DEV-697 | Human Gate（S1-H1 Excel 実機での期待値採取） | —（`Refs` のみ。auto-close 禁止） | — | Backlog |
| DEV-698 | implementation（S1-I1 記述統計コアの拡張。codex 候補） | —（DEV-697 に blocked） | — | Backlog |
| DEV-699 | implementation（S1-I2 落とし穴ラボ共通機構。codex 候補） | PR #30 `apps/web` の落とし穴ラボ共通機構（merged） | `dolquis/dev-699-s1-i2-落とし穴ラボの共通機構-外れ値操作・標本数変更・分布切替・結論反転の通知（codex-候補）` | Done |
| DEV-700 | implementation（S1-I5 分布可視化基盤。codex 候補） | —（DEV-696 / DEV-698 に blocked） | — | Backlog |
| DEV-701 | implementation（S1-I3 教材 4 本。codex 候補） | —（DEV-698 / DEV-700 に blocked） | — | Backlog |
| DEV-702 | implementation（S1-I4 Excel 工房 最小。codex 候補） | — | — | In Progress |
| DEV-703 | Human Gate（S1-H2 教材と Excel 工房のレビュー。HG-2） | —（`Refs` のみ。auto-close 禁止） | — | Backlog |

> 注: S1 は 2026-07-30 に 12 Issue へ起票した（tracking 1 / 設計 4 / 実装 5 / 人間検証 2）。
> 分解と依存の正典は `docs/design/task-breakdown.md` 6 章 / 15 章。
> 設計 4 件（DEV-693〜696）と実装 1 件（DEV-699）が完了し、DEV-702 が進行中である。
> 残るクリティカルパスは DEV-697（人間）→ DEV-698 → DEV-700 → DEV-701 → DEV-703（人間）。
>
> 注: DEV-693 はセッション指定ブランチ `claude/dev-693-hnezf3` を使用
> （Linear 自動命名 `dolquis/dev-693-*` の例外として記録。`AGENTS.md` §6）。
> 成果物は `docs/design/s1-d1-descriptive-api-spec.md`。同 PR で
> `docs/design/data-contract.md`、`docs/project/technical-spec.md`（版 1.4）、
> `docs/project/requirements.md` の OD-008 行、`docs/design/task-breakdown.md` 16 章へ
> 参照を追記した。OD-008 は 2026-08-02 にオーナーが条件付き承認し、同 spec 8.8 の承認欄へ
> 記入して消化した（反映は PR #35）。
>
> 注: DEV-694 は Linear 自動命名のブランチを使用。成果物は
> `docs/design/s1-d2-lesson-template-spec.md`。同 PR で `docs/design/data-contract.md`
> （4.4 / 4.6 / 4.9 / 5.2）と `docs/project/technical-spec.md` 11.3 へ参照と差分を反映した。
>
> 注: DEV-695 はセッション指定ブランチ `claude/dev-695-efc13v` を使用
> （Linear 自動命名 `dolquis/dev-695-*` の例外として記録。`AGENTS.md` §6）。成果物は
> `docs/design/s1-d3-excel-workshop-spec.md`。同 PR で `docs/design/data-contract.md`
> （4.2 / 4.3 / 4.5 / 5.2 / 11 章）、`docs/project/technical-spec.md`（版 1.7。6.3 / 7.5）、
> `docs/project/requirements.md` の OD-009 行、`docs/design/task-breakdown.md`（15 章 / 16 章）
> へ参照と差分を反映した。OD-009 は 2026-08-02 にオーナーが条件付き承認し、同 spec 3.9 の
> 承認欄へ記入して消化した（反映は PR #35）。
> Excel の機能の有無は一次情報を確認できたセルだけを確定させ、残りは `unverified` として
> S1-H1（DEV-697）の採取項目へ送っている（同 spec 3.5、13.2）。
>
> 注: DEV-696 はセッション指定ブランチ `claude/s1-d4-distribution-visualization-ii2x5j`
> を使用（Linear 自動命名の例外として記録。`AGENTS.md` §6）。成果物は
> `docs/design/s1-d4-distribution-chart-spec.md`。同 PR で
> `docs/design/data-contract.md`（4.4 / 4.6 / 5.2 / 7.2 / 7.3 / 9.3）、
> `docs/design/s1-d1-descriptive-api-spec.md`（9.1 / 9.3 / 10.1）、
> `docs/project/technical-spec.md`（版 1.6。3.1 / 11.1 / 11.5 / 18.1 / 18.2）、
> `docs/design/task-breakdown.md`（7 章 / 15 章）へ参照と差分を反映した。
> ECharts のバンドルサイズは見積もりではなく、`apps/web` へ一時的に追加して実測している
> （同 spec 3.5）。

### 2.5 依存更新（Dependabot）と S1 中に発見した問題

Dependabot の自動 PR は Linear へ起票しない。ただし CI やツールチェーンへ影響したものは、
影響を受けた Issue から辿れるよう本表に記録する。

| Linear | 種別 | GitHub（PR） | ブランチ | 状態 |
|---|---|---|---|---|
| 未起票 | deps（GitHub Actions major 4 件） | PR #18（merged） | `dependabot/github_actions/github-actions-major-1ff3eb4731` | — |
| 未起票 | deps（jsdom 30.0.0 → 30.0.1） | PR #19（merged） | `dependabot/npm_and_yarn/npm-minor-patch-ef6538049f` | — |
| 未起票 | deps（`actions/upload-artifact` 6 → 7） | PR #23（merged） | `dependabot/github_actions/github-actions-major-674967a53d` | — |
| 未起票 | deps（npm-major 3 件） | PR #24（**未マージでクローズ**） | `dependabot/npm_and_yarn/npm-major-c993d3fe8f` | — |
| DEV-711 | implementation（`lessonDatasetValues` が CSV の空セルを 0 として取り込む） | PR #33（merged） | — | Done |
| DEV-712 | implementation（ESLint が `tmp/worktrees` 配下の生成物まで走査する） | PR #38 小修正バッチ（§2.2 の注を参照） | `claude/linear-issue-inventory-uaa4l8` | In Review |

> 注: PR #24 は TypeScript 7 非互換のためマージせずクローズし、DEV-689（PR #22）で
> Dependabot 側の major 更新を隔離した。ESLint plugins の対応待ちは DEV-691 で追跡している。
>
> 注: DEV-711 / DEV-712 は S1 の実装・レビュー中に発見しスコープ外として起票した
> （`AGENTS.md` §6.1.1）。DEV-711 は空セルを 0 と解釈する取り込みの不具合であり、
> 統計値が変わるため教材の数値に影響する。
