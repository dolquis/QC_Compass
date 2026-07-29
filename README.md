# QC Compass — 現場の疑問から始める、触ってわかる品質分析百科

品質管理・Excel 分析に関する現場の疑問を起点に、指標・グラフ・Excel 関数・分析手法を探し、
インタラクティブな操作で意味・使い分け・弱点・組み合わせ方を学べる、完全ローカル動作の
Web アプリケーション。

> 相談する。動かす。疑う。組み合わせる。Excelへ持ち帰る。

## 技術スタック（技術仕様書 3 章 / ADR-007・009）

| 層 | 技術 |
|---|---|
| UI | React + TypeScript + Vite（`apps/web` — scaffold は別 Issue） |
| 統計・QC 計算 | `packages/analysis-core`（React / DOM 非依存） |
| コンテンツ検証 | `packages/content-schema`（Zod スキーマ・品質ゲート） |
| 教材データ | `content/`（Markdown / JSON、ビルド時検証） |
| 配布 | 静的ファイルのみ（ローカル起動 `127.0.0.1:4280` → 将来は静的ホスティング） |

## リポジトリ構造

```text
apps/web/                React SPA（UI・Worker・検索。雛形）
packages/analysis-core/  統計・QC 計算コア（雛形）
packages/content-schema/ Zod スキーマ・コンテンツ検証（雛形）
content/                 教材・百科の原稿データ
tests/                   golden（基準値）・browser・visual・performance
scripts/                 serve-local・ビルド・検証スクリプト
docs/                    正典ドキュメント（企画・要件・技術仕様・トーン方針・決定ログ）
```

## 正典（Source of Truth）の分担

| 領域 | 正典 |
|---|---|
| 進捗・状態・優先度・担当 | Linear（team Dev / project QC Compass / Interactive QC Analysis MVP） |
| 要件・受入条件・未決事項 | [docs/project/requirements.md](docs/project/requirements.md) |
| 技術構成・ADR・PoC 計画 | [docs/project/technical-spec.md](docs/project/technical-spec.md) |
| 企画・サイト構成・ロードマップ定義 | [docs/project/proposal.md](docs/project/proposal.md) |
| コンテンツのトーン・ユーモア規範 | [docs/project/tone-humor-policy.md](docs/project/tone-humor-policy.md) |
| 人間判断ゲート | [docs/HUMAN_GATES.md](docs/HUMAN_GATES.md) |
| エージェント運用 | [CLAUDE.md](CLAUDE.md)（設計・レビュー） / [AGENTS.md](AGENTS.md)（規約の正典） |

## 開発セットアップ

前提: Node.js 24 LTS、pnpm 10.33.0。ローカルと CI は `.node-version` を参照します。

```bash
pnpm install --frozen-lockfile
pnpm lint:docs            # 日本語ドキュメント lint（textlint + prh）
pnpm check:external-urls # 実行時ソースの外部 URL 検査
pnpm test:e2e            # Chrome / Edge のローカル E2E
```

## PC 版のビルドと起動

次のコマンドで `dist/desktop` を作り、固定 URL のローカルサーバーを起動します。

```bash
pnpm build:desktop
pnpm serve:local
```

起動後、既定ブラウザで `http://127.0.0.1:4280/` が開きます。
終了するには、起動したコンソールで `Ctrl+C` を押します。
ポート 4280 を別のプロセスが使用している場合、保存データのオリジンを維持するため、別のポートへは自動変更しません。

Windows では `dist/desktop/start-qc-compass.bat` をダブルクリックしても起動できます。
管理者権限は不要です。
配布用フォルダを移動しても、バッチは自身の位置を基準に `app` と `server` を参照します。

## ライセンス

未確定（[LICENSE](LICENSE) は PLACEHOLDER）。決定は [docs/decisions/](docs/decisions/) に記録する。
