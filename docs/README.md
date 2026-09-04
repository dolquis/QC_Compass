# ドキュメント案内

QC Compass の設計・運用ドキュメントの一覧と正典マップ。各ドキュメントが「何の正典か」をここで把握できる。

> 状態・進捗・優先度・担当の正典は Linear（QC Compass / Interactive QC Analysis MVP）である。repo docs は定義の正典であり、状態を持たない。エージェント規約の正典は [`AGENTS.md`](../AGENTS.md)。

## エージェント規約

| ドキュメント | 適用範囲 |
|---|---|
| [`docs/AGENTS.md`](AGENTS.md) | `docs/` で作業するときの規約 |
| [`docs/CLAUDE.md`](CLAUDE.md) | 上を Claude Code へ届ける import 専用ファイル |

## 運用

| ドキュメント | 役割 |
|---|---|
| [`HUMAN_GATES.md`](HUMAN_GATES.md) | 人間判断が必須の領域（HG-1〜HG-7）の正典 |
| [`github-linear-mapping.md`](github-linear-mapping.md) | Linear Issue と GitHub Issue / PR の対応規約 |
| [`linear-conventions.md`](linear-conventions.md) | Linear 運用の共有コアと Project Delta |

## 要件・設計

| ディレクトリ | 役割 |
|---|---|
| [`project/`](project/) | 要件定義、技術仕様、企画、トーン・ユーモア規範。受入条件は `project/requirements.md` が正典 |
| [`design/`](design/) | ステージ単位の設計 spec とタスク分解。Issue が参照するものだけを読む |
| [`decisions/`](decisions/) | ADR と意思決定の記録。日付つきで凍結する |
