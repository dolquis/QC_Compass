# tests/golden — ゴールデンテストの基準値

統計計算の**唯一の防衛線**（`AGENTS.md`「実装上の不変条件」、技術仕様書 24.1）。
仕様の正典は `docs/design/s0-d3-golden-test-spec.md`（S0-D3）であり、本ファイルは入口の要約に留める。

## 構成

| パス | 内容 |
|---|---|
| `schema/golden-case.schema.json` | 期待値 JSON のスキーマ（JSON Schema 2020-12）。仕様上の正 |
| `schema/examples/` | スキーマの正例。採取待ち（pending）と採取後（certified）の形 |
| `sources/` | 取り込んだ外部データの来歴と利用条件 |
| `tools/` | 期待値の導出と検査に使うスクリプト |
| `descriptive/<case-id>/` | 記述統計のケース。`input.csv` と `expected.json` |

## 実行

```bash
pnpm test:numerical      # ランナー（S0-I3 が実装する）
```

## ケースを追加する

1. `descriptive/<case-id>/input.csv` を置く。UTF-8、LF、見出し行あり、**2 列以上**
   （1 列目は `row_id`）。欠損は空セルで表す。
2. `expected.json` を置く。期待値は 10 進**文字列**で書き、JSON の数値にしない。
3. 期待値 1 件ごとに `origin`（出所）と `tolerance`（許容誤差）を必ず持たせる。
4. 検査する。

```bash
pip install jsonschema
python3 tools/validate_golden_cases.py       # 実データの検査
python3 tools/check_schema_examples.py       # スキーマを変更したとき
```

ランナーはディレクトリを走査するデータ駆動であり、ケースを増やしてもコードは変えない。

## 期待値を作るときの要点

- **入力 CSV に書かれた 10 進数から**厳密に導く。倍精度へ丸めた後の値から導かない。
- 期待値の出所は 4 系統（spec 5.3）。実機 Excel から採った値は `capturedBy: "human"` を
  必須とし、AI セッションでは生成しない。
- ばらつきの統計量の許容誤差は、一律の値を置かず**実測から較正**する（spec 5.5.3）。
  Welford 法でも NumAcc4 では有効桁が 8 桁しか残らないため、1e-13 では正しい実装が落ちる。
- 採取待ちのケースは `status: "pending"` と `resolvedBy`（Linear Issue）で先に置ける。
  採る統計量は `kind: "pending"` の期待値として列挙し、値・許容誤差・出所は採取時に埋める。
  引き渡しの前後の形は `schema/examples/` に固定してある。

## S0 分の再生成

```bash
mkdir -p /tmp/nist
for f in PiDigits Lottery Lew Mavro Michelso NumAcc1 NumAcc2 NumAcc3 NumAcc4; do
  curl -sS -o /tmp/nist/$f.dat https://www.itl.nist.gov/div898/strd/univ/data/$f.dat
done
python3 tools/derive_descriptive_expectations.py /tmp/nist
```

生成スクリプトは CI の必須ゲートに含めない（spec 7.4）。CI が検査するのは、
コミットされた生成物でランナーが通ることである。
