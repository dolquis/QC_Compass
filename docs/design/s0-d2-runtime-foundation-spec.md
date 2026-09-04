---
title: "実行基盤 spec（S0-D2） — QC Compass"
version: "0.4-draft"
date: "2026-07-30"
language: "ja-JP"
status: "living"
---

# 実行基盤 spec（S0-D2）

## 1. 本書の位置づけ

本書は、ローカル起動からビルド成果物、UI シェルの骨格までの実行基盤を、実装タスクが着手できる粒度まで確定する設計文書である（Linear DEV-645、`docs/design/task-breakdown.md` 5 章の S0-D2）。

読者は下流の実装タスクである S0-I1（monorepo scaffold、DEV-624）、S0-I4（`serve-local.mjs` と `build:desktop`、DEV-650）、S0-I5（UI シェル最小と教材画面、DEV-651）である。
これらは本書だけを見て着手できることを受入条件としている。

要件の正典は `docs/project/requirements.md`、技術構成の正典は `docs/project/technical-spec.md` であり、本書は両者を参照して**決定を追加するだけ**で再定義しない。
本書が決めるのは、正典が「例」「案」「方針」として示した箇所のうち、実装が一意に決まらない部分である。
進捗と状態は書かない（正典は Linear。`AGENTS.md`「Linear・ブランチ・PR」）。

## 2. スコープ

### 2.1 本書で確定する範囲

1. `scripts/serve-local.mjs` の仕様（bind、固定ポート、パス解決、MIME、ヘッダー、エラー応答、終了）
2. 固定ポートが使用中のときの挙動（`LOC-PORT-001` の表示内容と終了手順）
3. CSP と HTTP ヘッダーの値、供給元、S6 で縮小するための条件
4. `dist/desktop` のレイアウトと `build:desktop` の手順、`VERSION.json` の 4 バージョン
5. UI シェル最小構成（グローバルナビ、数式表示レベル 4 段階、バージョン表示、初期状態へ戻す）
6. 状態の分割（URL 共有可能な状態、一時 UI 状態、教材状態、永続設定の置き場）

### 2.2 本書で確定しない範囲

| 対象 | 扱い |
|---|---|
| コンテンツスキーマ、`AnalysisResult<T>`、Web Worker 境界の型 | S0-D1（DEV-623）で確定する |
| `tests/golden/` の構成と期待値 JSON の書式 | S0-D3（DEV-646）で確定する |
| 検索、Excel バージョン選択、レシピ、自分のデータ分析の UI | S1 以降。S0 では画面に出さない（9.7） |
| Go 製ランチャー EXE の仕様 | フェーズ3（技術仕様書 15.3、ADR-008） |
| iOS 単一 HTML 版のビルド | フェーズ2（技術仕様書 16 章） |
| 本体 OSS ライセンスの確定 | HG-1（人間判断。影響範囲は 12 章に記載） |

### 2.3 決定一覧

| ID | 決定 | 根拠 |
|---|---|---|
| D2-01 | ローカルサーバーは Node 24 LTS の標準モジュールだけで書き、依存パッケージを持たない | FR-COM-003、技術仕様書 19.2 |
| D2-02 | bind は `127.0.0.1` の literal、ポートは 4280 固定、`localhost` を URL に使わない | 技術仕様書 15.1、15.2 |
| D2-03 | 配信ルートは `dist/desktop/app`。`app/` の外は配信しない | FR-LOC-004、技術仕様書 19.2 |
| D2-04 | 許可メソッドは GET と HEAD のみ。拡張子は allowlist 方式で、一覧外は 404 | 技術仕様書 19.1 |
| D2-05 | ポート使用中は `LOC-PORT-001` を表示して終了コード 2 で終わる。別ポートへ変更しない | FR-LOC-003、技術仕様書 15.2 |
| D2-06 | CSP と付随ヘッダーは `scripts/http-headers.mjs` を単一の供給元とし、HTTP ヘッダーと `<meta>` の両方へ同じ値から生成する | FR-LOC-004、技術仕様書 17.1、17.2 |
| D2-07 | URL で共有する状態は location hash で表現する（ADR-010） | FR-LOC-004、技術仕様書 16 章 |
| D2-08 | Vite の `base` は `./` とし、`dist/desktop/app` をどのサブディレクトリへ置いても動く | FR-LOC-004 |
| D2-09 | `serve-local.mjs` は `dist/desktop/server/` へ複製して配布物に同梱する | FR-LOC-001、FR-LOC-006 |
| D2-10 | 4 バージョンの供給元はルート `versions.json` と 2 つの `package.json`。UI へはビルド時定数として渡し、実行時に読み込まない | FR-COM-004、技術仕様書 21.5 |
| D2-11 | 開発サーバーも `127.0.0.1:4280` を `strictPort` で使い、開発と配布で IndexedDB のオリジンを一致させる | 技術仕様書 15.2 |
| D2-12 | 数式表示レベルは `none` / `diagram` / `practical` / `detailed` の 4 値。既定は `diagram` | FR-COM-007、要件 11.5 |
| D2-13 | 「初期状態へ戻す」は教材状態だけを戻す操作とし、永続設定と保存データを消さない | FR-COM-005、FR-SAV-007 |
| D2-14 | 永続設定は IndexedDB の `settings` ストアだけに置き、`localStorage` を使わない | 技術仕様書 14.1、14.3 |
| D2-15 | 教材の数値データは ES モジュールとしてバンドルし、実行時に `fetch` しない | FR-COM-003、技術仕様書 16 章 |
| D2-16 | `style-src 'unsafe-inline'` は S0 で許可し、縮小条件を 6.4 の一覧で管理する | 技術仕様書 17.1 |
| D2-17 | ビルド出力の外部 URL は置き場所で機械的に判別する。参考資料 URL は専用チャンクにのみ許し、ほかの出力では全面禁止する | FR-COM-003、技術仕様書 19.3 |
| D2-18 | パスの境界検査は、`index.html` への読み替え後の最終ファイルパスに対して `realpath` で行う | 技術仕様書 19.1 |

---

## 3. 起動経路の全体像

```text
start-qc-compass.bat（dist/desktop 直下。ダブルクリック）
  ↓ node の存在確認（無ければ案内して終了コード 9）
  ↓ node server/serve-local.mjs
      ・127.0.0.1 のみに bind、固定ポート 4280
      ・app/ の静的ファイルを配信
      ・ディレクトリ一覧禁止、パストラバーサル防止
      ・MIME allowlist と CSP を含むヘッダー付与
  ↓ ポート使用中なら LOC-PORT-001 を表示して終了コード 2
  ↓ 起動成功後、既定ブラウザで http://127.0.0.1:4280/ を開く
  ↓ 終了は Ctrl+C またはコンソールウィンドウを閉じる
```

開発時の経路は 2 つある。
`pnpm dev` は Vite 開発サーバーを `127.0.0.1:4280` で起動し、`pnpm serve:local` はビルド済みの `dist/desktop/app` を `serve-local.mjs` で配信する。
どちらも同じオリジンを使うため、IndexedDB に入った設定は開発とビルド成果物のあいだで引き継がれる（D2-11）。
両者を同時に起動できないのは意図した挙動であり、後から起動した側は `LOC-PORT-001` 相当のエラーで止まる。

## 4. `serve-local.mjs` の仕様

### 4.1 実行形態

- Node 24 LTS の ESM とし、`node:http`、`node:fs`、`node:path`、`node:url`、`node:child_process`（ブラウザ起動）だけを使う（D2-01）。
- 引数は `--root <dir>`（既定は後述の探索結果）と `--port <n>`（既定 4280）と `--no-open` の 3 つに限る。
- `--port` を受け付けるのは、ポート衝突の切り分けと将来の検証のためである。既定値以外を使うと IndexedDB のオリジンが変わり保存データが見えないため、既定以外を指定した場合は警告行を出す。
- 配信ルートの既定値は、スクリプト位置から順に `../app`（配布物の `dist/desktop/server/` 配置）、リポジトリルートからの `dist/desktop/app`（開発時）を探索し、最初に存在したものを使う。
- どちらも存在しない場合は、`pnpm build:desktop` を促すメッセージを出して終了コード 3 で終わる。

### 4.2 リクエストの受け付け

検査は次の表の上から順に行う。
境界検査と拡張子の検査を、`index.html` への読み替えより後ろに置くのは、**実際に読むファイルのパスが確定してから検査する**ためである。
ディレクトリだけを検査して読み替え後のファイルを検査しない順序にすると、配信ルート内の実ディレクトリに置かれた `index.html` のシンボリックリンク（Windows では junction や symlink）を経由して、ルート外のファイルを配信できてしまう。

| 順 | 条件 | 応答 |
|---:|---|---|
| 1 | メソッドが GET または HEAD 以外 | 405、`Allow: GET, HEAD` |
| 2 | `Host` ヘッダーが `127.0.0.1:<port>` 以外 | 421 |
| 3 | リクエストターゲットのデコードに失敗、または NUL を含む | 400 |
| 4 | パスに `\` またはデコード後の `..` セグメントを含む | 403 |
| 5 | 文字列として解決した候補パスが配信ルートの外 | 403 |
| 6 | 候補パスが存在しない | 404 |
| 7 | 候補パスがディレクトリ（末尾 `/` の有無を問わない） | 直下の `index.html` を新しい候補パスにする。無ければ 404。読み替えは 1 回だけ行い、`index.html` が再びディレクトリなら 404 |
| 8 | 確定した最終ファイルパスの `fs.realpath` が配信ルートの外、またはルート自身の `realpath` の外 | 403 |
| 9 | 最終ファイルパスが通常ファイルでない（ディレクトリ、デバイス、FIFO 等） | 404 |
| 10 | 最終ファイルパスの拡張子が MIME allowlist の外 | 404 |
| 11 | 上記以外 | 200（HEAD は本文なし） |

表の 8 行目は、`index.html` への読み替えが起きた場合も含めて**必ず最終ファイルパスに対して**行う。
`open` してから `fstat` で確認する形にすると、検査と読み出しのあいだでリンクを差し替えられる余地が減る。実装がこの形を採る場合も、判定内容は変えない。

`Host` の検査は、DNS rebinding でブラウザからループバックへリクエストを送られる経路を塞ぐために置く（技術仕様書 19.1 の「ローカルサーバーの外部公開」）。
ループバックだけに bind しているため外部ホストからは接続できないが、ブラウザ経由の経路は bind だけでは閉じない。

パス解決の手順を実装順に固定する。

1. リクエストターゲットから `?` 以降を落とす。
2. `decodeURIComponent` を try / catch で呼び、失敗は 400。
3. `\0` を含む、または `\` を含む場合は拒否する。Windows では `\` が区切り文字として解釈されるためである。
4. デコード後の文字列を `/` で分割し、`..` に一致するセグメントが 1 つでもあれば 403。正規化で打ち消される場合も含めて拒否する。`%2f` のデコードによって後から生じたセグメントも同じ検査にかかるよう、分割はデコードの後に行う。
5. `path.resolve(root, '.' + path.posix.normalize(decoded))` を候補パスとし、`candidate === root` または `candidate.startsWith(root + path.sep)` を満たさない場合は 403。
6. 候補パスを `fs.stat` で調べる。存在しなければ 404。ディレクトリなら候補パスを `path.join(candidate, 'index.html')` へ 1 回だけ読み替える。読み替え後も存在しない、またはディレクトリのままなら 404。
7. ここで確定した最終ファイルパスに対して `fs.realpath` を呼び、配信ルートの `fs.realpath` を基準に 5 と同じ境界検査を行う。満たさない場合は 403。
8. 最終ファイルパスが通常ファイルでなければ 404。

境界検査を最終ファイルパスに対して行うのは、`index.html` への読み替えでリンクを踏み得るためである。
ディレクトリだけを検査して読み替え後を検査しないと、配信ルート内の実ディレクトリに置かれた `index.html` のシンボリックリンクからルート外のファイルを配信できる。
比較の基準にルートの `realpath` を使うのは、配信ルート自身がリンク経由で指定された場合に、正当なファイルまで 403 にしないためである。

上の手順 4 と手順 5 と手順 7 は役割が違う。
手順 4 は上位ディレクトリを指す意図のあるリクエストを入口で落とし、手順 5 は文字列としての解決結果を、手順 7 はファイルシステム上の実体を、それぞれ配信ルートの内側に閉じ込める。
入口の検査だけに頼らないのは、符号化と正規化の組み合わせを数え上げる形の防御は漏れやすいためである。

ディレクトリ一覧は生成しない。
末尾スラッシュの有無で 301 リダイレクトを返す実装にしないのは、`Location` をリクエストパスから組み立てる箇所を作らないためである。

### 4.3 MIME allowlist

allowlist にない拡張子を 404 にするのは、配布物へ意図しない種類のファイルが混入したまま配信される事故を防ぐためである（D2-04）。
`build:desktop` の検査（7.3）が `app/` の内容をこの一覧に照合するので、両者は同じ定義を参照する。

| 拡張子 | Content-Type |
|---|---|
| `.html` | `text/html; charset=utf-8` |
| `.js`, `.mjs` | `text/javascript; charset=utf-8` |
| `.css` | `text/css; charset=utf-8` |
| `.json` | `application/json; charset=utf-8` |
| `.svg` | `image/svg+xml; charset=utf-8` |
| `.png` | `image/png` |
| `.webp` | `image/webp` |
| `.ico` | `image/x-icon` |
| `.woff2` | `font/woff2` |
| `.csv` | `text/csv; charset=utf-8` |
| `.txt` | `text/plain; charset=utf-8` |

`.map` を含めないのは、`build:desktop` が source map を出力しないためである（7.2）。
音声、動画、`.wasm` は S0 の配布物に存在しない。
将来 WASM を採用する場合は、この表と CSP の `script-src` を同じ PR で更新する。

### 4.4 応答ヘッダー

すべての応答に 6.2 のセキュリティヘッダーを付ける。
本文を返す応答には `Content-Type` と `Content-Length` を付け、`fs.createReadStream` で本文を流す。
`ETag` と `Last-Modified` は付けない。`Cache-Control: no-cache` を使う方針（技術仕様書 17.1）と組み合わせたときに、更新後の古い応答が残る経路を作らないためである。

### 4.5 ログと終了

- 起動時に、配信ルートの絶対パス、URL、終了方法の 3 行を出す。
- リクエストごとに、時刻、メソッド、ステータス、パスを 1 行で出す。クエリ文字列と読み込んだデータの内容は出さない（技術仕様書 22.1）。
- ファイルへは書かない。診断が必要な場合は利用者がコンソール出力を保存する。
- `SIGINT` と `SIGTERM` で `server.close()` を呼び、終了メッセージを出して終了コード 0 で終わる。
- 終了方法（`Ctrl+C` またはコンソールウィンドウを閉じる）は起動時のメッセージと `README.html` の両方へ書く（FR-LOC-005）。

終了コードを次のとおり固定する。バッチと将来の検証スクリプトが分岐に使う。

| コード | 意味 |
|---:|---|
| 0 | 正常終了 |
| 1 | 想定外のエラー |
| 2 | 固定ポート使用中（`LOC-PORT-001`） |
| 3 | 配信ルートが見つからない（未ビルド） |
| 4 | `EACCES` などポートを開けない権限の問題 |

## 5. 固定ポート使用中の挙動

`listen` の `EADDRINUSE` を捕捉し、次の内容を標準エラー出力へ出して終了コード 2 で終わる（D2-05）。
文面は要件 11.5 の「原因、影響、対処をセットで表示する」に合わせ、原因、なぜ別ポートにしないか、確認方法、対処の順に並べる。

```text
[LOC-PORT-001] ポート 4280 は既に使用されているため、QC Compass を起動できませんでした。

このアプリは保存データ（設定と履歴）を http://127.0.0.1:4280 というオリジンに紐づけて保存します。
別のポートで起動すると別オリジンになり、これまでの保存データが見えなくなるため、自動では変更しません。

使用中のプロセスを確認する:
  netstat -ano | findstr :4280
  tasklist /FI "PID eq <上で表示された PID>"

対処:
  1. すでに QC Compass が起動している場合は、ブラウザで http://127.0.0.1:4280/ を開いてください。
  2. 別のアプリが使用している場合は、そのアプリを終了してから再実行してください。
     終了できない場合: taskkill /PID <PID>
  3. 一時的に別のポートで確認したいときは --port を指定できますが、保存データは引き継がれません。
```

`--port` を指定した場合は、文面の `4280` を指定値へ置き換える。
`EACCES` と `EADDRNOTAVAIL` は別メッセージとし、`LOC-PORT-001` を流用しない。原因が異なるものに同じコードを与えると診断が濁るためである。

すでに起動しているのが QC Compass 自身かどうかを健全性エンドポイントで判定する案は、S0 では採らない。
配信面に GET で応答する経路を増やさずに済み、上の対処 1 で利用者が同じ結論へ到達できるためである。
技術仕様書 15.3 の `/health` はフェーズ3 のランチャー案に属する。

### 5.1 起動バッチ

`start-qc-compass.bat` の要件を次のとおり固定する（FR-LOC-001）。

- `node --version` が失敗した場合は、Node.js が必要である旨と入手方法の案内を表示して終了コード 9 で止まる（バッチ自身の終了コードであり、4.5 のサーバー側の表とは別系統である）。
- 管理者権限を要求しない。`runas` や UAC 昇格を使わない。
- 作業ディレクトリをバッチの位置（`%~dp0`）へ移してから `node server\serve-local.mjs` を実行する。
- サーバーの終了コードが 0 以外のときは `pause` でウィンドウを残す。エラー文面を読めないまま閉じるのを防ぐためである。
- ブラウザは `serve-local.mjs` 側が `listen` 成功後に開く。バッチからは開かない。起動失敗時に空のタブが開くのを避けるためである。
- ブラウザの指定は既定ブラウザとする。Chrome と Edge を明示指定する分岐は、ポリシーで `--app` などが制限される環境の判断を含むため S8 の配布方式検討（HG-5）まで置かない。

## 6. CSP と HTTP ヘッダー

### 6.1 供給元を 1 か所にする

CSP と付随ヘッダーの値は `scripts/http-headers.mjs` だけが持つ（D2-06）。
このモジュールは次の 3 つを公開する。

- `CSP_DIRECTIVES`：ディレクティブ名から値の配列への対応
- `buildCsp(options)`：`options.forMeta` が真のとき、`<meta>` で無効なディレクティブを除いた文字列を返す
- `SECURITY_HEADERS`：CSP 以外のヘッダー名と値

`serve-local.mjs` は HTTP ヘッダーとして、Vite のビルドプラグインは `index.html` の `<meta http-equiv="Content-Security-Policy">` として、同じ定義から値を得る。
静的ホスティングへ `app/` を置く場合はヘッダーを設定できないことがあるため、`<meta>` 側だけでも CSP が効く状態にしておく（FR-LOC-004）。

ブラウザは複数の CSP を交差させて適用する。
`<meta>` 側は HTTP ヘッダー側と共有するディレクティブの値が同一で、`frame-ancestors` を持たないだけなので、`serve-local.mjs` 経由での実効ポリシーはヘッダー側と一致する。

### 6.2 S0 で使う値

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Cross-Origin-Resource-Policy: same-origin
Cache-Control: no-cache
```

技術仕様書 17.1 の例をそのまま採用する。
各ディレクティブが S0 で必要な理由を記録しておく。理由が消えた時点で削れるようにするためである。

| ディレクティブ | S0 での必要性 |
|---|---|
| `img-src` の `data:` と `blob:` | グラフの PNG 書き出し（FR-SAV-005）と Canvas の `toDataURL` |
| `worker-src` の `blob:` | フェーズ2 の Blob Worker 起動（技術仕様書 10.4）。S0 の実装では使わないが、値を後から広げる差分を作らないため最初から含める |
| `connect-src 'self'` | 外部通信ゼロ（FR-COM-003）を CSP 側でも担保する。S0 の実装は `fetch` を使わない（D2-15） |
| `base-uri 'none'` | `<base>` の注入を禁止する。相対パス配置（D2-08）と両立する |
| `object-src 'none'` | プラグイン埋め込みを禁止する |

`meta` で無効なディレクティブは `frame-ancestors`、`report-uri`、`sandbox` である（技術仕様書 17.2）。
`buildCsp({forMeta: true})` はこの 3 つを除外する。

### 6.3 `report-only` を置かない

S0 では `Content-Security-Policy-Report-Only` を併用しない。
違反レポートの送信先が必要になり、外部通信ゼロの原則と衝突するためである。
違反の検出は S0-I6 の E2E で行い、ブラウザコンソールに CSP 違反が 1 件も出ないことを確認する。

### 6.4 `style-src 'unsafe-inline'` の縮小条件

`style-src` から `'unsafe-inline'` を落とすには、次のすべてが満たされる必要がある（D2-16）。
S6 の品質仕上げでこの一覧を点検し、残件が無くなった時点で値を `'self'` へ縮小する。

1. React コンポーネントの `style` 属性による動的スタイルを、CSS Variables とクラスの切り替えへ寄せている。CSP3 では `style` 属性は `style-src-attr` に落ち、指定が無い場合は `style-src` を継承する。
2. グラフライブラリがコンテナへ挿入するインラインスタイルを許容しない構成になっている（ECharts を採用する場合は要検証）。
3. ビルド出力の `index.html` と JavaScript チャンクに、インラインの `<style>` 要素と `style` 属性が残っていない。

`http-headers.mjs` の `style-src` の行には、この節を指す短いコメントを置く。
S6 の担当が値の意味を再調査せずに縮小できるようにするためである。

## 7. `dist/desktop` レイアウトと `build:desktop`

### 7.1 レイアウト

```text
dist/desktop/
├─ start-qc-compass.bat
├─ server/
│  └─ serve-local.mjs          scripts/serve-local.mjs の複製（D2-09）
├─ app/                        静的ファイルのみ。ここだけを静的ホスティングへ置ける
│  ├─ index.html
│  ├─ favicon.ico
│  └─ assets/
│     ├─ *.js                  エントリと遅延読み込みチャンク
│     ├─ *.css
│     └─ *.woff2               同梱フォント（外部フォントを参照しない）
├─ sample-data/                教材と読み込み確認用の CSV
├─ LICENSES.html
├─ VERSION.json
└─ README.html
```

技術仕様書 21.2 の構成に `server/` を加えている。
配布物は Node.js のあるマシンでバッチから起動する形（技術仕様書 15.1）であり、サーバースクリプトを同梱しないと ZIP 差し替えによる更新（FR-LOC-006）が成立しないためである。
`app/` の中に置かないのは、静的ホスティングへ配置する単位を `app/` の中身だけに保つためである（FR-LOC-004）。

教材の本文とデータは `assets/` の JavaScript チャンクへバンドルする（D2-15）。
実行時に JSON を `fetch` しないため、外部通信ゼロの検査が「ネットワーク要求が 0 件」という単純な形になり、フェーズ2 の `file://` 起点でもそのまま動く。

### 7.2 `build:desktop` の手順

`scripts/build-desktop.mjs` は次の順に実行し、いずれかが失敗した場合は非 0 で終了する。

1. `dist/desktop` を削除して作り直す。
2. `pnpm validate:content` を実行する（コンテンツ品質ゲート。技術仕様書 7.5）。
3. `vite build` を実行する。出力先は `dist/desktop/app`、`base` は `./`、`build.sourcemap` は `false`、`build.assetsDir` は `assets` とする。
4. `sample-data/` を複製する。
5. `versions.json` と 2 つの `package.json` から `VERSION.json` を生成する（8 章）。
6. `README.html` と `LICENSES.html` を生成する。
7. `scripts/serve-local.mjs` を `dist/desktop/server/` へ、`scripts/templates/start-qc-compass.bat` を `dist/desktop/start-qc-compass.bat` へ複製する。
8. 7.3 の検査を実行する。

`build.sourcemap` を `false` にするのは、配布物の容量と、MIME allowlist に `.map` を入れない判断（4.3）を一致させるためである。
開発時のデバッグは `pnpm dev` の開発サーバーで行う。

### 7.3 ビルド後の検査

`build:desktop` の最後に次を検査する。
S0-I6 の外部通信ゼロ検査（DEV-652）はこの検査を E2E 側から再利用する。

| 検査 | 失敗条件 |
|---|---|
| 拡張子 | `app/` 以下に MIME allowlist（4.3）外の拡張子がある |
| 外部参照 | 7.4 の規則に反する `http://` または `https://` の出現がある |
| CSP | `app/index.html` に `<meta http-equiv="Content-Security-Policy">` が無い、または `buildCsp({forMeta: true})` と一致しない |
| 絶対パス | `index.html` の `src` と `href` に `/` 始まりのパスがある（相対配置の破綻） |
| バージョン | `VERSION.json` の 4 フィールドが揃っていない、または形式が合わない |

### 7.4 外部 URL の判別規則

参考資料の出典 URL と、実際に通信を起こし得る参照とを、文字列の見た目で区別することはできない。
`https://` を「出典表記なら可」と人間の意図で許すと、外部 asset、`fetch`、遷移先 URL も同じ形で検査を通過し、FR-COM-003 のビルド時防衛線が成立しない。
そこで**置き場所によって機械的に区別する**。判定に文脈の推測を使わない。

| 対象 | 規則 |
|---|---|
| `app/index.html`、CSS、参考資料チャンク以外の JS | `https?://` の出現を 0 件とする。例外は次の行の名前空間 URI のみ |
| DOM 名前空間 URI | SVG の `http://www.w3.org/2000/svg`、XLink の `http://www.w3.org/1999/xlink`、MathML の `http://www.w3.org/1998/Math/MathML`、XML の `http://www.w3.org/XML/1998/namespace` の完全一致に限り許可する。前方一致や同一ホストの別パスは許可しない |
| ループバック URL | `http://127.0.0.1:4280` の完全一致に限り許可する。外部宛の通信を生じないためであり、リンクにはしない（下の DOM 検査で担保） |
| 参考資料の URL | 専用チャンク `app/assets/references-*.js` にだけ置く。ほかの出力に現れた時点で失敗とする |

参考資料チャンクは Vite の `build.rollupOptions.output.manualChunks` で固定名の 1 チャンクへ切り出す。
このチャンクは `export default` のデータのみで構成し、関数と副作用を持たない。
チャンク判定には、リポジトリの `content/` を基準とした相対モジュールパスだけを使う。
チェックアウト先の親ディレクトリ名は判定に含めない。
`references[].url` をバンドルへ渡す処理は、`content/` 配下で `reference` または `references` から始まる名前の専用モジュールへ集約する。
チャンク内の URL は、`validate:content` が読むコンテンツスキーマの `references[].url` の集合と完全に一致することを検査する（集合が一致しない場合は失敗）。
これにより、ビルド出力に現れてよい外部 URL は「コンテンツとして人間がレビューした出典」だけに限定される。

置き場所の規則だけでは、その URL が実行可能な参照として使われないことまでは保証できない。
そこで S0-I6 の E2E で、描画後の DOM に外部宛の参照属性が無いことを確認する。
`a[href^="http"]`、`[src^="http"]`、`link[href^="http"]`、`form[action^="http"]` のいずれも 0 件であることを条件とする（出典はテキストノードとして表示する。技術仕様書 19.3）。

規則の実効性は負例で確かめる。
次の 3 つを検査の受入条件として持つ（実装は fixture を一時的に混ぜて検査が失敗することを確認するテストとする）。

1. 通常の JS チャンクに `fetch("https://example.com")` を含む fixture を混ぜると、外部参照検査が失敗する。
2. 参考資料チャンクに、コンテンツスキーマ由来でない URL を 1 件加えると、集合の一致検査が失敗する。
3. 出典 URL を `<a href>` として描画するコンポーネントを入れると、DOM 検査が失敗する。

## 8. `VERSION.json` と 4 バージョン

### 8.1 供給元

| フィールド | 供給元 | 形式 | 更新契機 |
|---|---|---|---|
| `appVersion` | ルート `package.json` の `version` | Semantic Versioning | リリース時 |
| `contentVersion` | ルート `versions.json` の `contentVersion` | `YYYY.MM.<連番>` | コンテンツの追加と改訂時 |
| `analysisEngineVersion` | `packages/analysis-core/package.json` の `version` | Semantic Versioning | 計算の追加と定義変更時 |
| `workspaceSchemaVersion` | ルート `versions.json` の `workspaceSchemaVersion` | 整数 | ワークスペース JSON の構造変更時 |

`contentVersion` と `workspaceSchemaVersion` をルートの `versions.json` に置くのは、`package.json` の `version` と意味が違う値を同じ場所に混ぜないためである。
`scripts/versions.mjs` が 4 つを 1 つのオブジェクトへまとめ、`VERSION.json` の生成と Vite の `define` の両方がこの関数を呼ぶ。

```json
{
  "appVersion": "0.1.0",
  "contentVersion": "2026.07.1",
  "analysisEngineVersion": "0.1.0",
  "workspaceSchemaVersion": 1
}
```

### 8.2 UI への渡し方

Vite の `define` で `__QC_VERSIONS__` を注入し、UI はこの定数を読む（D2-10）。
実行時に `VERSION.json` を `fetch` しないのは、`file://` 起点のフェーズ2 で失敗する経路を最初から作らないためである。
型は `apps/web/src/types/globals.d.ts` で宣言し、Vitest 側も同じ `define` を使う。

`VERSION.json` は配布物の中で人間とリリース手順が読む値として残す（技術仕様書 21.4 のチェックサムと更新履歴の対応付けに使う）。

`workspaceSchemaVersion` は S0 で書き出し処理を持たないが、値としては最初から表示する。
バージョン表示（FR-COM-004）が要求するのはアプリとコンテンツと計算エンジンの 3 つであり、ワークスペース版は 14.3 の移行判定に使う値として並べる。

## 9. UI シェル最小構成

### 9.1 画面骨格

技術仕様書 12.2 の PC レイアウトを S0 の最小形へ落とす。

```text
AppShell
├─ SkipLink（本文へ移動）
├─ AppHeader
│  ├─ アプリ名（ホームへのリンク）
│  ├─ GlobalNav（ホーム / 直感ラボ / 情報と設定）
│  └─ FormulaLevelSelect（数式表示レベル 4 段階）
├─ main（id="main"）
│  └─ ルートごとの画面
│     ├─ HomeView
│     ├─ LessonListView
│     ├─ LessonView（Left: 操作 / Center: 図 / Right: 指標と解釈）
│     └─ SettingsView
└─ AppFooterDrawer（Excel 数式と詳細。教材画面でのみ開く）
```

`apps/web/src` の構成を次のとおり固定する。

```text
src/
├─ main.tsx
├─ shell/          AppShell, AppHeader, GlobalNav, FormulaLevelSelect, AppFooterDrawer
├─ routing/        hash ルーターと経路定義
├─ state/          FormulaLevelProvider, 教材状態の reducer
├─ persistence/    IndexedDB アクセスと settingsStore
├─ features/
│  └─ lessons/     Lesson Runtime と教材「平均と中央値」の画面
├─ styles/         tokens.css とグローバルスタイル
└─ types/          globals.d.ts
```

スタイルは `styles/tokens.css` の CSS Variables とコンポーネント単位の CSS ファイルで書く。
CSS-in-JS を使わないのは、6.4 の縮小条件 1 と 3 を満たしやすくするためである。

### 9.2 ナビゲーションと経路

| 経路 | 画面 | S0 の内容 |
|---|---|---|
| `#/` | HomeView | 教材への入口と、このアプリが何をするかの短い説明 |
| `#/labs` | LessonListView | 教材一覧（S0 は 1 件） |
| `#/labs/mean-median` | LessonView | 教材「平均と中央値」 |
| `#/settings` | SettingsView | バージョン表示、数式表示レベル、診断情報 |

経路は location hash で表す（D2-07、ADR-010）。
未知の hash はホームへ寄せ、画面上に「指定された画面が見つからないためホームを表示した」旨を出す。
黙ってホームを表示すると、共有された URL の誤りに気付けないためである。

グローバルナビは `<nav>` と `<ul>` で組み、現在位置を `aria-current="page"` で示す。
色だけで現在位置を表さない（要件 11.4）。

### 9.3 数式表示レベル

4 段階の識別子と表示名を次のとおり固定する（D2-12、FR-COM-007）。

| 識別子 | 表示名 | 表示内容 |
|---|---|---|
| `none` | 数式なし | 言葉と図だけで説明する |
| `diagram` | 図解 | 図に記号と対応を書き添える |
| `practical` | 実務式 | 現場で使う形の式と Excel 関数を示す |
| `detailed` | 詳細 | 定義式、前提、統計的背景を示す |

既定値は `diagram` とする。
要件 11.5 が専門用語を前面に出さないことを求める一方で、`none` を既定にすると教材の図と記号の対応が読み取れず、FR-LAB-001 の「理由」の段が薄くなるためである。

4 値は `none` < `diagram` < `practical` < `detailed` の順序を持つ。
レベルは `FormulaLevelProvider` が保持し、`useFormulaLevel()` で読む。
教材のコンテンツ側は、各ブロックに「このブロックを表示する最小レベル」を持ち、UI はその最小レベルが現在のレベル以下であるブロックだけを表示する。
ブロックの表現は S0-D1 のコンテンツスキーマに属するため、本書では UI 側の読み取り規則だけを固定する。

切り替えはヘッダーの `FormulaLevelSelect` から行い、変更は即時に反映して永続設定へ書く（10.1 のバケツ 5）。

### 9.4 バージョン表示と診断

`SettingsView` に次を表示する（FR-COM-004、技術仕様書 22.2）。

- 4 バージョン（`__QC_VERSIONS__` の全フィールドをラベル付きで）
- ブラウザの User Agent、`isSecureContext`、Web Worker の利用可否、IndexedDB の利用可否
- IndexedDB が使えない場合は `STORE-IDB-001` と、設定が保存されない旨

診断情報の書き出しボタンは S0 では作らない。
必要な値は画面に表示されており、S0 の検証（PoC-1）は目視で足りるためである。

### 9.5 「初期状態へ戻す」の定義

`LessonView` に「初期状態へ戻す」を置く（FR-COM-005）。
この操作が戻すものと戻さないものを次のとおり固定する（D2-13）。

| 対象 | 挙動 |
|---|---|
| 教材状態（スライダー値、データ点、予想） | 教材定義の初期値へ戻す |
| 選択中の例データパターン | 教材定義の既定パターンへ戻す |
| 開いているタブ、パネルの開閉 | 変えない |
| 数式表示レベルなどの永続設定 | 変えない |
| IndexedDB の保存データ | 消さない |

保存データの全削除（FR-SAV-007）は別の操作であり、確認を伴う破壊的操作として S5 のワークスペース実装と合わせて置く。
同じ画面に似た名前の破壊的操作を並べると誤操作しやすいため、S0 では「初期状態へ戻す」だけを持つ。
この操作は破壊的ではないため確認ダイアログを出さない。取り消し（FR-COM-006 は Should）は S1 以降に置く。

### 9.6 S0 のアクセシビリティ最低線

要件 11.4 のうち、S0 で満たす項目を受入条件として固定する。
残りは S6 のアクセシビリティ試験で扱う。

- キーボードだけでナビゲーション、数式表示レベルの切り替え、教材のスライダー操作、初期状態へ戻す操作ができる。スライダーは `input[type="range"]` を使い、矢印キーで動く。
- フォーカスリングをトークンで定義し、`:focus-visible` で必ず見える。
- 変化した指標は、色に加えて増減の矢印と語（増加、減少）で示す（技術仕様書 11.3、FR-LAB-004）。
- グラフには要約文と表形式の代替を付ける（技術仕様書 11.5 の方針を S0 の 1 教材で満たす）。
- 操作対象は 44 × 44 CSS ピクセル以上とする。
- `prefers-reduced-motion: reduce` のとき、ハイライトのアニメーションを即時表示へ切り替える。
- 文字拡大 200% で主要操作ができる（横スクロールで操作不能にならない）。

### 9.7 S0 で作らないもの

次は画面に出さない。
未実装の入口を置くと、動かない機能を利用者が触ることになるためである。

- グローバル検索欄（S3、FR-NAV-*）
- Excel バージョン選択（S1 以降、FR-EXL-*）
- 最近見た項目とお気に入り（S1 以降、FR-SAV-001）
- レシピ、自分のデータ分析、保存と書き出し（S2 以降）
- 取り消しとやり直し（FR-COM-006 は Should）

## 10. 状態の分割

### 10.1 5 つのバケツ

技術仕様書 12.4 の分類に、置き場と生存期間を与える。

| バケツ | 内容 | 置き場 | 生存期間 | URL 反映 |
|---|---|---|---|---|
| 1. URL 共有可能 | 教材 ID、シナリオ ID、タブ | location hash | URL と同じ | する |
| 2. 一時 UI | 開閉、フォーカス、ホバー | コンポーネントの `useState` | マウント中 | しない |
| 3. 教材状態 | スライダー値、データ点、予想 | 教材単位の `useReducer` と Context | 画面滞在中 | しない |
| 4. ワークスペース | 入力データ、分析設定 | S0 スコープ外（S5） | — | しない |
| 5. 永続設定 | 数式表示レベル、将来の Excel 版とアクセシビリティ設定 | IndexedDB の `settings` | 端末に残る | しない |

教材状態を URL に載せないのは、スライダー操作ごとに履歴が増える経路を作らないためである。
教材の状態を共有する機能は S1 以降の要求次第で、その時点でシナリオ ID の粒度で表現する。

大きな配列を React state へ入れない基準を、要素数 1,000 とする（技術仕様書 12.4 の方針の具体化）。
これを超えるデータは専用ストアまたは Web Worker 側に置き、UI へは集計結果だけを渡す。
S0 の教材が扱う点は 20 点程度なので、S0 では通常の state で足りる。

### 10.2 永続設定の保存

`qc-compass-db` の `settings` ストアだけを S0 で作る（D2-14）。

```ts
// version 1
const DB_NAME = "qc-compass-db";
const DB_VERSION = 1;
// settings: keyPath "key" の object store。{ key: string; value: unknown }
```

- 起動時に `settings` を一括で読み、`FormulaLevelProvider` の初期値へ渡す。読み込み完了までは既定値で描画する。
- 書き込みは `persistence/settingsStore.ts` の 1 か所を通し、300 ms の debounce をかける。
- `localStorage` を使わないのは、保存先を 1 つに保ち、14.3 の移行処理を 1 か所で書けるようにするためである。
- IndexedDB を開けない場合は、メモリ上の設定で動作を続け、`SettingsView` に `STORE-IDB-001` を表示する。設定が保存できないことでアプリ全体が起動しない作りにしない。
- `migrations` ストアを含む他のストアは、必要になった S1 以降のタスクで `DB_VERSION` を上げて追加する。S0 で空のストアを先に作らないのは、使われない移行経路を検証できないままにしないためである。

PoC-1 の「再起動後に設定が残る」は、数式表示レベルを `detailed` へ変えてブラウザとサーバーを再起動し、値が保持されていることで確認する。

---

## 11. 受入条件

下流タスクは、次の一覧をそのままチェックリストとして使える。
`[人間]` を付けた項目は S0-H2（DEV-647）の実機判定で確認する。

### 11.1 S0-I1（monorepo scaffold、DEV-624）

1. ルート `package.json` に `validate:content`、`test`、`test:numerical`、`build:desktop`、`serve:local`、`dev`、`typecheck` が定義されている。うち `validate:content` と `test:numerical` は、`apps/web/package.json` が存在するのに未定義だと CI が明示的に失敗する（`.github/workflows/ci.yml`）。
2. ルートに `versions.json` があり、`contentVersion` と `workspaceSchemaVersion` を持つ（8.1）。
3. `scripts/versions.mjs` が 4 バージョンを返し、`VERSION.json` 生成と Vite の `define` の両方から使われている。
4. `apps/web` の Vite 設定が `base: './'`、`build.outDir: '../../dist/desktop/app'`、`build.sourcemap: false`、`server: { host: '127.0.0.1', port: 4280, strictPort: true }` になっている（D2-08、D2-11）。
5. `apps/web/src` のディレクトリ構成が 9.1 と一致している。
6. `packages/analysis-core` が React と DOM に依存しない（ADR-003）。依存の向きを ESLint の `no-restricted-imports` で機械的に禁止している。
7. 依存バージョンが固定され、`pnpm install --frozen-lockfile` が通る。
8. `pnpm typecheck` と `pnpm test` が空のテストでも成功する。

### 11.2 S0-I4（`serve-local.mjs` と `build:desktop`、DEV-650）

1. `serve-local.mjs` が依存パッケージを持たず、Node 24 LTS の標準モジュールだけで動く。
2. `127.0.0.1:4280` で待ち受け、`0.0.0.0` や `localhost` へ bind しない。
3. 次のリクエストが 4.2 の表どおりに応答する。テストとして自動化する。
   - `GET /` → 200、`text/html; charset=utf-8`
   - `POST /` → 405、`Allow: GET, HEAD`
   - `GET /../../package.json`（正規化されない生のリクエスト行で送る）と `GET /%2e%2e%2f%2e%2e%2fpackage.json` → 403
   - `GET /assets/` → 404（一覧を返さない）
   - `GET /missing.js` → 404
   - `Host: example.com` の `GET /` → 421
   - 配信ルート内に `link-out.html` というルート外ファイルへのシンボリックリンクを置き、`GET /link-out.html` → 403
   - 配信ルート内の実ディレクトリ `linkdir/` に、ルート外ファイルを指す `index.html` のシンボリックリンクを置き、`GET /linkdir/` → 403（読み替え後の最終ファイルにも境界検査が効くことの確認。4.2 の手順 6 と 7）
   - 配信ルート自体をシンボリックリンク経由で指定して起動しても、通常のファイルが 200 で返る（ルートの `realpath` を基準に比較していることの確認）
4. すべての応答に 6.2 の 5 ヘッダーが付く。
5. ポート使用中に 5 章の文面を出し、終了コード 2 で終わる。別ポートで待ち受けない。
6. 配信ルートが無いとき、`pnpm build:desktop` を促して終了コード 3 で終わる。
7. `Ctrl+C` で終了メッセージを出して終了コード 0 で終わる。
8. `build:desktop` が 7.1 のレイアウトを出力し、7.3 の 5 検査すべてを通る。
   - 外部参照検査は 7.4 の置き場所の規則で判定する。参考資料 URL は固定名の参考資料チャンクだけに存在し、その集合がコンテンツスキーマの `references[].url` と一致する。
   - 7.4 の負例 1 と負例 2（通常チャンクへの外部 URL 混入、参考資料チャンクへのスキーマ外 URL 追加）で検査が失敗することをテストで確認する。
9. `dist/desktop/app` をサブディレクトリ配下（例: `/qc/`）に置いて配信しても画面が動く（FR-LOC-004、D2-08）。
10. `dist/desktop` を別のフォルダへ移しても、バッチから起動できる（相対パス解決。FR-LOC-006）。
11. `README.html` に、起動方法、終了方法、ZIP 差し替えによる更新手順、`http://127.0.0.1:4280/` を使う理由が書かれている（FR-LOC-005、FR-LOC-006）。更新前にワークスペース書き出しを案内する画面表示（FR-LOC-007 は Should）は、書き出し機能を作る S5 と合わせるため S0 では文書上の案内だけとする。
12. `[人間]` 管理者権限なしで 10 回連続起動できる。
13. `[人間]` LAN 側の別マシンから `http://<開発 PC の IP>:4280/` へ接続できない。

### 11.3 S0-I5（UI シェルと教材画面、DEV-651）

1. 9.1 の骨格と 9.2 の 4 経路が動き、hash 直接指定で該当画面が開く。
2. 未知の hash でホームへ寄せ、その旨を画面に出す。
3. 数式表示レベルの 4 値が 9.3 の識別子と表示名どおりに切り替わり、教材の表示内容が変わる。
4. 数式表示レベルを変えて再読み込みしても値が保持される（IndexedDB 経由）。
5. `SettingsView` に 4 バージョンと 9.4 の診断項目が表示される。
6. 「初期状態へ戻す」が 9.5 の表どおりに動く。永続設定と保存データを消さない。
7. 状態が 10.1 の 5 バケツのどれかに属し、教材状態が URL と IndexedDB に混入していない。
8. IndexedDB を無効にしたブラウザプロファイルでも画面が動き、`STORE-IDB-001` が表示される。
9. 9.6 のアクセシビリティ項目を満たす。キーボードだけで教材を一周できる。
10. 実行時に外部へのネットワーク要求と同一オリジンへの `fetch` が発生しない（D2-15）。DevTools のネットワークタブが、初期読み込みの静的ファイル以外を記録しない。
11. 描画後の DOM に外部宛の参照属性が無い（7.4）。`a[href^="http"]`、`[src^="http"]`、`link[href^="http"]`、`form[action^="http"]` がいずれも 0 件で、参考資料の出典はテキストノードとして表示される。負例 3（出典を `<a href>` で描画する）で検査が失敗することを確認する。
12. インラインの `<style>` 要素と `style` 属性を新たに増やさない。増やす場合は 6.4 の一覧へ追記する。

---

## 12. 未決事項と人間判断

| 項目 | 扱い |
|---|---|
| 本体 OSS ライセンス（HG-1） | `LICENSES.html` は依存ライブラリの一覧を生成する。本体ライセンスは未確定であり、`README.html` と `LICENSES.html` の本体表記は暫定である旨を書く。確定後に生成内容を差し替える |
| PoC-1 の実機判定（DEV-647） | 11.2 の `[人間]` 2 項目と、再起動後の設定保持、外部通信 0 件を Windows の Chrome と Edge で確認する |
| ブラウザ指定起動（Chrome / Edge の明示指定） | S8 の配布方式検討（HG-5）まで置かない（5.1） |
| `style-src` の縮小 | S6 で 6.4 の 3 条件を点検して縮小する |
| 健全性エンドポイント | フェーズ3 のランチャー案に属する（技術仕様書 15.3） |

新しい技術判断として、URL 共有状態を hash で表現する決定を `docs/decisions/2026-07-27-adr-hash-url-state.md`（ADR-010）に記録した。

## 13. 改訂履歴

| 版 | 日付 | 主な変更 |
|---|---|---|
| 0.1-draft | 2026年7月27日 | 初版。S0-D2 として `serve-local.mjs`、`LOC-PORT-001`、CSP とヘッダー、`dist/desktop` レイアウトと `VERSION.json`、UI シェル最小構成、状態分割、下流 3 タスクの受入条件を確定 |
| 0.2-draft | 2026年7月27日 | PR #6 のレビュー指摘 2 件（P1）を反映。4.2 のパス解決を、`index.html` へ読み替えた後の最終ファイルパスに対して `realpath` 境界検査を行う順序へ変更し（D2-18）、シンボリックリンク経由の負例を 11.2 の自動テストへ追加。7.4 を新設し、ビルド出力の外部 URL を置き場所で機械的に判別する規則（参考資料は専用チャンクのみ、ほかは全面禁止、描画後 DOM の参照属性検査、負例 3 件）を定義（D2-17） |
| 0.3-draft | 2026年7月29日 | PR #11 のレビュー指摘を反映。7.4 の非通信 URL に MathML と XML の名前空間 URI を追加し、参考資料チャンクを `content/` 基準の相対モジュールパスで判定する規則を明記 |
| 0.4-draft | 2026年7月30日 | DEV-685 でローカルと CI のツールチェーンを Node 24 LTS へ統一したため、D2-01、実行形態、S0-I4 の受入条件を更新 |
