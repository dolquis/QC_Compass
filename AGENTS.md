# AGENTS.md — QC Compass エージェント規約

原則として日本語で回答する。本ファイルは、このリポジトリで常時適用する最小の共通契約である。詳細は作業に必要な正典の該当 ID・節だけを読む。

## 1. プロジェクトと正典

QC Compass は、品質管理・Excel 分析の疑問を起点に指標・グラフ・Excel 関数・分析手法を学べる完全ローカル動作の Web アプリである。React + TypeScript + Vite + pnpm workspace で、`apps/web`（UI・Worker・検索）、`packages/analysis-core`（統計・QC 計算。React / DOM 非依存）、`packages/content-schema`（Zod スキーマ）、`content/` から成る（ADR-003 / 007 / 009）。

| 対象 | 正典 |
|---|---|
| 機能・非機能要件（FR / NFR）、受入条件、未決事項（OD） | `docs/project/requirements.md` |
| 技術構成、ADR、リポジトリ構成、PoC 計画 | `docs/project/technical-spec.md` |
| 企画、サイト構成、ロードマップ定義 | `docs/project/proposal.md` |
| コンテンツのトーン・ユーモア規範、レビューチェックリスト | `docs/project/tone-humor-policy.md` |
| 設計 spec、タスク分解 | `docs/design/` |
| 状態・進捗・優先度・担当・計画 | Linear の QC Compass / Interactive QC Analysis MVP |
| Linear 運用、ステージ S0〜S8 の定義（§13 Project Delta） | `docs/linear-conventions.md` |
| Linear ↔ GitHub 対応 | `docs/github-linear-mapping.md` |
| 意思決定ログ（ADR 追加分） | `docs/decisions/` |
| 人間判断ゲート HG-1〜HG-7 | `docs/HUMAN_GATES.md` |
| ビルド・検証コマンド、pre-commit | `README.md`、`package.json`、`.github/workflows/` |

矛盾時は受入条件について `docs/project/requirements.md` を優先する。進捗を repo 文書へ複製しない。

## 2. 作業開始と変更方針

- 進捗や PR の確認前は `git fetch origin` で更新し、作業ブランチを切り替えずに `origin/main` との差を確認する。
- 対象 Issue に受入条件と設計判断がなければ確認を取り、推測で schema、閾値、統計定義を確定しない。
- 最小差分を基本とし、無関係なリファクタリング、大規模自動生成、整形、rename を混ぜない。大きな設計変更は着手前に確認する。

## 3. 条件付きで読む資料

全資料を一律に全文読込しない。`docs/project/*` は大きいので、Issue が示す要件 ID、ADR 番号、章番号を `rg` で特定し、必要な節を前後の文脈とともに読む。

| 作業 | 読むもの |
|---|---|
| 通常の実装・修正 | Issue が示す FR / NFR / ADR の節、対応する `docs/design/` spec、関連実装・テスト |
| 統計・QC 計算（`packages/analysis-core`） | 技術仕様書 6.2 / 24.1、`docs/design/s0-d3-golden-test-spec.md`、`tests/golden/README.md` |
| 教材・百科・UI テキストの原稿 | `docs/project/tone-humor-policy.md` の該当章と 16 章のチェックリスト、`content/README.md` |
| コンテンツスキーマ・品質ゲート | `packages/content-schema`、技術仕様書 7.5、`docs/design/data-contract.md` |
| 配布・ローカル起動・CSP | `docs/design/s0-d2-runtime-foundation-spec.md`、`scripts/README.md` |
| Linear / PR 状態変更、起票、ラベル | `docs/linear-conventions.md` の該当節と §13 Project Delta、既存 Issue / PR の最新状態 |
| 安全・品質・ライセンス | 関連要件と `docs/HUMAN_GATES.md` の該当 HG |
| 日本語の本格的な文書作業 | `japanese-doc-workflow`。短いコメントやコミット文には使わない |
| docs の作業 | `docs/AGENTS.md`、対象文書、`prh.yml`、docs lint（手順は `doc-governance`） |
| MCP 定義の追加 | `.mcp.json` と `.codex/config.toml`（Bootstrap 段階では同梱しない。追加時は両方を同時に作る） |

## 4. 調査・実装ツール

- 単一ファイルや単純検索は Read / Edit / `rg` を使う。構造・呼び出し関係・影響範囲が不明で `.codegraph/` と CodeGraph が使えるなら先に使い、結果は実ファイルとテストで確認する。
- Serena が利用可能なら symbol の宣言、参照元、診断、rename に使う。開始前に project / languages を確認する。
- Context-Mode が利用可能なら長いログ、diff、CI 出力の整理に使う。要約だけで完了判断しない。
- `analysis-core` の公開 API、コンテンツスキーマ、CSP や配布構成の影響確認では、利用可能な構造解析を使い、無ければ `rg`、実ファイル、関連テスト、文書で確認する。
- GitHub connector が利用可能なら優先し、使えない場合は `gh` を使う。Linear は repo 同梱の MCP に含めず、利用可能なコネクタか Web UI で扱う。

## 5. 実装上の不変条件

- 外部通信ゼロ。CDN、外部フォント、外部 API、アクセス解析を使うコードを追加しない（FR-COM-003、技術仕様書 17.3 / 19.3）。`pnpm check:external-urls` と E2E が検査する。
- 依存方向は `apps/web` → `packages/content-schema` → `packages/analysis-core`。統計・QC 計算は `packages/analysis-core` に置き、UI は統計式を直接実装しない（ADR-003、技術仕様書 6.2）。
- `dangerouslySetInnerHTML` を原則使わず、教材データからの任意コード実行（ランタイム MDX 評価など）をしない（技術仕様書 7.1 / 19.2）。
- 統計計算はゴールデンテストを唯一の防衛線とする（技術仕様書 24.1）。実装前に出所と許容誤差を記録した期待値を `tests/golden/` に用意し、受入条件は「このテストを通すこと」で渡す。Excel 互換定義と一般統計定義は区別する（ADR-006）。
- 分析結果で正式な品質判定を自動確定しない（要件 3.4）。単独指標で結論を断定する表現を書かない。
- 業務由来の実データ・機密情報をコミットしない。サンプルデータは自作または出所明記とする。CSV 数式インジェクションに注意する。
- 教材・百科・UI テキストの原稿は `docs/project/tone-humor-policy.md` を正典とし、正確な説明を先に作る。公開前に人間レビュー（HG-2）と `pnpm validate:content` を通す。使用可能な架空組織と `humorLevel` の上限は同方針書に従う。
- 要件、技術構成、ADR、企画、トーン方針が変わる実装では、`docs/project/*` の該当箇所と改訂履歴表を同じ PR で同期し、新しい技術判断は `docs/decisions/` に残す。要件・スコープ・方針そのものの変更は人間確認を経る。README に進捗や TODO を置かない。
- repo docs は定義だけを持ち、状態を持たない。見出しで進捗・完了を主張せず、状態語（語彙は `python3 scripts/docs-lint.py --print-words`）を地の文へ書かず、行番号や実測件数をコード参照に書かない。進捗表・課題一覧を README、`docs/`、Issue、PR 本文に作らない。トラッカーは Linear だけである。
- MCP を追加するときは secret を設定ファイルへ直書きせず `${ENV_VAR}` 経由で渡し、`.mcp.json` と `.codex/config.toml` の両方を更新する。

## 6. 検証とセルフレビュー

- 最小ゲートは `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm validate:content`、`pnpm test:numerical`。Markdown 変更では `pnpm lint:docs` も実行する。全コマンドと CI の対応は `README.md`「開発セットアップ」にある。CI 必須ゲートを変えるときは README と `.github/workflows/ci.yml` を同じ PR で更新する。
- `README.md`、`AGENTS.md`、`CLAUDE.md`、`docs/` を変更したら `python3 scripts/docs-lint.py --baseline .docs-lint-baseline.json` と `python3 scripts/check_agent_instruction_size.py` を実行し、ベースラインからの増加と予算超過がないことを確認する。
- repo 内ファイルを変更したら、最終報告前と stage、commit、push、PR 更新前に `pre-pr-self-review` を使う。利用できない環境では、`origin/main` との全差分と未追跡ファイル、secret や生成物の混入、編集境界、P1 / P2（統計的に誤った計算や断定表現を含む）、文書同期、検証結果を確認する。
- 変更起因の問題は修正して関連検証を再実行する。無関係な既存問題は勝手に直さず報告する。ツール未導入で再現できない検証は PR 本文に明記し、CI の結果で確認する。
- ツール診断や CI 成功を、コンテンツの統計的正しさの人間レビュー、iOS 実機検証、社内配布確認など Human Gate の証拠に置き換えない。

## 7. Linear・ブランチ・PR

- 実装は Linear Issue 起点とし、原則 `dolquis/dev-<番号>-<slug>`、1 Issue = 1 branch = 1 Draft PR とする。例外は `docs/github-linear-mapping.md` に記録する。
- `main` へ直接 push / force push しない。PR は `dolquis/QC_Compass` の `main` 向けとし、base / head / compare 範囲と同一 head の既存 PR を確認する。
- 新規 PR は Draft で作成し、`create-draft-pr` が利用可能なら使う。既存 Ready PR を Draft に戻さない。通常のマージ方法はノーマルマージとする。Dependabot の依存更新 PR は Linear Issue と Draft の運用例外とし、人間が差分と CI を確認してからマージする。auto-merge は使用しない。
- PR 本文はテンプレートに従い、目的、理由、関連要件 ID / ADR、参照した正典、検証、Linear Issue、Documentation impact、Human Gate を記載する。GitHub ミラーがある場合のみ `Fixes #N` / `Refs #N` を併記し、人間ゲートや検証メモ待ちには `Fixes` を使わない。
- Draft PR 作成で Linear を In Review、マージで Merged とし、検証メモを残してから Done へ明示遷移する。人間ゲート課題は Todo で待機させる。状態・ラベル・週次監査の規約は必要時に `docs/linear-conventions.md` の該当節を読む。
- セッション内で直さない問題は Linear の QC Compass / Interactive QC Analysis MVP に起票する。ラベルは `repo:QC_Compass`、`area:qc-*`（docs は `area:docs`）、`agent:*` または `gate:human-required`、`kind:*`、`type:*` を付け、本文は要約と正典へのリンクに留める。
- `agent:codex-*` は候補ラベルであり、Codex Cloud の assign / delegate / mention には人間 lead の明示許可が要る（`docs/linear-conventions.md` §2.1、HG-7）。

## 8. Human Gate と編集禁止対象

- OSS ライセンス（HG-1）、コンテンツの統計的正しさ・トーン適合の最終レビュー（HG-2）、職場由来情報の取り込み（HG-3）、iOS 実機検証（HG-4）、社内配布（HG-5）、ホスティング公開（HG-6）、Codex 実行許可（HG-7）は `docs/HUMAN_GATES.md` の領域であり、AI 単独で確定しない。論点・選択肢・リスクまで整理し、`gate:human-required` で人間へ引き渡す。Human Gate の存在は PR 本文と Agent run report に明記する。
- `docs/linear-conventions.md` の共有コア（§1〜§12）、`scripts/docs-lint.py`、`scripts/check_agent_instruction_size.py` とそのテスト、`.claude/hooks/post-edit-docs-lint.py`、`dolquis/agent-ops` からベンダリングした共有 Skill の本文・`references/` をこの repo で直接編集しない。変更は origin で行い配布し直す。Project Delta、`.docs-lint.toml`、repo 所有のドメイン Skill は Issue の範囲で変更できる。
- repo 所有 Skill を追加または変更したら `.agents/skills/` と `.claude/skills/` を同じ PR で同期する。`doc-coauthoring` が Claude 側だけにある非対称は意図的である。
- secret、credential、token、`.env`、生成物、ローカル設定、`.codegraph/`、`.serena/`、`.context-mode/`、`.ctx/`、`node_modules/`、`dist/`、キャッシュ、セッションログを編集・index・commit しない。ツールの設定やメモリにも secret、個人情報、絶対パス、一時的な障害状況を保存しない。
