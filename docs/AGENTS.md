# docs/ instructions

- `README.md`、`AGENTS.md`、`CLAUDE.md`、`docs/` を変更するときは `doc-governance` を使う。日本語文書を新規作成または大きく推敲するときは `japanese-doc-workflow` を入口にする。
- `docs/project/*` と `docs/design/*` は対象の要件 ID、ADR 番号、章番号を `rg` で特定し、必要な節から読む。全体監査が必要な場合を除き、一律に全文を読み込まない。
- コード変更で要件、技術構成、ADR、schema、ユーザー可視挙動が変わる場合は、対応する `docs/project/*` と改訂履歴表を同じ PR で更新する。新しい技術判断は `docs/decisions/` に ADR として残す。要件・スコープ・方針そのものの変更は人間確認を経る。
- 状態、進捗、行番号付きコード参照、変動する実測件数を恒常文書へ複製しない。進捗表・課題一覧を作らない。状態の正典は Linear である。
- ある文書が別の文書を正典と宣言したら、参照先にも「本節は X から参照される」の 1 行を置く。更新しない前提の記録は `docs/archive/` へ移すか、先頭に `<!-- lint:allow-file heading-state,status -->` を書いて記録であることを宣言する。
- 新規または rename した文書は `docs/README.md` に索引する。
- `docs/linear-conventions.md` の共有コアと、`dolquis/agent-ops` からベンダリングした共有 Skill の本文・`references/` はこの repo で編集しない。
- 変更後は `python3 scripts/docs-lint.py --baseline .docs-lint-baseline.json` を実行し、ベースラインからの増加がないことを確認する。
