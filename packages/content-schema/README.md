# packages/content-schema — コンテンツスキーマ・検証（雛形）

教材・百科コンテンツの Zod スキーマ・型・ビルド時検証（技術仕様書 7 章）。

TypeScript / Vitest / Zod の scaffold を用意済み。スキーマ（`MethodEntry` /
`InteractiveLesson` / `AnalysisRecipe`、三層タイトル `name` / `funTitle` / `subtitle`、
`humorLevel` 0〜4）と品質ゲート検査項目（7.5: 必須項目・関連 ID・ネタ濃度上限・
許可外組織名）は S0-I2 で実装する。

トーンとネタ濃度の規範は `docs/project/tone-humor-policy.md` が正典。
