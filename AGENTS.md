# AGENTS.md — エージェント向けエントリポイント

このファイルは **OpenAI Codex / Claude Code / その他コーディングエージェント** が
このリポジトリで作業を始める際に最初に読むべき要約です。本ファイルがエージェント規約の
正典であり、`CLAUDE.md` は本ファイルを参照します。

要件（何を作るか・受入条件）の唯一の正は **`docs/project/requirements.md`**
（FR-* / NFR-* / OD-*）、技術構成・ADR は **`docs/project/technical-spec.md`**
（ADR-001〜009）、企画・ロードマップ定義は **`docs/project/proposal.md`**、コンテンツ原稿の
トーン・ユーモア規範は **`docs/project/tone-humor-policy.md`**、人間判断ゲートは
**`docs/HUMAN_GATES.md`** を参照してください。進捗・状態・優先度の正典は **Linear**
（管制塔。§6.1.2）です。

---

## 1. 何のプロジェクトか

- **QC Compass** — 品質管理・Excel 分析に関する現場の疑問を起点に、指標・グラフ・Excel
  関数・分析手法を探し、インタラクティブな操作で理解できる**完全ローカル動作**の
  Web アプリケーション（QC 教材＋百科＋簡易分析ツール）。
- フェーズ1（MVP）は Windows の Chrome / Edge 最新版で `127.0.0.1:4280` のローカル静的
  サーバーから利用する。ビルド成果物は**静的ファイルのみで完結**し、将来そのまま静的
  ホスティングへ配置できる（ADR-007 静的サイトファースト）。
- 技術スタック（技術仕様書 3 章）: **React + TypeScript + Vite + pnpm workspace**。
  3 パッケージ構成（ADR-009）: `apps/web`（UI・Worker・検索）/
  `packages/analysis-core`（統計・QC 計算。React / DOM 非依存。ADR-003）/
  `packages/content-schema`（Zod スキーマ・コンテンツ検証）。教材データは `content/`。
- **外部通信ゼロ**が絶対条件: CDN・外部フォント・外部 API・アクセス解析を使用しない
  （FR-COM-003、技術仕様書 17.3 / 19.3）。

## 2. 開発状況

- S0 は 3 パッケージの monorepo scaffold を基盤とし、実装は Linear Issue 起点で S0 縦切り
  （教材「平均と中央値」1 本のエンドツーエンド）を小さな単位で進める。
- ステージ定義は `docs/linear-conventions.md` §13（S0〜S8。正典文書のフェーズ /
  スプリントとの対応表あり）。達成状態は持たず、進捗の正典は Linear。

## 3. 作業を始める前に必ず読むファイル

- 本 `AGENTS.md`（エージェント規約の正典）
- `docs/project/requirements.md`（FR / NFR / OD。唯一の正）
- `docs/project/technical-spec.md`（技術構成・ADR-001〜009・リポジトリ構成・PoC 計画）
- `docs/project/proposal.md`（企画・サイト構成・ロードマップ）
- `docs/project/tone-humor-policy.md`（コンテンツ原稿の必須参照。三層タイトル・ネタ濃度）
- `docs/linear-conventions.md`（Linear 管制塔運用規約。共有コア §1〜§12 + QC_Compass Delta §13）
- `docs/HUMAN_GATES.md`（人間判断ゲート HG-1〜HG-7）

## 4. ビルド / テスト

### 4.1 現在使えるコマンド

```bash
pnpm install --frozen-lockfile
pnpm lint            # ESLint（依存方向の禁止を含む）
pnpm lint:docs       # textlint（prh 用語統一辞書を含む）
pnpm lint:docs:fix   # 自動修正
pnpm typecheck       # 全 workspace の TypeScript 検査
pnpm test            # 全 workspace の Vitest
pnpm test:coverage   # 全 workspace と scripts の V8 coverage
pnpm test:performance # analysis-core の 50,000 行性能ガード＋傾向観測ベンチマーク
pnpm test:e2e        # Playwright E2E（Chrome / Edge、外部通信ゼロ検査）
pnpm check:external-urls # 実行時ソースの外部 URL 検査
pnpm validate:content # コンテンツスキーマ検証・品質ゲート
pnpm test:numerical  # Excel / R / NIST 基準値によるゴールデンテスト
pnpm build:desktop   # 外部 URL 検査後に dist/desktop を生成
pnpm serve:local     # 127.0.0.1:4280 固定ポートのローカル起動
```

### 4.2 S0 縦切りで段階的に実体化するコマンド（技術仕様書 21.1）

上記の scaffold ゲートを、各 Linear Issue の受入条件に従って実体化する。CI 必須ゲートを
変更する際は本節と `.github/workflows/ci.yml` を同じ PR で更新する。

```bash
pnpm validate:content   # コンテンツスキーマ検証・品質ゲート（7.5）
pnpm test               # Vitest 単体テスト
pnpm test:numerical     # ゴールデンテスト（Excel / R / NIST 基準値との一致）
pnpm build:desktop      # PC 版ビルド
pnpm serve:local        # 127.0.0.1:4280 固定ポートのローカル起動
pnpm test:e2e           # Playwright E2E（Chrome / Edge 相当）
```

### 4.3 テストファースト（統計計算の防衛線）

統計計算は **ゴールデンテストを唯一の防衛線**とする（技術仕様書 24.1）。

- 実装前に Excel / R / NIST 由来の期待値 JSON（入力 CSV・計算条件・使用ソフトと版・
  許容誤差を含む）を `tests/golden/` に用意し、実装 Issue の受入条件は
  「このテストを通すこと」で渡す。
- 数値コードの目視レビューは行わない前提で運用する。期待値の出所と許容誤差を必ず記録する。
- Excel 互換定義（`PERCENTILE.INC` 等）と一般統計定義は明示的に区別する（ADR-006）。

### pre-commit

`.pre-commit-config.yaml` に gitleaks（秘密情報検出）・typos（英字タイプミス。
`_typos.toml`）・共通フック・textlint を定義。`pre-commit install` 後は commit 時に
自動実行、`pre-commit run --all-files` で全ファイル検査。`docs/linear-conventions.md`
（vendored 共有コア）・共有スキル・`docs/project/reference/`（原文保全）は整形フックの
対象外。Markdown のスペース 2 個の強制改行は整形で除去しない
（`--markdown-linebreak-ext=md`）。

### CI（`.github/workflows/`）

- `ci.yml` — pnpm ワークスペースの lint / typecheck / V8 coverage / 性能測定 /
  validate:content / test:numerical、および Chrome / Edge の Playwright E2E。性能テストは
  共有ランナーのばらつきを考慮した 500 ms の回帰ガードとし、ベンチマーク値そのものは
  合否閾値に使わず傾向観測用のログへ残す。E2E 失敗時は trace を artifact として保存する。
- `docs.yml` — textlint + prh、および typos（PR / 手動）。
- `gitleaks.yml` — 秘密情報スキャン（PR / `main` への push）。

push トリガーは `main` に限定する。全ワークフローに concurrency と timeout-minutes を
設定する。

## 5. 触ってよい / 触ってはいけないもの

### 触ってよい

- `apps/web` / `packages/*` / `content/` / `tests/` / `scripts/` の実装（Issue のスコープ内で）。
- テスト・CI・ツールチェーン設定（Issue のスコープ内で）。

### 触る前に必ず影響を確認

- `docs/project/*`（正典 4 文書）: living documents として実装と同期して更新するが、
  **要件・スコープ・方針そのものの変更は人間確認**（§7）を経る。更新時は各文書の
  改訂履歴表に版・日付・変更内容を追記する。
- `docs/HUMAN_GATES.md` に挙げた領域: 断定せず人間確認へ（§7）。

### 触らない

- **`main` へ直接 push / force push**。
- **`docs/linear-conventions.md` の共有コア（§1〜§12）**: origin（`dolquis/agent-ops`）の
  ベンダリングコピー。書き換えてよいのは §13 Project Delta のみ。
- **共有スキル本文**（`.claude/skills/` / `.agents/skills/` のうち
  `dolquis/agent-ops` からベンダリングしたもの）: 本 repo では本文と `references/` を
  直接編集しない（改訂は origin 側で行い伝播）。
- 依頼範囲外のリファクタリング・大規模自動生成・生成物やローカルキャッシュの混入。
- **外部通信を発生させるコード**（CDN 参照・外部フォント・外部 API・アクセス解析）。
- `dangerouslySetInnerHTML` の使用（原則禁止。技術仕様書 19.2）と、教材からの任意
  コード実行（ランタイム MDX 評価等）。
- 業務由来の実データ・機密情報のコミット（サンプルデータは自作または出所明記）。

## 6. ブランチ / PR 運用

1. Linear issue から生成されるブランチ名 **`dolquis/dev-<番号>-<slug>`** を `main` から切る
   （Linear issue が無い緊急時のみ `feature/<topic>` / `fix/<topic>`。セッション指定
   ブランチがある場合はそれを優先し、mapping に記録する）。
2. PR は **必ず Draft で作成**する。PR 先は `dolquis/QC_Compass` / base `main`。base / head を
   確認してから作成する。**1 Issue = 1 ブランチ = 1 Draft PR** を原則とする。
3. PR 本文に **何を / なぜ / どうテストしたか**、対応 Linear 課題（`DEV-<番号>`）、関連要件 ID
   （FR-* / NFR-* / ADR-*）、`## Documentation impact` 欄を記載する（テンプレートは
   `.github/pull_request_template.md`）。
4. **プッシュ・PR 作成前にセルフレビューを必ず実施する**（下記 §6.1）。

Dependabot が `.github/dependabot.yml` から自動生成する依存更新 PR は、上記の Linear Issue、
Linear 指定ブランチ、Draft 作成、PR 本文の要件を適用しない運用例外とする。`dependencies`
ラベルと `deps` commit prefix で識別し、人間が差分と CI を確認してからマージする。
Dependabot PR の auto-merge は使用しない。

### 6.1 プッシュ / PR 作成前のセルフレビュー

変更をプッシュして PR を作成する**前**に、必ず以下を実施すること。

1. `git diff`（新規ファイルは `git status`）で差分全体を最初から最後まで読み返し、
   意図しない変更・無関係なファイル・デバッグコード・コメントアウト・一時ファイルなどの
   残骸が混入していないか確認する。
2. 機密情報（鍵・トークン・認証情報・業務由来データ）が含まれていないか確認する。
   生成物やローカル状態（`node_modules/` / `dist/` / キャッシュ類）が差分や stage に
   混入していないことも確認する。
3. 可能な場合はビルド・テスト・Lint を実行し、緑であることを確認する。最低限は
   `pnpm lint:docs`（ドキュメント変更時）。実装フェーズ以降は `pnpm validate:content` /
   `pnpm test` / `pnpm test:numerical` を実行する。ツール未導入で再現できない場合は、
   その旨を PR 本文の Validation 欄に明記し、CI の結果で確認する。
4. 上記 §5「触ってよい / 触ってはいけないもの」に違反していないか確認する。特に
   `docs/linear-conventions.md` の共有コア（§1〜§12）と共有スキル本文を書き換えて
   いないこと、外部通信を発生させるコードを追加していないこと。
5. 変更箇所およびその周辺に **バグや P1 / P2 レベルの問題**（クラッシュ・データ破損・
   機能不全・セキュリティリスク・統計的に誤った計算や断定表現・CSV 数式インジェクション
   など）がないかを能動的に確認する。
6. コード / 仕様変更を伴う場合は、`docs/project/*` / `README.md` の記述と Issue 参照が
   実態と一致するよう更新したか確認する（詳細は §6.2）。
7. コンテンツ（教材原稿・UI テキスト）を追加・変更した場合は、
   `docs/project/tone-humor-policy.md` 16 章のレビューチェックリストに適合しているか
   確認する（三層タイトル・`humorLevel`・正式用語併記・断定表現の回避）。
8. `README.md` / `AGENTS.md` / `CLAUDE.md` / `docs/` を変更した場合は docs-lint を実行し、
   ベースラインからの増加がないことを確認する（規則は §6.3）。

   ```bash
   python3 scripts/docs-lint.py --baseline .docs-lint-baseline.json
   ```

セルフレビューで問題が見つかった場合は、プッシュ前に修正すること。検出した P1 / P2 は
当該変更のスコープ内であれば本 PR で修正する。**スコープ外で当該セッション内に修正しない
ものは、§6.1.1 に従い Linear に起票**してハンドオフする（大きな設計変更を伴う場合は
起票前に `AskUserQuestion` 等でユーザーに確認する）。

### 6.1.1 発見したバグ・Pending 問題の Linear 起票

**タスク・既知のバグ・修正待ちの問題は、まず Linear に起票して追跡する**のが本
リポジトリの方針（状態・進捗・優先度の正典は Linear。管制塔モデルの全体像は §6.1.2）。
セッション中に発見したが当該セッション内では修正しない問題は、以下に従って起票する。

1. **起票先**: Linear team **Dev** / project **QC Compass / Interactive QC Analysis MVP**
   （利用可能な Linear アクセス手段で。§9 参照）。
2. **登録内容**: 問題の要約（タイトル）/ 再現手順 / 影響範囲（S0〜S8 のどれ相当か、
   重大度）/ 発見経緯と当該セッションで直さない理由 / 関連コード・ドキュメント
   （`file:line`）。**詳細仕様は `docs/project/requirements.md` に残し**、issue 本文は
   要約＋リンクに留める。
3. **ラベル（必須）**: `repo:QC_Compass` ＋ 技術領域 `area:qc-*`（ドキュメント・
   ガバナンス整合の Issue は repo 横断の共有 `area:docs`）＋ 想定担当 `agent:*`
   （人手検証が要るものは `gate:human-required`）＋ 種別 `kind:*`
   （`feature` / `improvement` / `bug` / `docs`）＋ Issue 役割 `type:*`
   （`tracking` / `implementation` / `review`）。`area:qc-*` の定義は
   `docs/linear-conventions.md` §13。
   - **Codex 実行ポリシー**: `agent:codex-*` は候補（ルーティング）ラベルで Codex 実行許可
     ではない。Codex Cloud の起動（assign / delegate / mention）は人間の明示許可がある
     ときのみで、Claude は行わない。正典は `docs/linear-conventions.md` §2.1。
4. **優先度**: 重要度を Linear Priority にマップする（Urgent / High / Medium / Low）。
5. **GitHub ミラー（任意）**: 外部可視性が必要なら GitHub Issue にもミラーし、Linear 側に
   `Migrated` ラベルと GitHub link を付け、**双方向リンク**にする。

### 6.1.2 Linear 運用（管制塔）

タスク管理は Linear を管制塔（control tower）とするハイブリッドモデルで運用する。
規約の正典は `docs/linear-conventions.md`（共有コア §1〜§12 + QC_Compass Delta §13）。

**正典マトリクス**

| 対象 | 正典 |
|---|---|
| 状態 / 進捗 / 優先度 / エージェント・ルーティング / 計画 | **Linear**（project QC Compass / Interactive QC Analysis MVP） |
| 機能・非機能要件（FR / NFR）・受入条件・未決事項（OD） | **`docs/project/requirements.md`**（唯一の正） |
| 技術構成・アーキテクチャ・ADR・PoC 計画 | **`docs/project/technical-spec.md`** |
| 企画・サイト構成・ロードマップ定義 | **`docs/project/proposal.md`**（達成状態は持たない） |
| コンテンツのトーン・ユーモア規範・レビューチェックリスト | **`docs/project/tone-humor-policy.md`** |
| Linear ↔ GitHub 対応表 | **`docs/github-linear-mapping.md`** |
| 意思決定ログ（ADR 追加分） | **`docs/decisions/`** |
| ビルド / テスト / 運用ルール | 本 `AGENTS.md` |
| 人間判断が必須な領域 | **`docs/HUMAN_GATES.md`** |
| 外部可視の課題ミラー | **GitHub Issue**（`Migrated` ラベル＋双方向リンク） |

**ラベル規約**: `repo:QC_Compass` / `area:qc-*`（技術領域）/ 共有 `area:docs` /
`agent:*`（AI 担当）/ `gate:human-required`（人手検証要）/ `type:*`
（tracking / implementation / review）/ `kind:*`（feature / improvement / bug / docs）/
`Migrated`（GitHub 由来）。`area:qc-*` の一覧・定義は `docs/linear-conventions.md` §13、
ラベルの正典定義・移行ルールは同 §4。

**状態ライフサイクル**: Backlog → Todo → In Progress → In Review → Merged → Done
（中止は Canceled、重複は Duplicate）。ブランチ作成・Draft PR で In Progress / In Review へ、
**PR マージで Merged へ**（自動 Done にしない）、
検証メモ記載後に Done へ明示遷移する（`docs/linear-conventions.md` §7.1.3）。人間ゲート課題は
In Review / Merged に置かず Todo で人間の着手を待ち、`type:tracking` は子完了まで In Progress を
維持する（同 §3.1）。設計層（`agent:claude-design/review`）と
人間ゲート（`gate:human-required`）が両方絡む Issue は原則 2 件に分離する（§7.1）。

**記録の鮮度**: description には Linear の状態から導出できる記述（状態名・残件数・「〜待ち」）を書かず、現在は Linear の生データに語らせる。状態依存の記録（Current focus / Next AI Tasks / Next checkpoint）は日付つきの器へ置く。Project は **Project Status Update**（14 日に 1 本以上、3 節そろえる）に置く。tracking Issue は `Status snapshot YYYY-MM-DD` 見出しのコメントに置く（`docs/linear-conventions.md` §7.2 / §12）。

**週次監査**: Linear の recurring issue `[Recurring] Linear control tower audit — QC_Compass`
で、project / repo / area / agent ラベル欠落、`Migrated` issue の GitHub link 欠落、
`gate:human-required` 欠落、tracking issue の子リンク欠落、Done issue の検証メモ欠落、
および Codex safety checks（`docs/linear-conventions.md` §11）を点検する。監査は Linear の
routing / handoff のみを対象とし、repo docs の仕様本文は書き換えない。

### 6.2 コード / 仕様変更時のドキュメント同期

機能実装・バグ修正・設計変更を行った場合は、コード差分だけで完了扱いにしない。PR 前に
影響範囲に応じて以下を同じ PR で更新する（不正確になる場合の更新は任意ではなく必須）。

- **`docs/project/requirements.md`**: データ構造・受入条件・要件記述に触れる実装変更で、
  既存記述が不正確になる場合。要件そのものの変更は人間確認（§7）を経て、改訂履歴表に
  追記する。
- **`docs/project/technical-spec.md`**: 技術構成・スキーマ・ADR の内容が変わる場合。
  新しい技術判断は `docs/decisions/` にも ADR として記録する。
- **`docs/project/proposal.md` / `docs/project/tone-humor-policy.md`**: 企画・トーン方針の
  内容が変わる場合（いずれも方針変更は人間確認）。進捗・完了状態は書かず Linear に置く。
- **`README.md`**: 原則として更新先にしない。簡潔なプロジェクト紹介と各正典へのリンクに
  留め、進捗表・TODO・状態セクションを置かない（状態は Linear）。
- 完了タスクは Linear issue を **Done** に遷移させ、検証メモを残す（PR マージは Merged
  止め。§6.1.2）。GitHub ミラーがある場合のみ PR 本文に `Fixes #N`、参照のみは `Refs #N`
  を併記する（人間ゲート / 検証メモ待ちは `Fixes #` を使わない。§7.1.3）。
- 上記の判断結果は PR 本文の `## Documentation impact` 欄に必ず記載し、更新しなかった
  場合はその理由も書く。

---

### 6.3 状態語・実体参照・正典重複の禁止

`README.md` / `AGENTS.md` / `CLAUDE.md` / `docs/` 全般に適用する。何がどこの正典かは §3 と
§6.2 が持ち、状態・進捗・優先度の正典は Linear である（§6.1.2）。

次の書き方をしない。

- **見出しで状態を主張しない**。地の文は日付を伴えば記録として読まれるが、見出しは骨格で
  拾い読みの対象であり、日付を添える余地がない。`✅ 完了` `（未着手）` はどちらも書かない。
- **状態語**を地の文に書かない。Linear から導出できるものは定義文へ言い換える。語彙は
  `python3 scripts/docs-lint.py --print-words` で得る（どこにも書き写さない）。
- **進捗表・課題一覧**を README / `docs/` / Issue / PR 本文に作らない。トラッカーは Linear だけである。
- **行番号・実測件数**をコード参照に書かない。ファイル名・型名・関数名までに留める。行番号は
  リファクタで即座に陳腐化する。
- ある文書が別の文書を「正典」と宣言したら、参照される側にも「本節は X から参照される」の
  1 行を置く。片方向の宣言は参照先の変更に追随しない。
- 更新しない前提のスナップショット文書をそのまま残さない。`docs/archive/` へ移すか、先頭に
  `<!-- lint:allow-file heading-state,status -->` を置いて記録であることを宣言する。

検査は `python3 scripts/docs-lint.py`。`scripts/docs-lint.py` は `dolquis/agent-ops` を origin と
するベンダリングコピーで、**この repo で編集しない**（変更は origin で行い配布し直す）。手順は
`doc-governance` スキルにある。既存の HEURISTIC 指摘は `.docs-lint-baseline.json` で凍結して
あり、CI とセルフレビューでは増加だけを止める。

```bash
python3 scripts/docs-lint.py --baseline .docs-lint-baseline.json
```

---

## 7. 安全・品質・ライセンス（最優先）

本ツールは品質分析の学習・支援ツールであり、**分析結果で正式な品質判定を自動確定しない**
（要件 3.4）。誤った統計解釈を断定するコンテンツは、現場の誤判断に直結するため、
統計的正しさのレビューとトーン方針適合を必須とする。人間判断を要する領域は
**`docs/HUMAN_GATES.md`**（HG-1〜HG-7）に明文化し、Linear で `gate:human-required` を
付けて運用する。

- **OSS ライセンスの正式決定**（現状 LICENSE は PLACEHOLDER・未確定。HG-1）。
- **コンテンツの統計的正しさ・トーン適合の最終レビューと公開承認**（OD-011。HG-2）。
- **基礎資料など職場由来情報の repo 取り込み判断**（HG-3）。
- **iOS 実機検証**（OD-003 / OD-004、PoC-5。HG-4）。
- **社内配布方式の検証と社内提案の実施判断**（OD-002、PoC-6。HG-5）。
- **静的ホスティング公開の実施判断・サービス選定**（OD-012。HG-6）。
- **Codex 実行許可**（`docs/linear-conventions.md` §2.1。HG-7）。

AI エージェント（Claude / Codex）は、これらの領域について**断定せず**、論点整理・選択肢
提示・実装上のリスク整理までを行い、最終判断を人間に委ねる。AI は Human Gate の存在を
PR 本文と Agent Run Report に明記する。詳細は `docs/HUMAN_GATES.md`。

### 7.1 コンテンツ制作パイプライン（要件 8.5）

教材・百科・UI テキストなどのコンテンツ原稿は、次のパイプラインを必ず通す。

1. AI が基礎資料・指標カルテスキーマ・**トーン方針書**（`docs/project/tone-humor-policy.md`）
   に基づき原稿案を作成する（対象カテゴリ・ネタ濃度レベル・使用可能な架空組織を指示に
   含める。正確な説明を先に作り、ユーモアは後から追加する）。
2. 人間がレビューチェックリスト（トーン方針書 16 章）で統計的正しさと表現要件への適合を
   確認する（HG-2）。
3. ビルド時の自動検査（`pnpm validate:content`: 必須項目・関連 ID・品質ゲート・
   `humorLevel` 上限・三層タイトル・許可外組織名）を通過したものだけを公開する。

---

## 8. スキル（`.agents/skills/` / `.claude/skills/`）

Codex CLI は `.agents/skills/`、Claude Code は `.claude/skills/` を参照する。**両ツリーは
同一の skill 群・同等の実質ガイダンス**（SKILL.md 本文・`references/`）を維持する。片方の
本文 / 参照を変更したら、もう片方も同じ PR で更新する。ただし Claude Code 固有の
`allowed-tools:` などフロントマターの差異はミラー対象外（各ハーネス向けの意図的非対称）。

共有スキルは `dolquis/agent-ops` からベンダリングし、**本 repo では本文と
`references/` を直接編集しない**（改訂は origin 側で行い伝播する）。対象は origin の
`scripts/shared-skills.txt` が定める。再配布は `scripts/vendor-shared-skills.sh --force
--skill <name> <この repo>`、乖離の検出は同スクリプトの `--check` を使う。
`doc-coauthoring` は **Claude 専用**スキルで `.claude/skills/` のみに
置く（Codex の `.agents/skills/` には無い。意図的非対称であり更新漏れではない）。

QC Compass ドメインのスキル（統計計算の実装・レビュー用、コンテンツ原稿生成用など）は
実装フェーズで必要に応じて追加する。追加・変更時は `.agents/skills/` と
`.claude/skills/` を同じ PR で同期する。

## 9. MCP サーバー

Bootstrap 段階では repo 同梱の MCP 設定を持たない（実装フェーズでライブラリドキュメント
参照用等を必要に応じて追加し、`.mcp.json` と `.codex/config.toml` の両方を更新する）。
シークレットは設定ファイルに直書きせず、必要なら `${ENV_VAR}` 経由で渡す。

> **Linear（管制塔）はこのリポジトリ同梱の MCP 設定には含めない**。Linear へのアクセスは
> 実行環境 / アカウント側のコネクタまたは Linear Web UI で行う想定で、特定の MCP ツール名に
> 依存しない。§6.1.1 の起票はその時点で利用可能な Linear アクセス手段を使う。

---

## 日本語技術文書の執筆・推敲

日本語の README・設計書・ADR・仕様書・解説を作成・推敲するときは、必要に応じて
`japanese-doc-workflow` スキルを入口に使う（文体・冗長は `japanese-tech-writing`、
段落間の論理の飛躍は `argument-gap-edit`、新規文書の共同設計は `doc-coauthoring`。
`doc-coauthoring` は Claude Code のみ）。コードだけの変更・短いコメント・コミットメッセージ
には使わない。既存文書の事実関係・用語・文体を勝手に変えない。

教材コンテンツの原稿（ネタ見出し・実況・警告文など）は、文章規範スキルより先に
**`docs/project/tone-humor-policy.md` を正**とする（§7.1）。

<!-- REPOSITORY_ONBOARDING_START -->
## 初回オンボーディング情報

- 実装は React 19、TypeScript 6、Vite 8、pnpm 10 のワークスペースで構成する。
  ブラウザ側の入口は `apps/web/src/main.tsx` とする。
- `apps/web` は UI、Worker、検索を担当し、`packages/analysis-core` は React と DOM に
  依存しない計算コア、`packages/content-schema` は Zod による教材スキーマを担当する。
  依存方向は `apps/web` → `packages/content-schema` → `packages/analysis-core` とする。
- セットアップは `pnpm install --frozen-lockfile`、通常の検証は §4.1 の `pnpm lint`、
  `pnpm typecheck`、`pnpm test`、`pnpm validate:content`、`pnpm test:numerical` を使う。
  Markdown の変更では `pnpm lint:docs` も実行する。汎用の format スクリプトは存在せず、
  Markdown の自動修正に限って `pnpm lint:docs:fix` を使う。
- `pnpm build:desktop` は実行時ソースの外部 URL を検査してから `dist/desktop` を生成する。
  `pnpm serve:local` は `127.0.0.1:4280` のみに bind し、`pnpm test:e2e` は Chrome / Edge で
  教材操作と外部通信ゼロを検証する。
- タスク完了時は §6.1 と `pre-pr-self-review` に従い、`origin/main` との merge-base から
  作業ツリーまでを確認する。統計計算では、実装前に出所と許容誤差を記録した
  `tests/golden/` の期待値を用意する。

### AI Tool Routing

- Indexed source code の構造、処理フロー、呼び出し関係、変更影響範囲は、最初に
  CodeGraph の `codegraph_explore` で調査する。
- 正確なシンボル、参照元、診断、rename、symbol-level editing には Serena を使う。
- 長いログ、多数ファイルの集計、複数コマンド、Web 取得、セッション再開には
  Context-Mode を使う。
- 小さな設定、ドキュメント、CodeGraph 対象外のファイルは Codex 標準ツールで直接扱ってよい。
- CodeGraph の結果を、理由なく `grep` と大量の Read で全面再調査しない。
  再開後はユーザーへ質問する前に Context-Mode のセッション履歴を検索する。

`.codegraph/`、`.serena/`、`.context-mode/`、`.ctx/`、`node_modules/`、通常の `dist/` は
ローカル生成物として Git 管理しない。オンボーディング用の設定やメモリにも、secret、
個人情報、ユーザー固有の絶対パス、一時的なブランチ名や障害状況を保存しない。
<!-- REPOSITORY_ONBOARDING_END -->
