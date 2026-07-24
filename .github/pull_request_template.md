## Summary

<!-- 何を・なぜ変更したか -->

## Linked Linear issue

- Linear: DEV-xx / pending
<!-- Bootstrap 等の例外作業はその旨を記載。GitHub Issue ミラーがあれば Fixes #N / Refs #N を併記
     （人間ゲート・検証メモ待ちは Fixes # を使わず Refs #。linear-conventions.md §7.1.3） -->

## 関連要件ID・ADR

<!-- 例: FR-LAB-003, NFR-PER-004, ADR-003。docs/project/ の要件定義書・技術仕様書を参照 -->

## Scope

### In scope
-

### Out of scope
-

## Canonical docs read

- [ ] `AGENTS.md`
- [ ] `docs/project/requirements.md`
- [ ] `docs/project/technical-spec.md`
- [ ] `docs/project/tone-humor-policy.md`（コンテンツ変更時）
- [ ] `docs/HUMAN_GATES.md`
- [ ] `docs/linear-conventions.md`

## Validation

<!-- 実行したコマンドと結果。実行できなかったテスト・検証は明記する -->

```text
pnpm lint:docs         →
pnpm validate:content  →   (content-schema 実体化後)
pnpm test              →   (実装フェーズ以降)
pnpm test:numerical    →   (ゴールデンテスト対象の変更時)
```

- [ ] Docs lint（`pnpm lint:docs`）
- [ ] Content schema / 品質ゲート（`pnpm validate:content`。未実体化中は N/A）
- [ ] Unit tests（`pnpm test`。未実体化中は N/A）
- [ ] Numerical golden tests（`pnpm test:numerical`。数値計算変更時）
- [ ] 外部通信ゼロの確認（ネットワーク監視 / コード検査。該当変更時）
- [ ] Manual self-review（`AGENTS.md` §6.1）
- [ ] Not applicable, docs only

## Documentation impact

- [ ] Requirements / technical-spec / proposal / tone-humor-policy（`docs/project/*`）updated
- [ ] Decision log（`docs/decisions/`）added
- [ ] README update not needed
- [ ] No documentation impact

Reason:

## Content quality（コンテンツ変更時のみ）

- [ ] 三層タイトル（`name` / `funTitle` / `subtitle`）と `humorLevel` を設定済み
- [ ] カテゴリ別ネタ濃度上限（トーン方針書 9 章）を超えていない
- [ ] ネタの直後に正確な説明がある / 正式用語を併記している
- [ ] 単独指標で結論を断定していない
- [ ] Not applicable（コンテンツ変更なし）

## Safety / quality impact (`docs/HUMAN_GATES.md`)

- [ ] OSS license choice / LICENSE file（HG-1）
- [ ] コンテンツの統計的正しさ・トーン適合の最終レビュー（HG-2）
- [ ] 職場由来情報の取り込み（HG-3）
- [ ] iOS 実機検証（HG-4）
- [ ] 社内配布方式・社内提案（HG-5）
- [ ] ホスティング公開（HG-6）
- [ ] No impact

## Human gate

- [ ] Not required
- [ ] Required and documented in `docs/HUMAN_GATES.md`
- [ ] Pending human confirmation

## Agent run report

- Agent:
- Read:
- Changed:
- Validation:
- Findings:
- Next:
