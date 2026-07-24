# scripts/ — 開発・ビルドスクリプト（雛形）

技術仕様書 5 章のスクリプト群を実装フェーズで実体化する。

| スクリプト | 内容 | 実体化タイミング |
|---|---|---|
| `serve-local.mjs` | `127.0.0.1:4280` 固定ポートのローカル静的サーバー（15.1〜15.2: ポート使用中は明示エラー、ディレクトリ一覧禁止、パストラバーサル防止、CSP ヘッダー） | S0 縦切り（DEV-623 spec → DEV-624） |
| `validate-content.mjs` | コンテンツスキーマ検証・品質ゲート（7.5） | S0 縦切り |
| `generate-search-index.mjs` | 検索索引のビルド時生成 | S3 |
| `build-desktop.mjs` | PC 版ビルド | S0〜S1 |
| `build-portable.mjs` | 単一 HTML 携帯版ビルド | S7 |
| `package-release.mjs` | リリースパッケージ生成（SHA-256・SBOM・ライセンス一覧） | S6 |
