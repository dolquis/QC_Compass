# packages/content-schema — コンテンツスキーマ・検証

教材・百科コンテンツの Zod スキーマ・型・ビルド時検証（技術仕様書 7 章）。

`MethodEntry` / `InteractiveLesson` と補助型を Zod スキーマから導出し、
`scripts/validate-content.mjs` から品質ゲートを実行する。ローカル確認は
`pnpm validate:content`、CI 相当の確認は `pnpm validate:content --strict` を使う。

品質ゲートは `docs/design/data-contract.md` 5章の21コード（13項目を展開した19コードと
例外登録2コード）を実装する。検索用ドキュメントの主キーはコンテンツIDであり、
`funTitle` は索引項目に含めない。

トーンとネタ濃度の規範は `docs/project/tone-humor-policy.md` が正典。
