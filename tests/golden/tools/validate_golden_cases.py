#!/usr/bin/env python3
"""tests/golden の期待値 JSON を検査する。

docs/design/s0-d3-golden-test-spec.md 5 章のスキーマと 7 章の整合規則を、
ランナー（S0-I3 が TypeScript で実装する）とは独立に検査する。生成物を
コミットする前の確認に使い、CI の必須ゲートには数えない。

使い方:
    python3 tests/golden/tools/validate_golden_cases.py
"""

from __future__ import annotations

import csv
import json
import math
import sys
from decimal import Decimal
from pathlib import Path

from jsonschema import Draft202012Validator

GOLDEN_ROOT = Path(__file__).resolve().parent.parent
SCHEMA_PATH = GOLDEN_ROOT / "schema" / "golden-case.schema.json"

# spec 7.2。S0 の descriptive が返す統計量。全件に期待値が要る。
S0_REQUIRED_STATISTICS = {
    "count",
    "missing-count",
    "sum",
    "mean",
    "median",
    "min",
    "max",
    "range",
    "sample-variance",
    "population-variance",
    "sample-stddev",
    "population-stddev",
}


def report(problems: list[str], case_id: str, message: str) -> None:
    problems.append(f"[{case_id}] {message}")


def check_case(path: Path, validator: Draft202012Validator, problems: list[str]) -> str:
    case = json.loads(path.read_text(encoding="utf-8"))
    case_id = case.get("caseId", path.parent.name)

    for error in sorted(validator.iter_errors(case), key=lambda e: list(e.path)):
        location = "/".join(str(p) for p in error.path) or "(ルート)"
        report(problems, case_id, f"スキーマ違反 {location}: {error.message}")

    if case_id != path.parent.name:
        report(problems, case_id, f"caseId がディレクトリ名 {path.parent.name} と一致しない")

    csv_path = path.parent / "input.csv"
    if not csv_path.exists():
        report(problems, case_id, "input.csv が無い")
        return case_id

    with csv_path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        fieldnames = reader.fieldnames
        rows = list(reader)

    # spec 4.3 の D3-12。列の契約は見出し行で検査する。データ行から見ると、
    # 行が 0 件のケース（desc-edge-empty）で検査そのものが飛ぶ。
    column = case.get("input", {}).get("column")
    if not fieldnames:
        report(problems, case_id, "input.csv に見出し行が無い")
    else:
        if len(fieldnames) < 2:
            report(
                problems,
                case_id,
                f"input.csv の列が {len(fieldnames)} 列しかない。2 列以上にする（spec 4.3 D3-12）",
            )
        if fieldnames[0] != "row_id":
            report(
                problems,
                case_id,
                f"input.csv の 1 列目が {fieldnames[0]!r}。row_id にする（spec 4.3 D3-12）",
            )
        if column not in fieldnames:
            report(problems, case_id, f"input.csv に列 {column} が無い（見出し行: {fieldnames}）")

    declared = case.get("input", {}).get("rowCount")
    if declared != len(rows):
        report(problems, case_id, f"rowCount {declared} が input.csv の行数 {len(rows)} と一致しない")

    present = [r[column] for r in rows if column in r and r[column] not in ("", None)]
    missing = len(rows) - len(present)

    # spec 7.3。診断コードの集合は expectations と expectedWarnings で閉じる。
    declared_warnings = set(case.get("expectedWarnings", []))
    referenced = set()
    result = case.get("result", {})
    if result.get("kind") == "value-omitted":
        referenced.add(result["diagnostic"]["code"])

    seen_statistics = set()
    for expectation in case.get("expectations", []):
        statistic = expectation.get("statistic")
        if statistic in seen_statistics:
            report(problems, case_id, f"統計量 {statistic} の期待値が重複している")
        seen_statistics.add(statistic)

        if expectation.get("kind") == "null":
            referenced.add(expectation["diagnostic"]["code"])
            continue

        expected_text = expectation.get("expected")
        tolerance = expectation.get("tolerance", {})
        if expected_text is None or not tolerance:
            continue
        if Decimal(expected_text) == 0 and tolerance.get("kind") == "relative":
            report(problems, case_id, f"{statistic}: 期待値 0 に相対許容誤差は使えない")

        # spec 5.5。件数は整数なので許容誤差 0。
        if statistic in ("count", "missing-count"):
            if tolerance != {"kind": "absolute", "value": 0}:
                report(problems, case_id, f"{statistic}: 件数の許容誤差は絶対 0 でなければならない")
            actual = len(present) if statistic == "count" else missing
            if Decimal(expected_text) != actual:
                report(
                    problems,
                    case_id,
                    f"{statistic}: 期待値 {expected_text} が input.csv の実数 {actual} と一致しない",
                )

        calibration = expectation.get("calibration")
        if calibration and tolerance.get("kind") == "relative":
            lre = calibration.get("referenceLre")
            if lre is not None and 10.0 ** -lre > tolerance["value"]:
                report(
                    problems,
                    case_id,
                    f"{statistic}: 採用アルゴリズムの誤差が宣言した許容誤差を超える",
                )

    if result.get("kind") == "value-present":
        gap = S0_REQUIRED_STATISTICS - seen_statistics
        if gap:
            report(problems, case_id, f"期待値の無い統計量がある: {sorted(gap)}")

    if referenced - declared_warnings:
        report(
            problems,
            case_id,
            f"expectedWarnings に載っていない診断コードがある: {sorted(referenced - declared_warnings)}",
        )

    if case.get("status") == "pending" and not case.get("resolvedBy"):
        report(problems, case_id, "status が pending だが resolvedBy が無い")

    return case_id


def main() -> None:
    validator = Draft202012Validator(json.loads(SCHEMA_PATH.read_text(encoding="utf-8")))
    problems: list[str] = []
    case_ids: list[str] = []

    paths = sorted(GOLDEN_ROOT.glob("*/*/expected.json"))
    if not paths:
        raise SystemExit("期待値 JSON が 1 件も見つからない")

    for path in paths:
        case_ids.append(check_case(path, validator, problems))

    duplicates = {c for c in case_ids if case_ids.count(c) > 1}
    if duplicates:
        problems.append(f"caseId が重複している: {sorted(duplicates)}")

    if problems:
        for problem in problems:
            print(problem, file=sys.stderr)
        raise SystemExit(f"{len(problems)} 件の問題がある")

    print(f"{len(paths)} 件のケースを検査した。問題なし")


if __name__ == "__main__":
    main()
